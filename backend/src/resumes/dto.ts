import { Transform } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { ArrayMaxSize, IsArray, IsIn, IsMongoId, IsOptional, IsString, MaxLength } from 'class-validator';

export class AnalyzeResumeDto {
  @ApiPropertyOptional() @IsOptional() @IsMongoId()
  versionId?: string;

  @ApiPropertyOptional({ maxLength: 120 })
  @Transform(({ value }) => typeof value === 'string' ? value.trim() : value)
  @IsOptional() @IsString() @MaxLength(120)
  targetRole?: string;
}

export class RewriteResumeDto {
  @ApiProperty() @IsMongoId()
  analysisId!: string;

  @ApiPropertyOptional({ type: [String] })
  @IsOptional() @IsArray() @ArrayMaxSize(100) @IsMongoId({ each: true })
  rewriteIds?: string[];

  @ApiPropertyOptional({ maxLength: 40 })
  @Transform(({ value }) => typeof value === 'string' ? value.trim() : value)
  @IsOptional() @IsString() @MaxLength(40)
  label?: string;
}

export class ExportResumeDto {
  @ApiProperty() @IsMongoId()
  versionId!: string;
}

export class UploadResumeDto {
  @ApiPropertyOptional({ maxLength: 120 })
  @Transform(({ value }) => typeof value === 'string' ? value.trim() : value)
  @IsOptional() @IsString() @MaxLength(120)
  title?: string;
}

export class DiffQueryDto {
  @ApiProperty() @IsMongoId()
  from!: string;

  @ApiProperty() @IsMongoId()
  to!: string;

  @ApiPropertyOptional({ enum: ['words', 'lines'] })
  @IsOptional() @IsIn(['words', 'lines'])
  mode?: 'words' | 'lines';
}

export class ResumeLinkResponseDto {
  @ApiProperty() label!: string;
  @ApiProperty() url!: string;
}

export class ResumeBasicsResponseDto {
  @ApiPropertyOptional() name?: string;
  @ApiPropertyOptional() title?: string;
  @ApiPropertyOptional() location?: string;
  @ApiPropertyOptional() email?: string;
  @ApiPropertyOptional() phone?: string;
  @ApiPropertyOptional({ type: [ResumeLinkResponseDto] }) links?: ResumeLinkResponseDto[];
}

export class ExperienceResponseDto {
  @ApiProperty() company!: string;
  @ApiProperty() role!: string;
  @ApiProperty() location!: string;
  @ApiProperty() period!: string;
  @ApiProperty({ type: [String] }) bullets!: string[];
}

export class EducationResponseDto {
  @ApiProperty() degree!: string;
  @ApiProperty() school!: string;
  @ApiProperty() location!: string;
  @ApiProperty() period!: string;
  @ApiProperty() details!: string;
}

export class ProjectResponseDto {
  @ApiProperty() name!: string;
  @ApiProperty() description!: string;
  @ApiProperty({ type: [String] }) tech!: string[];
  @ApiProperty({ type: [ResumeLinkResponseDto] }) links!: ResumeLinkResponseDto[];
}

export class CertificationResponseDto {
  @ApiProperty() name!: string;
  @ApiProperty() issuer!: string;
  @ApiProperty() year!: string;
}

export class ParsedSectionsResponseDto {
  @ApiProperty({ type: ResumeBasicsResponseDto }) basics!: ResumeBasicsResponseDto;
  @ApiProperty() summary!: string;
  @ApiProperty({ type: [ExperienceResponseDto] }) experience!: ExperienceResponseDto[];
  @ApiProperty({ type: [EducationResponseDto] }) education!: EducationResponseDto[];
  @ApiProperty({ type: [String] }) skills!: string[];
  @ApiProperty({ type: [ProjectResponseDto] }) projects!: ProjectResponseDto[];
  @ApiProperty({ type: [CertificationResponseDto] }) certifications!: CertificationResponseDto[];
  @ApiProperty({ type: [String] }) languages!: string[];
  @ApiProperty({ type: [String] }) interests!: string[];
}

export class ResumeResponseDto {
  @ApiProperty() _id!: string;
  @ApiProperty({ type: String }) userId!: string;
  @ApiProperty() title!: string;
  @ApiProperty({ type: String, nullable: true }) currentVersionId!: string | null;
  @ApiProperty() latestVersionNumber!: number;
  @ApiProperty() exportCount!: number;
  @ApiProperty() createdAt!: string;
  @ApiProperty() updatedAt!: string;
}

export class VersionResponseDto {
  @ApiProperty() _id!: string;
  @ApiProperty() resumeId!: string;
  @ApiProperty() versionNumber!: number;
  @ApiProperty() label!: string;
  @ApiPropertyOptional() rawText?: string;
  @ApiProperty({ type: ParsedSectionsResponseDto }) parsedSections!: ParsedSectionsResponseDto;
  @ApiProperty({ enum: ['upload', 'rewrite'] }) sourceType!: 'upload' | 'rewrite';
  @ApiProperty({ type: String, nullable: true }) parentVersionId!: string | null;
  @ApiProperty({ type: String, nullable: true }) latestAnalysisId!: string | null;
  @ApiProperty() createdAt!: string;
  @ApiProperty() updatedAt!: string;
}

