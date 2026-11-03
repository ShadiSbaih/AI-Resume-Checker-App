import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Query,
  Req,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import {
  ApiBody,
  ApiConsumes,
  ApiCookieAuth,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiParam,
  ApiTags,
} from '@nestjs/swagger';
import { BadRequestException } from '@nestjs/common';
import { memoryStorage } from 'multer';
import type { AuthenticatedRequest } from '../common/types';
import { AnalysisRateLimitGuard } from '../common/rate-limit.guard';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import {
  AnalysesResponseDto,
  AnalysisResponseDto,
  AnalyzeResumeDto,
  DiffQueryDto,
  DiffResponseDto,
  ExportResumeDto,
  ExportResponseDto,
  OkDto,
  ResumeDetailResponseDto,
  ResumeListResponseDto,
  RewriteResponseDto,
  RewriteResumeDto,
  UploadResponseDto,
  UploadResumeDto,
  VersionAnalysisResponseDto,
  VersionEnvelopeDto,
  VersionResponseDto,
} from './dto';
import { ResumesService } from './resumes.service';

const MAX_PDF_SIZE = 5 * 1024 * 1024;

@ApiTags('resumes')
@ApiCookieAuth('arr_token')
@UseGuards(JwtAuthGuard)
@Controller('resumes')
export class ResumesController {
  constructor(private readonly resumes: ResumesService) {}

  @Post()
  @UseInterceptors(FileInterceptor('file', {
    storage: memoryStorage(),
    limits: { fileSize: MAX_PDF_SIZE, files: 1 },
    fileFilter: (_request, file, callback) => {
      if (file.mimetype !== 'application/pdf') return callback(new BadRequestException('Only PDF files are accepted'), false);
      callback(null, true);
    },
  }))
  @ApiConsumes('multipart/form-data')
  @ApiBody({ schema: { type: 'object', properties: { file: { type: 'string', format: 'binary' }, title: { type: 'string' } }, required: ['file'] } })
  @ApiCreatedResponse({ type: UploadResponseDto })
  upload(@Req() request: AuthenticatedRequest, @UploadedFile() file: Express.Multer.File | undefined, @Body() body: UploadResumeDto) {
    return this.resumes.upload(request, file, body.title);
  }

  @Get()
  @ApiOkResponse({ type: ResumeListResponseDto })
  list(@Req() request: AuthenticatedRequest) { return this.resumes.list(request); }

  @Get(':id')
  @ApiParam({ name: 'id' })
  @ApiOkResponse({ type: ResumeDetailResponseDto })
  get(@Req() request: AuthenticatedRequest, @Param('id') id: string) { return this.resumes.get(request, id); }

  @Get(':id/versions/:versionId')
  @ApiOkResponse({ type: VersionEnvelopeDto })
  getVersion(@Req() request: AuthenticatedRequest, @Param('id') id: string, @Param('versionId') versionId: string) {
    return this.resumes.getVersion(request, id, versionId);
  }

  @Post(':id/export')
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({ type: ExportResponseDto })
  recordExport(@Req() request: AuthenticatedRequest, @Param('id') id: string, @Body() body: ExportResumeDto) {
    return this.resumes.recordExport(request, id, body);
  }

  @Delete(':id')
  @ApiOkResponse({ type: OkDto })
  remove(@Req() request: AuthenticatedRequest, @Param('id') id: string) { return this.resumes.remove(request, id); }

  @Post(':id/analyze')
  @UseGuards(AnalysisRateLimitGuard)
  @ApiCreatedResponse({ type: AnalysisResponseDto })
  analyze(@Req() request: AuthenticatedRequest, @Param('id') id: string, @Body() body: AnalyzeResumeDto) {
    return this.resumes.analyze(request, id, body);
  }

  @Get(':id/analyses')
  @ApiOkResponse({ type: AnalysesResponseDto })
  analyses(@Req() request: AuthenticatedRequest, @Param('id') id: string) {
    return this.resumes.analysesForResume(request, id);
  }

  @Get(':id/versions/:versionId/analysis')
  @ApiOkResponse({ type: VersionAnalysisResponseDto })
  analysisForVersion(@Req() request: AuthenticatedRequest, @Param('id') id: string, @Param('versionId') versionId: string) {
    return this.resumes.analysisForVersion(request, id, versionId);
  }

  @Post(':id/rewrite')
  @ApiCreatedResponse({ type: RewriteResponseDto })
  rewrite(@Req() request: AuthenticatedRequest, @Param('id') id: string, @Body() body: RewriteResumeDto) {
    return this.resumes.rewrite(request, id, body);
  }

  @Get(':id/diff')
  @ApiOkResponse({ type: DiffResponseDto })
  diff(@Req() request: AuthenticatedRequest, @Param('id') id: string, @Query() query: DiffQueryDto) {
    return this.resumes.diffVersions(request, id, query);
  }
}
