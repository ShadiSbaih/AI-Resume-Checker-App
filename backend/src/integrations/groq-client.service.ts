import { Injectable, InternalServerErrorException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Groq from 'groq-sdk';

export interface JsonCompletionResult {
  parsed: unknown;
  usage: { prompt_tokens?: number; completion_tokens?: number };
}

@Injectable()
export class GroqClientService {
  private readonly client: Groq | null;
  private readonly model: string;

  constructor(config: ConfigService) {
    const apiKey = config.get<string>('GROQ_API_KEY', '');
    this.model = config.get<string>('GROQ_MODEL', 'llama-3.3-70b-versatile');
    this.client = apiKey ? new Groq({ apiKey, maxRetries: 0 }) : null;
  }

  get modelName(): string {
    return this.model;
  }

  async createJsonCompletion(input: { prompt: string; system?: string; temperature: number }): Promise<JsonCompletionResult> {
    if (!this.client) throw new InternalServerErrorException('GROQ_API_KEY is not configured on the server.');
    const response = await this.client.chat.completions.create({
      model: this.model,
      messages: [
        {
          role: 'system',
          content: input.system || 'You are a helpful AI assistant that responds exclusively with valid JSON matching the requested structure. Return a single root JSON object containing the requested fields directly.',
        },
        { role: 'user', content: input.prompt },
      ],
      response_format: { type: 'json_object' },
      temperature: input.temperature,
    });
    const message = response.choices[0]?.message;
    if ((message as (typeof message & { refusal?: string }) | undefined)?.refusal) throw new Error('Groq refused to generate the requested response');
    const content = message?.content;
    const text = Array.isArray(content)
      ? content.filter((part) => part.type === 'text').map((part) => part.text).join('').trim()
      : typeof content === 'string' ? content.trim() : '';
    if (!text) throw new Error('Groq returned an empty response');
    const cleaned = text.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();
    let parsed: unknown;
    try {
      parsed = JSON.parse(cleaned) as unknown;
    } catch {
      throw new Error('Groq returned invalid JSON');
    }
    return { parsed, usage: response.usage || {} };
  }
}
