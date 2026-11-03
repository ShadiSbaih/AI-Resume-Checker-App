import { Module } from '@nestjs/common';
import { AiService } from './ai.service';
import { DiffService } from './diff.service';
import { GroqClientService } from './groq-client.service';
import { PdfService } from './pdf.service';

@Module({ providers: [AiService, DiffService, GroqClientService, PdfService], exports: [AiService, DiffService, GroqClientService, PdfService] })
export class IntegrationsModule {}
