import { describe, expect, it } from 'vitest';
import type { GameState, PlayerBoard, Tile } from '@davinci/shared';
import { detectGameEvents, type EffectView } from './gameEvents';

const tile = (id: string, extra: Partial<Tile> = {}): Tile => ({
  id, value: 5, color: 'black', revealed: false, position: 0, ...extra,
});
const board = (sessionId: string, tiles: Tile[], extra: Partial<PlayerBoard> = {}): PlayerBoard => ({
  sessionId, nickname: sessionId, tiles, eliminated: false, spectator: false, jokerReady: true, ...extra,
});

function view(state: Partial<GameState> = {}, boards?: Record<string, PlayerBoard>): EffectView {
  return {
    mySessionId: 'me',
    playerView: boards ?? {
      me: board('me', [tile('m1'), tile('m2')]),
      you: board('you', [tile('y1'), tile('y2')]),
    },
    gameState: {
      roomId: 'r', boards: {}, turnOrder: ['me', 'you'], currentTurnIndex: 0, phase: 'playing',
      winnerId: null, winnerNickname: null, actionLog: [], drawPile: [], drawnTileId: null,
      canContinueTurn: false, pendingPenalty: null, drawCooldownEndsAt: null, guessDeadlineEndsAt: null,
      ...state,
    },
  };
}
const log = (...texts: string[]) => texts.map((text, i) => ({ id: `${i}`, timestamp: i, text }));

describe('detectGameEvents', () => {
  it('deals every tile except the one drawn for the first turn', () => {
    expect(detectGameEvents(null, view({ drawnTileId: 'm2' }))).toEqual([
      { type: 'deal', tileIds: ['m1', 'y1', 'y2'] },
      { type: 'turn' },
      { type: 'draw', tileId: 'm2', mine: true },
    ]);
  });

  it('does not replay the deal when rejoining a game in progress', () => {
    expect(detectGameEvents(null, view({ actionLog: log('me 패스') }))).toEqual([]);
  });

  it('reports nothing when the state is merely re-sent', () => {
    expect(detectGameEvents(view(), view())).toEqual([]);
  });

  it('reports a correct guess with the current streak', () => {
    const next = view({ actionLog: log('me → you [1] = 5 ✗', 'me → you [1] = 3 ✓', 'me → you [2] = 5 ✓') }, {
      me: board('me', [tile('m1'), tile('m2')]),
      you: board('you', [tile('y1'), tile('y2', { revealed: true })]),
    });
    const prev = view({ actionLog: next.gameState.actionLog.slice(0, 2) });
    expect(detectGameEvents(prev, next)).toEqual([
      { type: 'correct', tileId: 'y2', streak: 2, byMe: true, onMe: false },
    ]);
  });

  it('reports a wrong guess, the exposed tile, then my turn and draw in order', () => {
    const prev = view({ currentTurnIndex: 1, drawnTileId: 'y2' });
    const next = view({ drawnTileId: 'm3', actionLog: log('you → me [2] = 5 ✗') }, {
      me: board('me', [tile('m1'), tile('m3'), tile('m2')]),
      you: board('you', [tile('y1'), tile('y2', { revealed: true })]),
    });
    expect(detectGameEvents(prev, next)).toEqual([
      { type: 'wrong', targetTileId: 'm2', playerId: 'you', timeout: false, byMe: false },
      { type: 'expose', tileId: 'y2', byMe: false },
      { type: 'turn' },
      { type: 'draw', tileId: 'm3', mine: true },
    ]);
  });

  it('reports a timeout without a target tile', () => {
    const next = view({ pendingPenalty: 'me', actionLog: log('me 시간 초과 ✗') });
    expect(detectGameEvents(view(), next)).toEqual([
      { type: 'wrong', targetTileId: null, playerId: 'me', timeout: true, byMe: true },
    ]);
  });

  it('reports elimination before the win', () => {
    const next = view(
      { phase: 'finished', winnerId: 'me', actionLog: log('me → you [1] = 5 ✓') },
      {
        me: board('me', [tile('m1')]),
        you: board('you', [tile('y1', { revealed: true })], { eliminated: true, spectator: true }),
      },
    );
    const prev = view({}, { me: board('me', [tile('m1')]), you: board('you', [tile('y1')]) });
    expect(detectGameEvents(prev, next).map((e) => e.type)).toEqual(['correct', 'eliminated', 'win']);
  });
});