export class ResumeListResponseDto { @ApiProperty({ type: [ResumeResponseDto] }) resumes!: ResumeResponseDto[] }
export class ResumeDetailResponseDto {
  @ApiProperty({ type: ResumeResponseDto }) resume!: ResumeResponseDto;
  @ApiProperty({ type: [VersionResponseDto] }) versions!: VersionResponseDto[];
}
export class UploadMetaDto { @ApiProperty({ type: Number, nullable: true }) numPages!: number | null }
export class UploadResponseDto {
  @ApiProperty({ type: ResumeResponseDto }) resume!: ResumeResponseDto;
  @ApiProperty({ type: VersionResponseDto }) version!: VersionResponseDto;
  @ApiProperty({ type: UploadMetaDto }) meta!: UploadMetaDto;
}
export class VersionEnvelopeDto { @ApiProperty({ type: VersionResponseDto }) version!: VersionResponseDto }
export class ExportResponseDto { @ApiProperty() exportCount!: number }
export class ScoreBreakdownResponseDto {
  @ApiProperty() keywords!: number;
  @ApiProperty() formatting!: number;
  @ApiProperty() impact!: number;
  @ApiProperty() clarity!: number;
}
export class ResumeIssueResponseDto {
  @ApiProperty() title!: string;
  @ApiProperty({ enum: ['low', 'medium', 'high'] }) severity!: 'low' | 'medium' | 'high';
  @ApiProperty() explanation!: string;
  @ApiProperty() fix!: string;
}
export class ResumeStrengthResponseDto {
  @ApiProperty() title!: string;
  @ApiProperty() evidence!: string;
}
export class BulletRewriteResponseDto {
  @ApiProperty() _id!: string;
  @ApiProperty() section!: string;
  @ApiProperty() original!: string;
  @ApiProperty() rewritten!: string;
  @ApiProperty() rationale!: string;
}
export class AnalysisRecordResponseDto {
  @ApiProperty() _id!: string;
  @ApiProperty() userId!: string;
  @ApiProperty() resumeId!: string;
  @ApiProperty() versionId!: string;
  @ApiProperty() atsScore!: number;
  @ApiProperty({ type: ScoreBreakdownResponseDto }) scoreBreakdown!: ScoreBreakdownResponseDto;
  @ApiProperty({ type: [ResumeIssueResponseDto] }) issues!: ResumeIssueResponseDto[];
  @ApiProperty({ type: [ResumeStrengthResponseDto] }) strengths!: ResumeStrengthResponseDto[];
  @ApiProperty({ type: [BulletRewriteResponseDto] }) bulletRewrites!: BulletRewriteResponseDto[];
  @ApiProperty({ type: [String] }) keywordsPresent!: string[];
  @ApiProperty({ type: [String] }) keywordsMissing!: string[];
  @ApiProperty() summary!: string;
  @ApiProperty() model!: string;
  @ApiPropertyOptional() promptTokens?: number;
  @ApiPropertyOptional() responseTokens?: number;
  @ApiProperty() createdAt!: string;
  @ApiProperty() updatedAt!: string;
}
export class AnalysisResponseDto { @ApiProperty({ type: AnalysisRecordResponseDto }) analysis!: AnalysisRecordResponseDto }
export class RewriteResponseDto {
  @ApiProperty({ type: VersionResponseDto }) version!: VersionResponseDto;
  @ApiProperty() appliedCount!: number;
}
export class AnalysesResponseDto { @ApiProperty({ type: [AnalysisRecordResponseDto] }) analyses!: AnalysisRecordResponseDto[] }
export class VersionAnalysisResponseDto {
  @ApiProperty({ type: AnalysisRecordResponseDto, nullable: true }) analysis!: AnalysisRecordResponseDto | null;
}
export class DiffVersionResponseDto {
  @ApiProperty() id!: string;
  @ApiProperty() label!: string;
  @ApiProperty() versionNumber!: number;
}
export class DiffPartDto {
  @ApiProperty() value!: string;
  @ApiProperty() added!: boolean;
  @ApiProperty() removed!: boolean;
}
export class DiffSummaryDto { @ApiProperty() added!: number; @ApiProperty() removed!: number }
export class DiffResponseDto {
  @ApiProperty({ type: DiffVersionResponseDto }) from!: DiffVersionResponseDto;
  @ApiProperty({ type: DiffVersionResponseDto }) to!: DiffVersionResponseDto;
  @ApiProperty({ type: [DiffPartDto] }) parts!: DiffPartDto[];
  @ApiProperty({ type: DiffSummaryDto }) stats!: DiffSummaryDto;
}
export class OkDto { @ApiProperty() ok!: boolean }
