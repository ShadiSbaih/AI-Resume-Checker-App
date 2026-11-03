import { Schema, Types } from 'mongoose';

export interface UserRecord {
  _id?: Types.ObjectId;
  email: string;
  passwordHash: string;
  name: string;
  createdAt?: Date;
  updatedAt?: Date;
}

export interface ResumeRecord {
  _id?: Types.ObjectId;
  userId: Types.ObjectId;
  title: string;
  currentVersionId: Types.ObjectId | null;
  latestVersionNumber: number;
  exportCount: number;
  createdAt?: Date;
  updatedAt?: Date;
}

export interface LinkRecord {
  label: string;
  url: string;
}

export interface ParsedSections {
  basics: {
    name?: string;
    title?: string;
    location?: string;
    email?: string;
    phone?: string;
    links?: LinkRecord[];
  };
  summary: string;
  experience: Array<{
    company: string;
    role: string;
    location: string;
    period: string;
    bullets: string[];
  }>;
  education: Array<{
    degree: string;
    school: string;
    location: string;
    period: string;
    details: string;
  }>;
  skills: string[];
  projects: Array<{
    name: string;
    description: string;
    tech: string[];
    links: LinkRecord[];
  }>;
  certifications: Array<{ name: string; issuer: string; year: string }>;
  languages: string[];
  interests: string[];
}

export interface ResumeVersionRecord {
  _id?: Types.ObjectId;
  resumeId: Types.ObjectId;
  versionNumber: number;
  label: string;
  rawText: string;
  parsedSections: ParsedSections;
  sourceType: 'upload' | 'rewrite';
  parentVersionId: Types.ObjectId | null;
  latestAnalysisId: Types.ObjectId | null;
  createdAt?: Date;
  updatedAt?: Date;
}

export interface AnalysisRecord {
  _id?: Types.ObjectId;
  userId: Types.ObjectId;
  resumeId: Types.ObjectId;
  versionId: Types.ObjectId;
  atsScore: number;
  scoreBreakdown: {
    keywords: number;
    formatting: number;
    impact: number;
    clarity: number;
  };
  issues: Array<{ title: string; severity: 'low' | 'medium' | 'high'; explanation: string; fix: string }>;
  strengths: Array<{ title: string; evidence: string }>;
  bulletRewrites: Array<{ _id?: Types.ObjectId; section: string; original: string; rewritten: string; rationale: string }>;
  keywordsPresent: string[];
  keywordsMissing: string[];
  summary: string;
  model: string;
  promptTokens?: number;
  responseTokens?: number;
  createdAt?: Date;
  updatedAt?: Date;
}

const linkSchema = new Schema<LinkRecord>(
  { label: String, url: String },
  { _id: false },
);

const parsedSectionsSchema = new Schema<ParsedSections>(
  {
    basics: {
      name: String,
      title: String,
      location: String,
      email: String,
      phone: String,
      links: { type: [linkSchema], default: [] },
    },
    summary: { type: String, default: '' },
    experience: {
      type: [new Schema({ company: String, role: String, location: String, period: String, bullets: [String] }, { _id: false })],
      default: [],
    },
    education: {
      type: [new Schema({ degree: String, school: String, location: String, period: String, details: String }, { _id: false })],
      default: [],
    },
    skills: { type: [String], default: [] },
    projects: {
      type: [new Schema({ name: String, description: String, tech: [String], links: { type: [linkSchema], default: [] } }, { _id: false })],
      default: [],
    },
    certifications: {
      type: [new Schema({ name: String, issuer: String, year: String }, { _id: false })],
      default: [],
    },
    languages: { type: [String], default: [] },
    interests: { type: [String], default: [] },
  },
  { _id: false },
);

export const UserSchema = new Schema<UserRecord>(
  {
    email: { type: String, required: true, unique: true, lowercase: true, trim: true, match: /^[^\s@]+@[^\s@]+\.[^\s@]+$/ },
    passwordHash: { type: String, required: true, select: false },
    name: { type: String, required: true, trim: true, maxlength: 80 },
  },
  {
    timestamps: true,
    toJSON: { transform: (_doc, result) => { const output = result as unknown as Record<string, unknown>; delete output.passwordHash; delete output.__v; return result; } },
  },
);

export const ResumeSchema = new Schema<ResumeRecord>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    title: { type: String, required: true, trim: true, maxlength: 120 },
    currentVersionId: { type: Schema.Types.ObjectId, ref: 'ResumeVersion', default: null },
    latestVersionNumber: { type: Number, default: 0 },
    exportCount: { type: Number, default: 0, min: 0 },
  },
  { timestamps: true },
);
ResumeSchema.index({ userId: 1, updatedAt: -1 });

export const ResumeVersionSchema = new Schema<ResumeVersionRecord>(
  {
    resumeId: { type: Schema.Types.ObjectId, ref: 'Resume', required: true, index: true },
    versionNumber: { type: Number, required: true, min: 1 },
    label: { type: String, required: true },
    rawText: { type: String, required: true },
    parsedSections: { type: parsedSectionsSchema, default: () => ({}) },
    sourceType: { type: String, enum: ['upload', 'rewrite'], required: true },
    parentVersionId: { type: Schema.Types.ObjectId, ref: 'ResumeVersion', default: null },
    latestAnalysisId: { type: Schema.Types.ObjectId, ref: 'Analysis', default: null },
  },
  { timestamps: true },
);
ResumeVersionSchema.index({ resumeId: 1, versionNumber: 1 }, { unique: true });

export const AnalysisSchema = new Schema<AnalysisRecord>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    resumeId: { type: Schema.Types.ObjectId, ref: 'Resume', required: true, index: true },
    versionId: { type: Schema.Types.ObjectId, ref: 'ResumeVersion', required: true, index: true },
    atsScore: { type: Number, min: 0, max: 100, required: true },
    scoreBreakdown: {
      keywords: { type: Number, min: 0, max: 25 },
      formatting: { type: Number, min: 0, max: 25 },
      impact: { type: Number, min: 0, max: 25 },
      clarity: { type: Number, min: 0, max: 25 },
    },
    issues: { type: [new Schema({ title: { type: String, required: true }, severity: { type: String, enum: ['low', 'medium', 'high'], default: 'medium' }, explanation: String, fix: String }, { _id: false })], default: [] },
    strengths: { type: [new Schema({ title: { type: String, required: true }, evidence: String }, { _id: false })], default: [] },
    bulletRewrites: { type: [new Schema({ section: String, original: { type: String, required: true }, rewritten: { type: String, required: true }, rationale: String })], default: [] },
    keywordsPresent: { type: [String], default: [] },
    keywordsMissing: { type: [String], default: [] },
    summary: { type: String, default: '' },
    model: { type: String, required: true },
    promptTokens: Number,
    responseTokens: Number,
  },
  { timestamps: true },
);

export const MONGOOSE_MODELS = [
  { name: 'User', schema: UserSchema, collection: 'users' },
  { name: 'Resume', schema: ResumeSchema, collection: 'resumes' },
  { name: 'ResumeVersion', schema: ResumeVersionSchema, collection: 'resumeversions' },
  { name: 'Analysis', schema: AnalysisSchema, collection: 'analyses' },
] as const;
