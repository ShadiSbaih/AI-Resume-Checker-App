import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectConnection, InjectModel } from '@nestjs/mongoose';
import type { Connection, Model, Types } from 'mongoose';
import type { AuthenticatedRequest } from '../common/types';
import type { AnalysisRecord, ParsedSections, ResumeRecord, ResumeVersionRecord } from '../database/schemas';
import { AiService, EMPTY_PARSED_SECTIONS } from '../integrations/ai.service';
import { DiffService } from '../integrations/diff.service';
import { PdfService } from '../integrations/pdf.service';
import type { AnalyzeResumeDto, DiffQueryDto, ExportResumeDto, RewriteResumeDto } from './dto';

@Injectable()
export class ResumesService {
  constructor(
    @InjectModel('Resume') private readonly resumes: Model<ResumeRecord>,
    @InjectModel('ResumeVersion') private readonly versions: Model<ResumeVersionRecord>,
    @InjectModel('Analysis') private readonly analyses: Model<AnalysisRecord>,
    @InjectConnection() private readonly connection: Connection,
    private readonly pdf: PdfService,
    private readonly ai: AiService,
    private readonly diff: DiffService,
  ) {}

  async upload(request: AuthenticatedRequest, file: Express.Multer.File | undefined, title?: string) {
    if (!file) throw new BadRequestException('No file uploaded');
    if (file.mimetype !== 'application/pdf') throw new BadRequestException('Only PDF files are accepted');
    if (file.buffer.subarray(0, 5).toString('ascii') !== '%PDF-') throw new BadRequestException('Uploaded file is not a valid PDF');
    const { text, meta } = await this.pdf.extractText(file.buffer);
    const parsedSections = await this.ai.parseResume(text);
    const resumeTitle = title?.trim() || file.originalname.replace(/\.pdf$/i, '') || 'Untitled Resume';
    const session = await this.connection.startSession();
    let result: { resume: unknown; version: unknown } | undefined;
    try {
      await session.withTransaction(async () => {
        const [resume] = await this.resumes.create([{
          userId: request.user.id,
          title: resumeTitle,
          latestVersionNumber: 1,
        }], { session });
        const [version] = await this.versions.create([{
          resumeId: resume._id,
          versionNumber: 1,
          label: 'V1',
          rawText: text,
          parsedSections,
          sourceType: 'upload',
          parentVersionId: null,
        }], { session });
        resume.currentVersionId = version._id;
        await resume.save({ session });
        result = { resume, version };
      });
    } finally {
      await session.endSession();
    }
    if (!result) throw new Error('Upload transaction did not produce a result');
    return { ...result, meta };
  }

  async list(request: AuthenticatedRequest) {
    const resumes = await this.resumes.find({ userId: request.user.id }).sort({ updatedAt: -1 }).lean().exec();
    return { resumes };
  }

  async get(request: AuthenticatedRequest, id: string) {
    const resume = await this.loadOwnedResume(request, id);
    const versions = await this.versions.find({ resumeId: resume._id }).sort({ versionNumber: 1 }).select('-rawText').lean().exec();
    return { resume, versions };
  }

  async getVersion(request: AuthenticatedRequest, id: string, versionId: string) {
    const resume = await this.loadOwnedResume(request, id);
    const version = await this.loadVersion(resume._id, versionId);
    return { version };
  }

  async recordExport(request: AuthenticatedRequest, id: string, body: ExportResumeDto) {
    const resume = await this.loadOwnedResume(request, id);
    await this.loadVersion(resume._id, body.versionId);
    const updated = await this.resumes.findOneAndUpdate(
      { _id: resume._id, userId: request.user.id },
      { $inc: { exportCount: 1 } },
      { returnDocument: 'after', select: 'exportCount' },
    ).lean().exec();
    return { exportCount: updated?.exportCount ?? resume.exportCount + 1 };
  }

  async remove(request: AuthenticatedRequest, id: string) {
    const session = await this.connection.startSession();
    try {
      await session.withTransaction(async () => {
        const resume = await this.resumes.findOne({ _id: id, userId: request.user.id }).session(session).exec();
        if (!resume) throw new NotFoundException('Resume not found');
        await this.versions.deleteMany({ resumeId: resume._id }, { session });
        await this.analyses.deleteMany({ resumeId: resume._id }, { session });
        await this.resumes.deleteOne({ _id: resume._id, userId: request.user.id }, { session });
      });
    } finally {
      await session.endSession();
    }
    return { ok: true };
  }

  async analyze(request: AuthenticatedRequest, id: string, body: AnalyzeResumeDto) {
    const resume = await this.loadOwnedResume(request, id);
    const versionId = body.versionId || resume.currentVersionId?.toString();
    if (!versionId) throw new BadRequestException('No version to analyze');
    const version = await this.loadVersion(resume._id, versionId);
    const result = await this.ai.analyzeResume({ rawText: version.rawText, targetRole: body.targetRole });
    const session = await this.connection.startSession();
    let saved: unknown;
    try {
      await session.withTransaction(async () => {
        const [analysis] = await this.analyses.create([{
          userId: request.user.id,
          resumeId: resume._id,
          versionId: version._id,
          ...result.analysis,
          model: result.model,
          promptTokens: result.promptTokens,
          responseTokens: result.responseTokens,
        }], { session });
        await this.versions.updateOne({ _id: version._id, resumeId: resume._id }, { $set: { latestAnalysisId: analysis._id } }, { session });
        saved = analysis;
      });
    } finally {
      await session.endSession();
    }
    return { analysis: saved };
  }

