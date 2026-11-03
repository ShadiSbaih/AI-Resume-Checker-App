import { Injectable, InternalServerErrorException } from '@nestjs/common';
import { z } from 'zod';
import { GroqClientService } from './groq-client.service';
import type { ParsedSections } from '../database/schemas';

const issueSchema = z.preprocess(
  (value) => typeof value === 'string'
    ? { title: 'Resume Issue', severity: 'medium', explanation: value, fix: 'Revise to improve clarity, formatting, or ATS keyword match.' }
    : value,
  z.object({
    title: z.string().default('Resume Issue'),
    severity: z.preprocess((value) => typeof value === 'string' ? value.toLowerCase() : value, z.enum(['low', 'medium', 'high']).catch('medium')),
    explanation: z.string().default(''),
    fix: z.string().default(''),
  }),
);

const analysisSchema = z.object({
  atsScore: z.coerce.number().min(0).max(100),
  scoreBreakdown: z.object({
    keywords: z.coerce.number().min(0).max(25).default(15),
    formatting: z.coerce.number().min(0).max(25).default(15),
    impact: z.coerce.number().min(0).max(25).default(15),
    clarity: z.coerce.number().min(0).max(25).default(15),
  }).default({ keywords: 15, formatting: 15, impact: 15, clarity: 15 }),
  issues: z.array(issueSchema).default([]),
  strengths: z.array(z.preprocess((value) => typeof value === 'string' ? { title: 'Key Strength', evidence: value } : value, z.object({ title: z.string().default('Key Strength'), evidence: z.string().default('') }))).default([]),
  bulletRewrites: z.array(z.preprocess((value) => typeof value === 'string' ? { section: 'Experience', original: '', rewritten: value, rationale: 'Improved phrasing and impact.' } : value, z.object({ section: z.string().default('Experience'), original: z.string().default(''), rewritten: z.string().default(''), rationale: z.string().default('') }))).default([]),
  keywordsPresent: z.array(z.string()).default([]),
  keywordsMissing: z.array(z.string()).default([]),
  summary: z.string().default(''),
});

const linkSchema = z.object({ label: z.string().default(''), url: z.string().default('') });
const parsedSectionsSchema = z.object({
  basics: z.object({ name: z.string().default(''), title: z.string().default(''), location: z.string().default(''), email: z.string().default(''), phone: z.string().default(''), links: z.array(linkSchema).default([]) }).default({ name: '', title: '', location: '', email: '', phone: '', links: [] }),
  summary: z.string().default(''),
  experience: z.array(z.object({ company: z.string().default(''), role: z.string().default(''), location: z.string().default(''), period: z.string().default(''), bullets: z.array(z.string()).default([]) })).default([]),
  education: z.array(z.object({ degree: z.string().default(''), school: z.string().default(''), location: z.string().default(''), period: z.string().default(''), details: z.string().default('') })).default([]),
  skills: z.array(z.string()).default([]),
  projects: z.array(z.object({ name: z.string().default(''), description: z.string().default(''), tech: z.array(z.string()).default([]), links: z.array(linkSchema).default([]) })).default([]),
  certifications: z.array(z.object({ name: z.string().default(''), issuer: z.string().default(''), year: z.string().default('') })).default([]),
  languages: z.array(z.string()).default([]),
  interests: z.array(z.string()).default([]),
});

export const EMPTY_PARSED_SECTIONS: ParsedSections = {
  basics: { name: '', title: '', location: '', email: '', phone: '', links: [] },
  summary: '', experience: [], education: [], skills: [], projects: [], certifications: [], languages: [], interests: [],
};

function unwrapObject(value: unknown, key: string): unknown {
  if (!value || typeof value !== 'object') return value;
  const record = value as Record<string, unknown>;
  if (key in record) return value;
  for (const child of Object.values(record)) {
    if (child && typeof child === 'object' && key in (child as Record<string, unknown>)) return child;
  }
  return value;
}

@Injectable()
export class AiService {
  constructor(private readonly groq: GroqClientService) {}

  async analyzeResume(input: { rawText: string; targetRole?: string }) {
    const prompt = [
      'You are a senior technical recruiter and ATS expert reviewing a resume.',
      input.targetRole ? `Target role: ${input.targetRole}.` : 'No specific target role was provided - assess for the role the candidate appears to be aiming for.',
      '',
      'Score the resume from 0-100 based on ATS readiness (keyword match, parseable formatting, quantified impact, clarity).',
      'Identify 5 prioritized issues, 5 standout strengths, and 5-10 weak bullets rewritten to be stronger, quantified, and ATS-friendly.',
      'Rewrites must preserve original meaning. Each rewrite needs a rationale.',
      'Identify keywords clearly present and notable keywords missing for the target role. Be specific and evidence-based.',
      'Return only a single flat JSON object with atsScore, scoreBreakdown, issues, strengths, bulletRewrites, keywordsPresent, keywordsMissing, and summary.',
      '', 'RESUME TEXT:', '----------', input.rawText, '----------',
    ].join('\n');
    let lastError: unknown;
    for (let attempt = 1; attempt <= 2; attempt += 1) {
      try {
        const { parsed, usage } = await this.groq.createJsonCompletion({ prompt, temperature: 0.4 });
        const validated = analysisSchema.parse(unwrapObject(parsed, 'atsScore'));
        return {
          analysis: validated,
          model: this.groq.modelName,
          promptTokens: usage.prompt_tokens || 0,
          responseTokens: usage.completion_tokens || 0,
        };
      } catch (error) {
        lastError = error;
        if (attempt === 2) break;
      }
    }
    throw new InternalServerErrorException(`Groq analysis failed: ${lastError instanceof Error ? lastError.message : 'unknown error'}`);
  }

  async parseResume(rawText: string): Promise<ParsedSections> {
    if (!rawText.trim()) return EMPTY_PARSED_SECTIONS;
    const prompt = [
      'You are a resume parser. The input is text extracted from a PDF - lines may be jumbled or out of natural reading order.',
      'Extract basics, summary, experience, education, skills, projects, certifications, languages, and interests.',
      'Be conservative: omit fields that are not clearly present. Do not invent or paraphrase - extract verbatim where possible.',
      'Each experience bullet should read as a complete sentence. Return only one valid JSON object.',
      '', 'RESUME TEXT:', '----------', rawText, '----------',
    ].join('\n');
    for (let attempt = 1; attempt <= 2; attempt += 1) {
      try {
        const { parsed } = await this.groq.createJsonCompletion({ prompt, temperature: 0.1 });
        return parsedSectionsSchema.parse(unwrapObject(parsed, 'basics')) as ParsedSections;
      } catch (error) {
        if (attempt === 2) return EMPTY_PARSED_SECTIONS;
      }
    }
    return EMPTY_PARSED_SECTIONS;
  }
}
