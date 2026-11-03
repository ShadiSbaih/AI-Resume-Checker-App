import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class DashboardTotalsDto {
  @ApiProperty() resumes!: number;
  @ApiProperty() rewrites!: number;
  @ApiProperty() analyses!: number;
  @ApiProperty() exports!: number;
}

export class LatestResumeDto {
  @ApiProperty() _id!: string;
  @ApiProperty() title!: string;
  @ApiProperty() latestVersionNumber!: number;
  @ApiProperty({ type: String, nullable: true }) currentVersionId!: string | null;
  @ApiProperty() updatedAt!: string;
}

export class ScoreSeriesPointDto {
  @ApiProperty() label!: string;
  @ApiProperty() score!: number;
  @ApiProperty() versionId!: string;
  @ApiProperty() at!: string;
}

export class DashboardVersionDto {
  @ApiProperty() id!: string;
  @ApiProperty() label!: string;
  @ApiProperty() title!: string;
  @ApiProperty({ type: Number, nullable: true }) score!: number | null;
  @ApiProperty() delta!: number;
}

export class SparkPointDto { @ApiProperty() v!: number }

export class ScoreKpiDto {
  @ApiProperty({ type: Number, nullable: true }) value!: number | null;
  @ApiProperty({ type: Number, nullable: true }) delta!: number | null;
  @ApiProperty({ type: [SparkPointDto] }) spark!: SparkPointDto[];
}

export class VersionsKpiDto {
  @ApiProperty() value!: number;
  @ApiProperty({ type: Number, nullable: true }) delta!: null;
  @ApiProperty({ type: [SparkPointDto] }) spark!: SparkPointDto[];
}

export class CountKpiDto {
  @ApiProperty({ type: Number, nullable: true }) value!: number | null;
  @ApiProperty({ type: Number, nullable: true }) delta!: number | null;
  @ApiProperty({ type: [SparkPointDto] }) spark!: SparkPointDto[];
}

export class KeywordKpiDto extends CountKpiDto {
  @ApiProperty({ type: Number, nullable: true }) total!: number | null;
}

export class DashboardKpiDto {
  @ApiProperty({ type: ScoreKpiDto }) atsScore!: ScoreKpiDto;
  @ApiProperty({ type: VersionsKpiDto }) versions!: VersionsKpiDto;
  @ApiProperty({ type: CountKpiDto }) issuesIdentified!: CountKpiDto;
  @ApiProperty({ type: KeywordKpiDto }) keywordsMatched!: KeywordKpiDto;
}

export class DashboardActivityDto {
  @ApiProperty() id!: string;
  @ApiProperty({ enum: ['upload', 'analyze', 'rewrite'] }) type!: 'upload' | 'analyze' | 'rewrite';
  @ApiProperty() title!: string;
  @ApiProperty() subtitle!: string;
  @ApiProperty() label!: string;
  @ApiProperty() at!: string;
  @ApiProperty() resumeId!: string;
}

export class DashboardResponseDto {
  @ApiProperty({ type: DashboardTotalsDto }) totals!: DashboardTotalsDto;
  @ApiProperty({ type: LatestResumeDto, nullable: true }) latestResume!: LatestResumeDto | null;
  @ApiProperty({ type: [ScoreSeriesPointDto] }) scoreSeries!: ScoreSeriesPointDto[];
  @ApiProperty({ type: [DashboardVersionDto] }) versionStack!: DashboardVersionDto[];
  @ApiProperty({ type: DashboardKpiDto }) kpi!: DashboardKpiDto;
  @ApiProperty({ type: [DashboardActivityDto] }) activity!: DashboardActivityDto[];
}

export class InsightResumeDto {
  @ApiProperty() _id!: string;
  @ApiProperty() title!: string;
  @ApiProperty() latestVersionNumber!: number;
}

export class InsightsEmptyResponseDto {
  @ApiProperty({ enum: [true] }) empty!: true;
  @ApiProperty({ enum: [0] }) totalAnalyses!: 0;
  @ApiProperty({ type: [InsightResumeDto] }) resumes!: InsightResumeDto[];
}

export class BestScoreDto {
  @ApiProperty() value!: number;
  @ApiProperty() resumeId!: string;
  @ApiProperty() resumeTitle!: string;
  @ApiProperty() at!: string;
}

export class ScoreTrendDto {
  @ApiProperty() at!: string;
  @ApiProperty() score!: number;
  @ApiProperty() resumeId!: string;
  @ApiProperty() resumeTitle!: string;
}

