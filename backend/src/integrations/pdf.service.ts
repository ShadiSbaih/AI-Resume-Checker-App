import { BadRequestException, Injectable } from '@nestjs/common';
import { PDFParse } from 'pdf-parse';

@Injectable()
export class PdfService {
  async extractText(buffer: Buffer): Promise<{ text: string; meta: { numPages: number | null } }> {
    try {
      const parser = new PDFParse({ data: buffer });
      const result = await parser.getText();
      await parser.destroy();
      const text = (result.text || '').trim();
      if (!text || text.length < 50) {
        throw new BadRequestException('Could not extract readable text - is this a scanned/image-only PDF?');
      }
      return { text, meta: { numPages: result.total || result.pages?.length || null } };
    } catch (error) {
      if (error instanceof BadRequestException) throw error;
      throw new BadRequestException(`Failed to parse PDF: ${error instanceof Error ? error.message : 'Unknown parser error'}`);
    }
  }
}
