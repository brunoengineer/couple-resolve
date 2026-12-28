import type { JudgeInput, Verdict } from '@shared/types.ts';

import { hostedJudge, JudgeUnavailableError } from './hostedJudge';

export { JudgeUnavailableError };

/**
 * Asks the AI judge for a verdict. Throws JudgeUnavailableError when no AI judge can answer,
 * and the debate then falls back to Couple Jury mode.
 * Phase 5 adds "bring your own key" here, tried before giving up.
 */
export async function judgeDebate(input: JudgeInput): Promise<Verdict> {
  return hostedJudge(input);
}
