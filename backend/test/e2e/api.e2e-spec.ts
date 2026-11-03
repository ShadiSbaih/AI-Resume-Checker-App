import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import { MongoMemoryReplSet } from 'mongodb-memory-server';
import type { INestApplication } from '@nestjs/common';
import type { ParsedSections } from '../../src/database/schemas';

const sections: ParsedSections = {
  basics: { name: 'Ada Lovelace', email: 'ada@example.com' },
  summary: 'Software engineer focused on reliable systems.',
  experience: [{ company: 'Analytical Engines', role: 'Engineer', location: 'London', period: '1842–1843', bullets: ['Built tests'] }],
  education: [],
  skills: ['TypeScript'],
  projects: [],
  certifications: [],
  languages: [],
  interests: [],
};

let replicaSet: MongoMemoryReplSet;
let app: INestApplication;
let pdfMock: { extractText: ReturnType<typeof vi.fn> };
let aiMock: { parseResume: ReturnType<typeof vi.fn>; analyzeResume: ReturnType<typeof vi.fn> };

async function register(name: string, email: string) {
  return request(app.getHttpServer())
    .post('/api/auth/register')
    .send({ name, email, password: 'correct horse battery staple' });
}

function cookieFrom(response: { headers: Record<string, string | string[] | undefined> }): string {
  const header = response.headers['set-cookie'];
  const cookie = Array.isArray(header) ? header[0] : header;
  if (!cookie) throw new Error('Expected the server to set the session cookie');
  return cookie.split(';')[0];
}

beforeAll(async () => {
  replicaSet = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
  process.env.MONGO_URI = replicaSet.getUri('ai_resume_checker_e2e');
  process.env.JWT_SECRET = 'e2e-test-secret-with-enough-entropy-000000000000';
  process.env.JWT_EXPIRES_IN = '1h';
  process.env.NODE_ENV = 'test';
  process.env.PORT = '8000';
  process.env.COOKIE_NAME = 'arr_token';
  process.env.CLIENT_ORIGIN = 'http://localhost:5173';
  process.env.GROQ_API_KEY = 'test-only-key';

  const [{ AppModule }, { Test }, { configureApplication }, { AiService }, { PdfService }] = await Promise.all([
    import('../../src/app.module'),
    import('@nestjs/testing'),
    import('../../src/main'),
    import('../../src/integrations/ai.service'),
    import('../../src/integrations/pdf.service'),
  ]);

  pdfMock = {
    extractText: vi.fn().mockResolvedValue({
      text: 'Ada Lovelace built tests and improved reliable software systems with clear, measurable impact.',
      meta: { numPages: 1 },
    }),
  };
  aiMock = {
    parseResume: vi.fn().mockResolvedValue(sections),
    analyzeResume: vi.fn().mockResolvedValue({
      analysis: {
        atsScore: 82,
        scoreBreakdown: { keywords: 21, formatting: 20, impact: 20, clarity: 21 },
        issues: [{ title: 'Add measurable impact', severity: 'medium', explanation: 'The bullet lacks a measurable result.', fix: 'Add a metric.' }],
        strengths: [{ title: 'Relevant skills', evidence: 'TypeScript is listed.' }],
        bulletRewrites: [{ section: 'experience', original: 'Built tests', rewritten: 'Built 20 automated tests', rationale: 'Adds measurable scope.' }],
        keywordsPresent: ['TypeScript'],
        keywordsMissing: ['NestJS'],
        summary: 'A strong technical profile with room to quantify impact.',
      },
      model: 'mock-groq',
      promptTokens: 32,
      responseTokens: 64,
    }),
  };

  const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
    .overrideProvider(AiService).useValue(aiMock)
    .overrideProvider(PdfService).useValue(pdfMock)
    .compile();
  app = configureApplication(moduleRef.createNestApplication({ bodyParser: false }));
  await app.init();
}, 120_000);

afterAll(async () => {
  await app?.close();
  await replicaSet?.stop();
});

