import { z } from 'zod';

const score = z.coerce.number().min(0).max(100);
const rubric = z.object({
  logic: score,
  evidence: score,
  relevance: score,
  fairness: score,
  respect: score,
});

export const MAX_ARGUMENT_CHARS = 4000;
export const MAX_TOPIC_CHARS = 300;

export const judgeInputSchema = z.object({
  topic: z.string().trim().min(3).max(MAX_TOPIC_CHARS),
  language: z.enum(['en', 'pt-BR']),
  argumentA: z.string().trim().min(1).max(MAX_ARGUMENT_CHARS),
  argumentB: z.string().trim().min(1).max(MAX_ARGUMENT_CHARS),
});

/**
 * What the model must return. It sees the arguments as "1" and "2" (in random order);
 * judge.ts maps them back to A and B.
 */
export const modelVerdictSchema = z.object({
  scores: z.object({ '1': rubric, '2': rubric }),
  strengths: z.object({
    '1': z.array(z.string().min(1)).min(1).max(4),
    '2': z.array(z.string().min(1)).min(1).max(4),
  }),
  tips: z.object({ '1': z.string(), '2': z.string() }),
  summary: z.string(),
  safetyFlag: z.boolean(),
});
export type ModelVerdict = z.infer<typeof modelVerdictSchema>;

/** Extracts the JSON object from a model reply, tolerating ```json fences or text around it. */
export function parseModelJson(text: string): unknown {
  const start = text.indexOf('{');
  const end = text.lastIndexOf('}');
  if (start === -1 || end <= start) throw new Error('No JSON object in model reply');
  return JSON.parse(text.slice(start, end + 1));
}
