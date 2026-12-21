import 'dotenv/config';
import crypto from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

let jwtSecret = process.env.JWT_SECRET;
if (!jwtSecret) {
  if (process.env.NODE_ENV === 'production') {
    console.warn('[config] JWT_SECRET is not set in production; generating an ephemeral secret. Set JWT_SECRET in env so tokens survive restarts.');
  }
  jwtSecret = crypto.randomBytes(32).toString('hex');
}

export const config = {
  port: Number(process.env.PORT || 4000),
  nodeEnv: process.env.NODE_ENV || 'development',
  jwtSecret,
  corsOrigin: process.env.CORS_ORIGIN || '*',
  databaseUrl: (process.env.DATABASE_URL || '').trim(),
  sqlitePath: process.env.SQLITE_PATH
    ? path.resolve(rootDir, process.env.SQLITE_PATH)
    : path.resolve(rootDir, 'data', 'krikbuzz.db'),
  adminEmail: (process.env.ADMIN_EMAIL || 'admin@krikbuzz.live').toLowerCase(),
  adminPassword: process.env.ADMIN_PASSWORD || 'Admin@1234',
  adminName: process.env.ADMIN_NAME || 'Match Admin',
  demoFanEmail: (process.env.DEMO_FAN_EMAIL || 'fan@krikbuzz.live').toLowerCase(),
  demoFanPassword: process.env.DEMO_FAN_PASSWORD || 'Fan@1234',
  demoFanName: process.env.DEMO_FAN_NAME || 'Rohit Fan',
  simulatorEnabled: process.env.SIMULATOR_ENABLED !== 'false',
  simulatorIntervalMs: Math.max(500, Number(process.env.SIMULATOR_INTERVAL_MS || 3000)),
  geminiApiKey: (process.env.GEMINI_API_KEY || '').trim(),
  geminiModel: process.env.GEMINI_MODEL || 'gemini-2.5-flash',
  groqApiKey: (process.env.GROQ_API_KEY || '').trim(),
  groqModel: process.env.GROQ_MODEL || 'llama-3.1-8b-instant',
  openrouterApiKey: (process.env.OPENROUTER_API_KEY || '').trim(),
  openrouterModel: process.env.OPENROUTER_MODEL || 'google/gemini-2.0-flash-001',
  clientDistDir: path.resolve(rootDir, 'client', 'dist'),
};

export function hasLlmKey() {
  return Boolean(config.geminiApiKey || config.groqApiKey || config.openrouterApiKey);
}
