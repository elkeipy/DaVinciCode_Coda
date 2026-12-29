import { useState } from 'react';
import type { GameAction } from '@davinci/shared';

interface Props {
  actions: GameAction[];
}

const COLLAPSED_COUNT = 4;

export default function GameLog({ actions }: Props) {
  const [expanded, setExpanded] = useState(false);
  if (actions.length === 0) {
    return null;
  }
  const visibleActions = actions.slice(expanded ? 0 : -COLLAPSED_COUNT).reverse();
  const getActionColorClass = (text: string): string => {
    if (text.includes('✓')) {
      return 'text-emerald-400';
    }
    if (text.includes('✗')) {
      return 'text-rose-400';
    }
    return 'text-slate-400';
  };
  return (
    <div className="text-xs px-2">
      <div className={`space-y-1 ${expanded ? 'max-h-60 overflow-y-auto' : ''}`}>
        {visibleActions.map((a) => (
          <p key={a.id} className={getActionColorClass(a.text)}>
            {a.text}
          </p>
        ))}
      </div>
      {actions.length > COLLAPSED_COUNT && (
        <button
          type="button"
          onClick={() => setExpanded(!expanded)}
          aria-expanded={expanded}
          className="min-h-[44px] text-slate-400 underline"
        >
          {expanded ? '기록 접기' : `기록 전체 보기 (${actions.length})`}
        </button>
      )}
    </div>
  );
}
