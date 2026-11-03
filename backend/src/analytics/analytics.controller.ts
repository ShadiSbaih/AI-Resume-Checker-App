import { Controller, Get, Req, UseGuards } from '@nestjs/common';
import { ApiCookieAuth, ApiExtraModels, ApiOkResponse, ApiTags, getSchemaPath } from '@nestjs/swagger';
import type { AuthenticatedRequest } from '../common/types';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { AnalyticsService } from './analytics.service';
import {
  DashboardResponseDto,
  HistoryResponseDto,
  InsightsDataResponseDto,
  InsightsEmptyResponseDto,
  VersionsResponseDto,
} from './dto';

@ApiTags('analytics')
@ApiExtraModels(InsightsEmptyResponseDto, InsightsDataResponseDto)
@ApiCookieAuth('arr_token')
@UseGuards(JwtAuthGuard)
@Controller()
export class AnalyticsController {
  constructor(private readonly analytics: AnalyticsService) {}

  @Get('dashboard')
  @ApiOkResponse({ type: DashboardResponseDto })
  dashboard(@Req() request: AuthenticatedRequest) { return this.analytics.dashboard(request); }

  @Get('insights')
  @ApiOkResponse({ schema: { oneOf: [
    { $ref: getSchemaPath(InsightsEmptyResponseDto) },
    { $ref: getSchemaPath(InsightsDataResponseDto) },
  ] } })
  insights(@Req() request: AuthenticatedRequest) { return this.analytics.insights(request); }

  @Get('versions')
  @ApiOkResponse({ type: VersionsResponseDto })
  versions(@Req() request: AuthenticatedRequest) { return this.analytics.versions(request); }

  @Get('history')
  @ApiOkResponse({ type: HistoryResponseDto })
  history(@Req() request: AuthenticatedRequest) { return this.analytics.history(request); }
}
