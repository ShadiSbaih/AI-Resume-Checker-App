import type { Request } from 'express';
import type { HydratedDocument } from 'mongoose';
import type { UserRecord } from '../database/schemas';

export type UserDocument = HydratedDocument<UserRecord>;

export interface AuthenticatedRequest extends Request {
  user: UserDocument;
}

export interface AppConfig {
  nodeEnv: string;
  port: number;
  mongoUri: string;
  jwtSecret: string;
  jwtExpiresIn: string;
  cookieName: string;
  clientOrigins: string[];
  groqApiKey: string;
  groqModel: string;
}
