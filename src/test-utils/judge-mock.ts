// Mock of '@/services/judge' for screen tests:
//   jest.mock('@/services/judge', () => require('@/test-utils/judge-mock'));
export class JudgeUnavailableError extends Error {}
export class JudgeLimitError extends JudgeUnavailableError {
  readonly reason: 'device' | 'global';
  constructor(reason: 'device' | 'global') {
    super(`Daily limit reached (${reason})`);
    this.reason = reason;
  }
}
export const judgeDebate = jest.fn();