export class TopIssueDto {
  @ApiProperty() title!: string;
  @ApiProperty() count!: number;
  @ApiProperty({ enum: ['low', 'medium', 'high'] }) severity!: 'low' | 'medium' | 'high';
}

export class KeywordFrequencyDto {
  @ApiProperty() keyword!: string;
  @ApiProperty() count!: number;
}

export class ResumePerformanceDto {
  @ApiProperty() resumeId!: string;
  @ApiProperty() title!: string;
  @ApiProperty() analysesCount!: number;
  @ApiProperty() latestScore!: number;
  @ApiProperty() bestScore!: number;
  @ApiProperty() improvement!: number;
}

export class InsightsDataResponseDto {
  @ApiProperty({ enum: [false] }) empty!: false;
  @ApiProperty() totalAnalyses!: number;
  @ApiProperty() averageScore!: number;
  @ApiProperty({ type: BestScoreDto }) bestScore!: BestScoreDto;
  @ApiProperty({ type: [ScoreTrendDto] }) scoreTrend!: ScoreTrendDto[];
  @ApiProperty({ type: [TopIssueDto] }) topIssues!: TopIssueDto[];
  @ApiProperty({ type: [KeywordFrequencyDto] }) topMissingKeywords!: KeywordFrequencyDto[];
  @ApiProperty({ type: [KeywordFrequencyDto] }) topPresentKeywords!: KeywordFrequencyDto[];
  @ApiProperty({ type: [ResumePerformanceDto] }) resumePerformance!: ResumePerformanceDto[];
}

export class InsightsResponseDto {
  @ApiProperty() empty!: boolean;
  @ApiProperty() totalAnalyses!: number;
  @ApiPropertyOptional() averageScore?: number;
  @ApiPropertyOptional({ type: BestScoreDto }) bestScore?: BestScoreDto;
  @ApiPropertyOptional({ type: [ScoreTrendDto] }) scoreTrend?: ScoreTrendDto[];
  @ApiPropertyOptional({ type: [TopIssueDto] }) topIssues?: TopIssueDto[];
  @ApiPropertyOptional({ type: [KeywordFrequencyDto] }) topMissingKeywords?: KeywordFrequencyDto[];
  @ApiPropertyOptional({ type: [KeywordFrequencyDto] }) topPresentKeywords?: KeywordFrequencyDto[];
  @ApiPropertyOptional({ type: [ResumePerformanceDto] }) resumePerformance?: ResumePerformanceDto[];
  @ApiPropertyOptional({ type: [InsightResumeDto] }) resumes?: InsightResumeDto[];
}

export class ResumeVersionListItemDto {
  @ApiProperty() id!: string;
  @ApiProperty() label!: string;
  @ApiProperty() versionNumber!: number;
  @ApiProperty({ enum: ['upload', 'rewrite'] }) sourceType!: 'upload' | 'rewrite';
  @ApiProperty() createdAt!: string;
  @ApiProperty({ type: Number, nullable: true }) score!: number | null;
  @ApiProperty() resumeId!: string;
  @ApiProperty() resumeTitle!: string;
  @ApiProperty({ type: String, nullable: true }) parentVersionId!: string | null;
}

export class VersionsTotalsDto {
  @ApiProperty() all!: number;
  @ApiProperty() uploads!: number;
  @ApiProperty() rewrites!: number;
}

export class VersionsResponseDto {
  @ApiProperty({ type: [ResumeVersionListItemDto] }) versions!: ResumeVersionListItemDto[];
  @ApiProperty({ type: VersionsTotalsDto }) totals!: VersionsTotalsDto;
}

export class HistoryEventDto {
  @ApiProperty() id!: string;
  @ApiProperty({ enum: ['upload', 'analyze', 'rewrite'] }) type!: 'upload' | 'analyze' | 'rewrite';
  @ApiProperty() title!: string;
  @ApiProperty() subtitle!: string;
  @ApiProperty() label!: string;
  @ApiProperty() at!: string;
  @ApiProperty() resumeId!: string;
  @ApiProperty() resumeTitle!: string;
}

export class HistoryTotalsDto {
  @ApiProperty() all!: number;
  @ApiProperty() upload!: number;
  @ApiProperty() analyze!: number;
  @ApiProperty() rewrite!: number;
}

export class HistoryResponseDto {
  @ApiProperty({ type: [HistoryEventDto] }) events!: HistoryEventDto[];
  @ApiProperty({ type: HistoryTotalsDto }) totals!: HistoryTotalsDto;
}