  async analysesForResume(request: AuthenticatedRequest, id: string) {
    const resume = await this.loadOwnedResume(request, id);
    const analyses = await this.analyses.find({ resumeId: resume._id }).sort({ createdAt: -1 }).lean().exec();
    return { analyses };
  }

  async analysisForVersion(request: AuthenticatedRequest, id: string, versionId: string) {
    const resume = await this.loadOwnedResume(request, id);
    const version = await this.loadVersion(resume._id, versionId);
    const analysis = await this.analyses.findOne({ resumeId: resume._id, versionId: version._id }).sort({ createdAt: -1 }).lean().exec();
    return { analysis: analysis || null };
  }

  async rewrite(request: AuthenticatedRequest, id: string, body: RewriteResumeDto) {
    const resume = await this.loadOwnedResume(request, id);
    const analysis = await this.analyses.findOne({ _id: body.analysisId, resumeId: resume._id }).exec();
    if (!analysis) throw new NotFoundException('Analysis not found');
    const baseVersion = await this.loadVersion(resume._id, analysis.versionId.toString());
    const rewrites = analysis.bulletRewrites || [];
    const selected = body.rewriteIds?.length
      ? rewrites.filter((rewrite) => body.rewriteIds?.includes(rewrite._id?.toString() || ''))
      : rewrites;
    if (!selected.length) throw new BadRequestException('No rewrites selected to apply');

    const newRaw = applyRewritesToText(baseVersion.rawText, selected);
    const patchedFromBase = patchBulletsInSections(baseVersion.parsedSections, selected);
    const reparsed = await this.ai.parseResume(newRaw);
    const finalParsed = looksEmpty(reparsed) ? patchedFromBase : reparsed;
    const session = await this.connection.startSession();
    let outcome: { version: unknown; appliedCount: number } | undefined;
    try {
      await session.withTransaction(async () => {
        const sequence = await this.resumes.findOneAndUpdate(
          { _id: resume._id, userId: request.user.id },
          { $inc: { latestVersionNumber: 1 } },
          { returnDocument: 'after', session },
        ).exec();
        if (!sequence) throw new NotFoundException('Resume not found');
        const nextNumber = sequence.latestVersionNumber;
        const [newVersion] = await this.versions.create([{
          resumeId: resume._id,
          versionNumber: nextNumber,
          label: body.label?.trim() || `V${nextNumber}`,
          rawText: newRaw,
          parsedSections: finalParsed,
          sourceType: 'rewrite',
          parentVersionId: baseVersion._id,
        }], { session });
        await this.resumes.updateOne(
          { _id: resume._id, userId: request.user.id, latestVersionNumber: nextNumber },
          { $set: { currentVersionId: newVersion._id } },
          { session },
        );
        outcome = { version: newVersion, appliedCount: selected.length };
      });
    } finally {
      await session.endSession();
    }
    if (!outcome) throw new Error('Rewrite transaction did not produce a result');
    return outcome;
  }

  async diffVersions(request: AuthenticatedRequest, id: string, query: DiffQueryDto) {
    const resume = await this.loadOwnedResume(request, id);
    const [fromVersion, toVersion] = await Promise.all([
      this.loadVersion(resume._id, query.from),
      this.loadVersion(resume._id, query.to),
    ]);
    const parts = this.diff.diffText(fromVersion.rawText, toVersion.rawText, query.mode || 'words');
    return {
      from: { id: fromVersion._id, label: fromVersion.label, versionNumber: fromVersion.versionNumber },
      to: { id: toVersion._id, label: toVersion.label, versionNumber: toVersion.versionNumber },
      parts,
      stats: this.diff.summarize(parts),
    };
  }

  private async loadOwnedResume(request: AuthenticatedRequest, id: string) {
    const resume = await this.resumes.findOne({ _id: id, userId: request.user.id }).exec();
    if (!resume) throw new NotFoundException('Resume not found');
    return resume;
  }

  private async loadVersion(resumeId: Types.ObjectId, versionId: string) {
    const version = await this.versions.findOne({ _id: versionId, resumeId }).exec();
    if (!version) throw new NotFoundException('Version not found');
    return version;
  }
}

function applyRewritesToText(rawText: string, rewrites: AnalysisRecord['bulletRewrites']): string {
  let result = rawText;
  for (const rewrite of rewrites) {
    if (!rewrite.original || !rewrite.rewritten) continue;
    const index = result.indexOf(rewrite.original);
    result = index >= 0
      ? result.slice(0, index) + rewrite.rewritten + result.slice(index + rewrite.original.length)
      : `${result}\n${rewrite.rewritten}`;
  }
  return result;
}

function patchBulletsInSections(sections: ParsedSections, rewrites: AnalysisRecord['bulletRewrites']): ParsedSections {
  const cloned = JSON.parse(JSON.stringify(sections || EMPTY_PARSED_SECTIONS)) as ParsedSections;
  for (const rewrite of rewrites) {
    if (!rewrite.original || !rewrite.rewritten) continue;
    for (const experience of cloned.experience || []) {
      experience.bullets = experience.bullets.map((bullet) => bullet === rewrite.original ? rewrite.rewritten : bullet);
    }
  }
  return cloned;
}

function looksEmpty(sections: ParsedSections): boolean {
  if (!sections) return true;
  const basics = sections.basics || {};
  const hasIdentity = basics.name || basics.email || basics.title;
  const hasBody = sections.summary || sections.experience?.length || sections.education?.length || sections.skills?.length;
  return !hasIdentity && !hasBody;
}