describe('Nest API regression', () => {
  it('validates credentials and preserves cookie authentication behavior', async () => {
    const allowedOrigin = await request(app.getHttpServer()).get('/api/health').set('Origin', 'http://localhost:5173');
    expect(allowedOrigin.headers['access-control-allow-origin']).toBe('http://localhost:5173');
    expect(allowedOrigin.headers['access-control-allow-credentials']).toBe('true');
    const disallowedReadOrigin = await request(app.getHttpServer()).get('/api/health').set('Origin', 'https://untrusted.example');
    expect(disallowedReadOrigin.status).toBe(200);
    expect(disallowedReadOrigin.headers['access-control-allow-origin']).toBeUndefined();
    const disallowedWriteOrigin = await request(app.getHttpServer()).post('/api/auth/login')
      .set('Origin', 'https://untrusted.example').send({ email: 'user@example.com', password: 'password' });
    expect(disallowedWriteOrigin.status).toBe(403);
    expect(disallowedWriteOrigin.body.error.message).toBe('Request origin is not allowed');

    const unauthenticated = await request(app.getHttpServer()).get('/api/auth/me');
    expect(unauthenticated.status).toBe(401);
    expect(unauthenticated.body).toEqual({ error: expect.objectContaining({ message: expect.any(String) }) });

    const invalid = await request(app.getHttpServer()).post('/api/auth/login').send({ email: 'not-email', password: '' });
    expect(invalid.status).toBe(400);
    expect(invalid.body.error.message).toBe('Validation failed');
    expect(invalid.body.error.details).toBeInstanceOf(Array);

    const created = await register('Ada Lovelace', 'ADA@example.com');
    expect(created.status).toBe(201);
    expect(created.body.user).toMatchObject({ name: 'Ada Lovelace', email: 'ada@example.com' });
    expect(created.body.user.passwordHash).toBeUndefined();
    const cookie = cookieFrom(created);
    expect(cookie).toMatch(/^arr_token=/);
    expect(created.headers['set-cookie'][0]).toMatch(/httponly/i);

    const current = await request(app.getHttpServer()).get('/api/auth/me').set('Cookie', cookie);
    expect(current.status).toBe(200);
    expect(current.body.user._id).toBe(created.body.user._id);

    const profile = await request(app.getHttpServer()).patch('/api/auth/profile').set('Cookie', cookie).send({ name: 'Ada B. Lovelace' });
    expect(profile.status).toBe(200);
    expect(profile.body.user.name).toBe('Ada B. Lovelace');

    const password = await request(app.getHttpServer()).patch('/api/auth/password').set('Cookie', cookie).send({
      currentPassword: 'correct horse battery staple', newPassword: 'another secure password',
    });
    expect(password.status).toBe(200);
    expect(password.body).toEqual({ ok: true });

    const login = await request(app.getHttpServer()).post('/api/auth/login').send({ email: 'ada@example.com', password: 'another secure password' });
    expect(login.status).toBe(200);
    expect(cookieFrom(login)).toMatch(/^arr_token=/);

    const logout = await request(app.getHttpServer()).post('/api/auth/logout').set('Cookie', cookie);
    expect(logout.status).toBe(200);
    expect(logout.headers['set-cookie'][0]).toMatch(/arr_token=;/);
  });

  it('preserves owned resume upload, analysis, rewrite, diff, export, analytics, and deletion contracts', async () => {
    const owner = await register('Ada Lovelace', 'owner@example.com');
    const ownerCookie = cookieFrom(owner);
    const other = await register('Grace Hopper', 'other@example.com');
    const otherCookie = cookieFrom(other);

    const missingFile = await request(app.getHttpServer()).post('/api/resumes').set('Cookie', ownerCookie).field('title', 'Resume');
    expect(missingFile.status).toBe(400);
    expect(missingFile.body.error.message).toMatch(/file/i);

    const invalidPdf = await request(app.getHttpServer()).post('/api/resumes').set('Cookie', ownerCookie)
      .attach('file', Buffer.from('not a PDF document'), { filename: 'resume.pdf', contentType: 'application/pdf' });
    expect(invalidPdf.status).toBe(400);
    expect(invalidPdf.body.error.message).toMatch(/valid PDF/i);

    const uploaded = await request(app.getHttpServer()).post('/api/resumes').set('Cookie', ownerCookie)
      .field('title', 'Platform Engineer Resume')
      .attach('file', Buffer.from('%PDF-1.4\nmock fixture\n%%EOF'), { filename: 'resume.pdf', contentType: 'application/pdf' });
    expect(uploaded.status).toBe(201);
    expect(uploaded.body).toMatchObject({
      resume: { title: 'Platform Engineer Resume', latestVersionNumber: 1, exportCount: 0 },
      version: { versionNumber: 1, label: 'V1', sourceType: 'upload' },
      meta: { numPages: 1 },
    });
    const resumeId = uploaded.body.resume._id as string;
    const firstVersionId = uploaded.body.version._id as string;

    const list = await request(app.getHttpServer()).get('/api/resumes').set('Cookie', ownerCookie);
    expect(list.status).toBe(200);
    expect(list.body.resumes).toHaveLength(1);
    const detail = await request(app.getHttpServer()).get(`/api/resumes/${resumeId}`).set('Cookie', ownerCookie);
    expect(detail.body).toMatchObject({ resume: { _id: resumeId }, versions: [{ _id: firstVersionId, label: 'V1' }] });
    expect(detail.body.versions[0].rawText).toBeUndefined();

    const privateDetail = await request(app.getHttpServer()).get(`/api/resumes/${resumeId}`).set('Cookie', otherCookie);
    expect(privateDetail.status).toBe(404);
    const privateDelete = await request(app.getHttpServer()).delete(`/api/resumes/${resumeId}`).set('Cookie', otherCookie);
    expect(privateDelete.status).toBe(404);

    const analysisResult = await request(app.getHttpServer()).post(`/api/resumes/${resumeId}/analyze`).set('Cookie', ownerCookie)
      .send({ versionId: firstVersionId, targetRole: 'Senior TypeScript Engineer' });
    expect(analysisResult.status).toBe(201);
    expect(analysisResult.body.analysis).toMatchObject({ atsScore: 82, model: 'mock-groq', keywordsMissing: ['NestJS'] });
    expect(aiMock.analyzeResume).toHaveBeenCalledWith(expect.objectContaining({ targetRole: 'Senior TypeScript Engineer' }));
    const analysisId = analysisResult.body.analysis._id as string;
    const rewriteId = analysisResult.body.analysis.bulletRewrites[0]._id as string;

    const rewrite = await request(app.getHttpServer()).post(`/api/resumes/${resumeId}/rewrite`).set('Cookie', ownerCookie)
      .send({ analysisId, rewriteIds: [rewriteId] });
    expect(rewrite.status).toBe(201);
    expect(rewrite.body).toMatchObject({ appliedCount: 1, version: { versionNumber: 2, label: 'V2', sourceType: 'rewrite', parentVersionId: firstVersionId } });
    const secondVersionId = rewrite.body.version._id as string;

    const diff = await request(app.getHttpServer()).get(`/api/resumes/${resumeId}/diff`).set('Cookie', ownerCookie)
      .query({ from: firstVersionId, to: secondVersionId, mode: 'words' });
    expect(diff.status).toBe(200);
    expect(diff.body).toMatchObject({ from: { id: firstVersionId }, to: { id: secondVersionId }, stats: { added: expect.any(Number), removed: expect.any(Number) } });
    expect(diff.body.parts).toBeInstanceOf(Array);

    const exported = await request(app.getHttpServer()).post(`/api/resumes/${resumeId}/export`).set('Cookie', ownerCookie)
      .send({ versionId: secondVersionId });
    expect(exported.status).toBe(200);
    expect(exported.body).toEqual({ exportCount: 1 });

    const dashboard = await request(app.getHttpServer()).get('/api/dashboard').set('Cookie', ownerCookie);
    expect(dashboard.status).toBe(200);
    expect(dashboard.body).toMatchObject({ totals: { resumes: 1, rewrites: 1, analyses: 1, exports: 1 }, kpi: expect.any(Object), activity: expect.any(Array) });
    const insights = await request(app.getHttpServer()).get('/api/insights').set('Cookie', ownerCookie);
    expect(insights.status).toBe(200);
    expect(insights.body).toMatchObject({ empty: false, totalAnalyses: 1, averageScore: 82, bestScore: { value: 82 } });
    const versions = await request(app.getHttpServer()).get('/api/versions').set('Cookie', ownerCookie);
    expect(versions.body).toMatchObject({ totals: { all: 2, uploads: 1, rewrites: 1 }, versions: expect.any(Array) });
    const history = await request(app.getHttpServer()).get('/api/history').set('Cookie', ownerCookie);
    expect(history.body).toMatchObject({ totals: { all: 3, upload: 1, analyze: 1, rewrite: 1 }, events: expect.any(Array) });

    const removed = await request(app.getHttpServer()).delete(`/api/resumes/${resumeId}`).set('Cookie', ownerCookie);
    expect(removed.status).toBe(200);
    expect(removed.body).toEqual({ ok: true });
    const afterDelete = await request(app.getHttpServer()).get(`/api/resumes/${resumeId}`).set('Cookie', ownerCookie);
    expect(afterDelete.status).toBe(404);
    const emptyDashboard = await request(app.getHttpServer()).get('/api/dashboard').set('Cookie', ownerCookie);
    expect(emptyDashboard.body.totals).toEqual({ resumes: 0, rewrites: 0, analyses: 0, exports: 0 });
    const emptyInsights = await request(app.getHttpServer()).get('/api/insights').set('Cookie', ownerCookie);
    expect(emptyInsights.body).toMatchObject({ empty: true, totalAnalyses: 0, resumes: [] });
    const emptyVersions = await request(app.getHttpServer()).get('/api/versions').set('Cookie', ownerCookie);
    expect(emptyVersions.body).toMatchObject({ totals: { all: 0, uploads: 0, rewrites: 0 }, versions: [] });
    const emptyHistory = await request(app.getHttpServer()).get('/api/history').set('Cookie', ownerCookie);
    expect(emptyHistory.body).toMatchObject({ totals: { all: 0, upload: 0, analyze: 0, rewrite: 0 }, events: [] });
  });

  it('preserves auth rate limits and standard rate-limit headers', async () => {
    for (let attempt = 0; attempt < 24; attempt += 1) {
      const response = await request(app.getHttpServer()).post('/api/auth/login')
        .send({ email: `missing-${attempt}@example.com`, password: 'wrong password' });
      expect(response.status).toBe(401);
    }

    const limited = await request(app.getHttpServer()).post('/api/auth/login')
      .send({ email: 'too-many@example.com', password: 'wrong password' });
    expect(limited.status).toBe(429);
    expect(limited.body.error.message).toBe('Too many auth attempts - please wait and retry.');
    expect(limited.headers['ratelimit-policy']).toBe('30;w=900');
    expect(limited.headers.ratelimit).toMatch(/^limit=30, remaining=0, reset=\d+$/);
  });
});
