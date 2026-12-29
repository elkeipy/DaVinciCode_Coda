import type { GameState, PlayerBoard } from '@davinci/shared';

export interface EffectView {
  gameState: GameState;
  playerView: Record<string, PlayerBoard>;
  mySessionId: string;
}

export type GameEvent =
  | { type: 'deal'; tileIds: string[] }
  | { type: 'turn' }
  | { type: 'draw'; tileId: string; mine: boolean }
  | { type: 'correct'; tileId: string; streak: number; byMe: boolean; onMe: boolean }
  | { type: 'wrong'; targetTileId: string | null; playerId: string; timeout: boolean; byMe: boolean }
  | { type: 'expose'; tileId: string; byMe: boolean }
  | { type: 'eliminated'; playerId: string }
  | { type: 'win'; mine: boolean };

function isMyTurn({ gameState, mySessionId }: EffectView): boolean {
  const waitingForInitialJokers = gameState.drawCooldownEndsAt !== null && gameState.drawnTileId === null;
  return (
    gameState.phase === 'playing' &&
    !waitingForInitialJokers &&
    gameState.turnOrder[gameState.currentTurnIndex] === mySessionId
  );
}

/** 기록에는 "추리한 사람 → 상대 [위치] = 값 ✗" 형태로 남는다. */
function findGuessedTile(text: string, boards: PlayerBoard[]): string | null {
  const position = Number(text.match(/\[(\d+)\] = \S+ ✗$/)?.[1]);
  const target = boards.find((b) => text.includes(` → ${b.nickname} [`));
  return target?.tiles[position - 1]?.id ?? null;
}

/** 직전 상태와 새 상태를 비교해 화면 효과를 줄 사건을 일어난 순서대로 돌려준다. */
export function detectGameEvents(prev: EffectView | null, next: EffectView): GameEvent[] {
  const { gameState, playerView, mySessionId } = next;
  const boards = Object.values(playerView);
  const events: GameEvent[] = [];

  if (!prev) {
    if (gameState.actionLog.length > 0) {
      return [];
    }
    const tileIds = boards.flatMap((b) => b.tiles.map((t) => t.id)).filter((id) => id !== gameState.drawnTileId);
    events.push({ type: 'deal', tileIds });
  }

  if (prev) {
    const actorId = prev.gameState.turnOrder[prev.gameState.currentTurnIndex];
    const byMe = actorId === mySessionId;
    const wasRevealed = new Set(
      Object.values(prev.playerView).flatMap((b) => b.tiles.filter((t) => t.revealed).map((t) => t.id)),
    );
    const log = gameState.actionLog;
    for (const { text } of log.slice(prev.gameState.actionLog.length)) {
      if (text.endsWith('✗')) {
        const targetTileId = findGuessedTile(text, Object.values(prev.playerView));
        events.push({ type: 'wrong', targetTileId, playerId: actorId, timeout: targetTileId === null, byMe });
      }
    }
    let streak = 0;
    while (streak < log.length && log[log.length - 1 - streak].text.endsWith('✓')) {
      streak += 1;
    }
    for (const board of boards) {
      for (const tile of board.tiles) {
        if (!tile.revealed || wasRevealed.has(tile.id)) {
          continue;
        }
        if (board.sessionId === actorId) {
          events.push({ type: 'expose', tileId: tile.id, byMe });
        } else {
          events.push({ type: 'correct', tileId: tile.id, streak, byMe, onMe: board.sessionId === mySessionId });
        }
      }
    }
    for (const board of boards) {
      if (board.eliminated && !prev.playerView[board.sessionId]?.eliminated) {
        events.push({ type: 'eliminated', playerId: board.sessionId });
      }
    }
    if (gameState.phase === 'finished' && prev.gameState.phase !== 'finished') {
      events.push({ type: 'win', mine: gameState.winnerId === mySessionId });
    }
  }

  if (isMyTurn(next) && !(prev && isMyTurn(prev))) {
    events.push({ type: 'turn' });
  }
  for (const board of boards) {
    const before = prev?.playerView[board.sessionId]?.tiles.map((t) => t.id);
    for (const { id } of board.tiles) {
      if (before ? !before.includes(id) : id === gameState.drawnTileId) {
        events.push({ type: 'draw', tileId: id, mine: board.sessionId === mySessionId });
      }
    }
  }
  return events;
}
