import { z } from 'zod';

const configSchema = z.object({
  DATABASE_URL: z.string().min(1),
  PORT: z.coerce.number().int().default(4000),
  ADMIN_TOKEN: z.string().optional(),
  ANTHROPIC_API_KEY: z.string().optional(),
  ANTHROPIC_MODEL: z.string().default('claude-opus-5-6'),
  ANTHROPIC_FALLBACK_MODEL: z.string().optional(),
  AI_DAILY_BUDGET_USD: z.coerce.number().min(0).default(2),
});

/** Settings from the environment, checked once so a bad deploy fails at start. */
export class AppConfig {
  readonly databaseUrl: string;
  readonly port: number;
  readonly adminToken: string | undefined;
  readonly anthropicApiKey: string | undefined;
  readonly anthropicModel: string;
  readonly anthropicFallbackModel: string | undefined;
  readonly aiDailyBudgetUsd: number;

  constructor(env: NodeJS.ProcessEnv = process.env) {
    const parsed = configSchema.safeParse(env);
    if (!parsed.success) {
      // Names only. A value could be a secret.
      const names = parsed.error.issues.map((issue) => issue.path.join('.')).join(', ');
      throw new Error(`Missing or invalid environment variables: ${names}`);
    }
    this.databaseUrl = parsed.data.DATABASE_URL;
    this.port = parsed.data.PORT;
    this.adminToken = parsed.data.ADMIN_TOKEN || undefined;
    this.anthropicApiKey = parsed.data.ANTHROPIC_API_KEY || undefined;
    this.anthropicModel = parsed.data.ANTHROPIC_MODEL;
    this.anthropicFallbackModel = parsed.data.ANTHROPIC_FALLBACK_MODEL || undefined;
    this.aiDailyBudgetUsd = parsed.data.AI_DAILY_BUDGET_USD;
  }
}
