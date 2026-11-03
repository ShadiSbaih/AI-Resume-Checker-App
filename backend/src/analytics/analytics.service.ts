import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { Model } from 'mongoose';
import type { AuthenticatedRequest } from '../common/types';
import type { AnalysisRecord, ResumeRecord, ResumeVersionRecord } from '../database/schemas';

type AnyDoc = Record<string, any>;

@Injectable()
export class AnalyticsService {
  constructor(
    @InjectModel('Resume') private readonly resumesModel: Model<ResumeRecord>,
    @InjectModel('ResumeVersion') private readonly versionsModel: Model<ResumeVersionRecord>,
    @InjectModel('Analysis') private readonly analysesModel: Model<AnalysisRecord>,
  ) {}

  async dashboard(request: AuthenticatedRequest) {
    const userId = request.user.id;
    const resumes = await this.resumesModel.find({ userId }).sort({ updatedAt: -1 }).lean().exec() as AnyDoc[];
    const resumeIds = resumes.map((resume) => resume._id);
    const [rewriteCount, analysisCount] = await Promise.all([
      this.versionsModel.countDocuments({ resumeId: { $in: resumeIds }, sourceType: 'rewrite' }),
      this.analysesModel.countDocuments({ userId }),
    ]);
    const exportCount = resumes.reduce((sum, resume) => sum + (resume.exportCount || 0), 0);
    const latestResumeMeta = resumes[0] || null;
    let latestResume: Record<string, unknown> | null = null;
    let scoreSeries: Array<Record<string, unknown>> = [];
    let versionStack: Array<Record<string, unknown>> = [];

    if (latestResumeMeta) {
      const versions = await this.versionsModel.find({ resumeId: latestResumeMeta._id }).sort({ versionNumber: 1 }).lean().exec() as AnyDoc[];
      const analysisIds = versions.map((version) => version.latestAnalysisId).filter(Boolean);
      const analyses = analysisIds.length
        ? await this.analysesModel.find({ _id: { $in: analysisIds } }).select('_id atsScore versionId createdAt').lean().exec() as AnyDoc[]
        : [];
      const scoreByVersion = new Map(analyses.map((analysis) => [analysis.versionId.toString(), analysis.atsScore]));
      const versionsWithScores = versions.map((version) => ({
        id: version._id,
        label: version.label,
        versionNumber: version.versionNumber,
        sourceType: version.sourceType,
        createdAt: version.createdAt,
        score: scoreByVersion.get(version._id.toString()) ?? null,
      }));
      latestResume = {
        _id: latestResumeMeta._id,
        title: latestResumeMeta.title,
        latestVersionNumber: latestResumeMeta.latestVersionNumber,
        updatedAt: latestResumeMeta.updatedAt,
        currentVersionId: latestResumeMeta.currentVersionId,
      };
      scoreSeries = versionsWithScores.filter((version) => version.score !== null).map((version) => ({
        label: version.label, score: version.score, versionId: version.id, at: version.createdAt,
      }));
      versionStack = versionsWithScores.slice(-3).map((version, index, list) => {
        const previous = list[index - 1];
        return {
          id: version.id,
          label: version.label,
          title: version.sourceType === 'upload' ? 'Upload' : version.sourceType === 'rewrite' ? 'Rewrite pass' : version.label,
          score: version.score,
          delta: version.score !== null && previous?.score != null ? version.score - previous.score : 0,
        };
      });
    }

    const allAnalyses = await this.analysesModel.find({ userId, ...(latestResumeMeta ? { resumeId: latestResumeMeta._id } : {}) })
      .select('atsScore keywordsPresent keywordsMissing issues createdAt resumeId').sort({ createdAt: 1 }).lean().exec() as AnyDoc[];
    const latestAnalysis = allAnalyses[allAnalyses.length - 1] || null;
    const previousAnalysis = allAnalyses[allAnalyses.length - 2] || null;
    const scoreSpark = allAnalyses.slice(-10).map((analysis) => ({ v: analysis.atsScore }));
    const versionsSpark = resumes.slice(0, 10).reverse().map((resume) => ({ v: resume.latestVersionNumber || 1 }));
    const keywordsSpark = allAnalyses.slice(-10).map((analysis) => ({ v: (analysis.keywordsPresent || []).length }));
    const issuesSpark = allAnalyses.slice(-10).map((analysis) => ({ v: (analysis.issues || []).length }));
    const kpi = {
      atsScore: {
        value: latestAnalysis?.atsScore ?? null,
        delta: latestAnalysis && previousAnalysis ? latestAnalysis.atsScore - previousAnalysis.atsScore : null,
        spark: scoreSpark,
      },
      versions: { value: resumes.reduce((sum, resume) => sum + (resume.latestVersionNumber || 1), 0), delta: null, spark: versionsSpark },
      issuesIdentified: {
        value: latestAnalysis ? latestAnalysis.issues?.length || 0 : null,
        delta: latestAnalysis && previousAnalysis ? (latestAnalysis.issues?.length || 0) - (previousAnalysis.issues?.length || 0) : null,
        spark: issuesSpark,
      },
      keywordsMatched: {
        value: latestAnalysis ? latestAnalysis.keywordsPresent?.length || 0 : null,
        total: latestAnalysis ? (latestAnalysis.keywordsPresent?.length || 0) + (latestAnalysis.keywordsMissing?.length || 0) : null,
        delta: latestAnalysis && previousAnalysis ? (latestAnalysis.keywordsPresent?.length || 0) - (previousAnalysis.keywordsPresent?.length || 0) : null,
        spark: keywordsSpark,
      },
    };
    const resumeMap = new Map(resumes.map((resume) => [resume._id.toString(), resume]));
    const [recentVersions, recentAnalyses] = await Promise.all([
      this.versionsModel.find({ resumeId: { $in: resumeIds } }).sort({ createdAt: -1 }).limit(10).select('resumeId label versionNumber sourceType createdAt').lean().exec() as Promise<AnyDoc[]>,
      this.analysesModel.find({ userId }).sort({ createdAt: -1 }).limit(10).select('resumeId versionId atsScore createdAt').lean().exec() as Promise<AnyDoc[]>,
    ]);
    const events: AnyDoc[] = [];
    for (const resume of resumes.slice(0, 10)) events.push({
      id: `r-${resume._id}`, type: 'upload', title: `${resume.title} uploaded`, subtitle: 'Parsed and version V1 created', label: 'V1', at: resume.createdAt, resumeId: resume._id,
    });
    for (const version of recentVersions) {
      if (version.sourceType !== 'rewrite') continue;
      const resume = resumeMap.get(version.resumeId.toString());
      events.push({ id: `v-${version._id}`, type: 'rewrite', title: `${version.label} created for ${resume?.title || 'resume'}`, subtitle: 'Rewrites applied', label: `${version.label} created`, at: version.createdAt, resumeId: version.resumeId });
    }
    for (const analysis of recentAnalyses) {
      const resume = resumeMap.get(analysis.resumeId.toString());
      events.push({ id: `a-${analysis._id}`, type: 'analyze', title: `Analysis complete on ${resume?.title || 'resume'}`, subtitle: `ATS score ${analysis.atsScore} / 100`, label: `${analysis.atsScore}`, at: analysis.createdAt, resumeId: analysis.resumeId });
    }
    const activity = events.sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime()).slice(0, 8);
    return {
      totals: { resumes: resumes.length, rewrites: rewriteCount, analyses: analysisCount, exports: exportCount },
      latestResume, scoreSeries, versionStack, kpi, activity,
    };
  }

  async insights(request: AuthenticatedRequest) {
    const userId = request.user.id;
    const resumes = await this.resumesModel.find({ userId }).sort({ updatedAt: -1 }).lean().exec() as AnyDoc[];
    const resumeMap = new Map(resumes.map((resume) => [resume._id.toString(), resume]));
    const analyses = await this.analysesModel.find({ userId }).sort({ createdAt: 1 }).lean().exec() as AnyDoc[];
    if (!analyses.length) return {
      empty: true,
      totalAnalyses: 0,
      resumes: resumes.map((resume) => ({ _id: resume._id, title: resume.title, latestVersionNumber: resume.latestVersionNumber })),
    };
    const averageScore = Math.round(analyses.reduce((sum, analysis) => sum + analysis.atsScore, 0) / analyses.length);
    const bestEntry = analyses.reduce((best, analysis) => analysis.atsScore > best.atsScore ? analysis : best);
    const bestResume = resumeMap.get(bestEntry.resumeId.toString());
    const scoreTrend = analyses.map((analysis) => ({ at: analysis.createdAt, score: analysis.atsScore, resumeId: analysis.resumeId, resumeTitle: resumeMap.get(analysis.resumeId.toString())?.title || 'Resume' }));
    const topIssues = topN(analyses.flatMap((analysis) => analysis.issues || []), (issue) => issue.title?.trim().toLowerCase(), 6)
      .map((row) => ({ title: row.sample?.title || row.key, count: row.count, severity: row.sample?.severity || 'medium' }));
    const topMissingKeywords = topN(analyses.flatMap((analysis) => analysis.keywordsMissing || []), (keyword) => keyword.toLowerCase(), 12).map((row) => ({ keyword: row.sample, count: row.count }));
    const topPresentKeywords = topN(analyses.flatMap((analysis) => analysis.keywordsPresent || []), (keyword) => keyword.toLowerCase(), 12).map((row) => ({ keyword: row.sample, count: row.count }));
    const resumePerformance = resumes.map((resume) => {
      const items = analyses.filter((analysis) => analysis.resumeId.toString() === resume._id.toString());
      if (!items.length) return null;
      const latest = items[items.length - 1];
      const best = items.reduce((current, analysis) => analysis.atsScore > current.atsScore ? analysis : current);
      return { resumeId: resume._id, title: resume.title, analysesCount: items.length, latestScore: latest.atsScore, bestScore: best.atsScore, improvement: latest.atsScore - items[0].atsScore };
    }).filter((item): item is NonNullable<typeof item> => item !== null).sort((a, b) => b.latestScore - a.latestScore);
    return {
      empty: false,
      totalAnalyses: analyses.length,
      averageScore,
      bestScore: { value: bestEntry.atsScore, resumeId: bestEntry.resumeId, resumeTitle: bestResume?.title || 'Resume', at: bestEntry.createdAt },
      scoreTrend, topIssues, topMissingKeywords, topPresentKeywords, resumePerformance,
    };
  }

  async versions(request: AuthenticatedRequest) {
    const resumes = await this.resumesModel.find({ userId: request.user.id }).lean().exec() as AnyDoc[];
    const resumeIds = resumes.map((resume) => resume._id);
    const resumeMap = new Map(resumes.map((resume) => [resume._id.toString(), resume]));
    const versions = await this.versionsModel.find({ resumeId: { $in: resumeIds } })
      .select('_id resumeId label versionNumber sourceType createdAt latestAnalysisId parentVersionId').sort({ createdAt: -1 }).lean().exec() as AnyDoc[];
    const analysisIds = versions.map((version) => version.latestAnalysisId).filter(Boolean);
    const analyses = analysisIds.length ? await this.analysesModel.find({ _id: { $in: analysisIds } }).select('_id atsScore versionId').lean().exec() as AnyDoc[] : [];
    const scoreByVersion = new Map(analyses.map((analysis) => [analysis.versionId.toString(), analysis.atsScore]));
    const items = versions.map((version) => {
      const resume = resumeMap.get(version.resumeId.toString());
      return {
        id: version._id, label: version.label, versionNumber: version.versionNumber, sourceType: version.sourceType,
        createdAt: version.createdAt, score: scoreByVersion.get(version._id.toString()) ?? null,
        resumeId: version.resumeId, resumeTitle: resume?.title || 'Resume', parentVersionId: version.parentVersionId,
      };
    });
    return {
      versions: items,
      totals: { all: items.length, uploads: items.filter((item) => item.sourceType === 'upload').length, rewrites: items.filter((item) => item.sourceType === 'rewrite').length },
    };
  }

  async history(request: AuthenticatedRequest) {
    const resumes = await this.resumesModel.find({ userId: request.user.id }).lean().exec() as AnyDoc[];
    const resumeIds = resumes.map((resume) => resume._id);
    const resumeMap = new Map(resumes.map((resume) => [resume._id.toString(), resume]));
    const [versions, analyses] = await Promise.all([
      this.versionsModel.find({ resumeId: { $in: resumeIds } }).select('_id resumeId label versionNumber sourceType createdAt').lean().exec() as Promise<AnyDoc[]>,
      this.analysesModel.find({ userId: request.user.id }).select('_id resumeId versionId atsScore createdAt').lean().exec() as Promise<AnyDoc[]>,
    ]);
    const events: AnyDoc[] = [];
    for (const resume of resumes) events.push({ id: `r-${resume._id}`, type: 'upload', title: `${resume.title} uploaded`, subtitle: 'Parsed and version V1 created', label: 'V1', at: resume.createdAt, resumeId: resume._id, resumeTitle: resume.title });
    for (const version of versions) {
      if (version.sourceType !== 'rewrite') continue;
      const resume = resumeMap.get(version.resumeId.toString());
      events.push({ id: `v-${version._id}`, type: 'rewrite', title: `${version.label} created for ${resume?.title || 'resume'}`, subtitle: 'Rewrites applied to previous version', label: `${version.label} created`, at: version.createdAt, resumeId: version.resumeId, resumeTitle: resume?.title || 'Resume' });
    }
    for (const analysis of analyses) {
      const resume = resumeMap.get(analysis.resumeId.toString());
      events.push({ id: `a-${analysis._id}`, type: 'analyze', title: `Analysis complete on ${resume?.title || 'resume'}`, subtitle: `ATS score ${analysis.atsScore} / 100`, label: `${analysis.atsScore}`, at: analysis.createdAt, resumeId: analysis.resumeId, resumeTitle: resume?.title || 'Resume' });
    }
    events.sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime());
    return { events, totals: { all: events.length, upload: events.filter((event) => event.type === 'upload').length, analyze: events.filter((event) => event.type === 'analyze').length, rewrite: events.filter((event) => event.type === 'rewrite').length } };
  }
}

function topN<T>(items: T[], getKey: (item: T) => string | undefined, count = 8): Array<{ key: string; count: number; sample: T }> {
  const counts = new Map<string, number>();
  const samples = new Map<string, T>();
  for (const item of items) {
    const key = getKey(item);
    if (!key) continue;
    counts.set(key, (counts.get(key) || 0) + 1);
    if (!samples.has(key)) samples.set(key, item);
  }
  return Array.from(counts.entries()).sort((a, b) => b[1] - a[1]).slice(0, count)
    .map(([key, total]) => ({ key, count: total, sample: samples.get(key)! }));
}
