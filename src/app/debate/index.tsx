import { Redirect, router } from 'expo-router';

import { useNames } from '@/features/couple/use-names';
import { currentPartner } from '@/features/debate/machine';
import { HandoffStep } from '@/features/debate/steps/handoff-step';
import { JudgingStep } from '@/features/debate/steps/judging-step';
import { JuryStep } from '@/features/debate/steps/jury-step';
import { SafetyStep } from '@/features/debate/steps/safety-step';
import { TurnStep } from '@/features/debate/steps/turn-step';
import { useDebateStore } from '@/features/debate/store';
import { RevealSequence } from '@/features/reveal/reveal-sequence';

/** One route for the whole debate: it shows the step that matches the current phase. */
export default function DebateScreen() {
  const debate = useDebateStore((s) => s.debate);
  const clear = useDebateStore((s) => s.clear);
  const names = useNames();

  if (!debate) return <Redirect href="/" />;

  switch (debate.phase) {
    case 'turn':
      return <TurnStep key={`turn-${currentPartner(debate)}`} debate={debate} />;
    case 'handoff':
    case 'jury-handoff':
      return <HandoffStep debate={debate} />;
    case 'judging':
      return <JudgingStep debate={debate} />;
    case 'jury':
      return <JuryStep key={`jury-${currentPartner(debate)}`} debate={debate} />;
    case 'safety':
      return <SafetyStep />;
    case 'reveal':
      return (
        <RevealSequence
          key={debate.id}
          verdict={debate.verdict!}
          ticketId={debate.ticketId}
          nameA={names.a}
          nameB={names.b}
          onRematch={() => {
            clear();
            router.replace('/debate/new');
          }}
          onHome={() => {
            clear();
            router.dismissTo('/'); // back to the existing Home, never a second copy
          }}
        />
      );
  }
}
