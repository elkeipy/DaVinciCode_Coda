import { describe, expect, it } from 'vitest';
import type { GameState, PlayerBoard, Tile } from '../types.js';
import { createFullDeck, dealTiles } from './deck.js';
import * as logic from './gameLogic.js';

const ME = 'me';
const OPPONENT = 'opponent';

function board(sessionId: string, tiles: Tile[], jokerReady = true): PlayerBoard {
  return { sessionId, nickname: sessionId, tiles, eliminated: false, spectator: false, jokerReady };
}

function game(overrides: Partial<GameState> = {}): GameState {
  return {
    roomId: 'room',
    boards: {
      [ME]: board(ME, [{ id: 'm1', value: 4, color: 'black', revealed: false, position: 0 }]),
      [OPPONENT]: board(OPPONENT, [
        { id: 'o1', value: 2, color: 'black', revealed: true, position: 0 },
        { id: 'o2', value: 7, color: 'white', revealed: false, position: 1 },
        {
          id: 'o3', value: 'joker', color: 'white', revealed: false, position: 2,
          jokerAssignedValue: 9, jokerPlaced: true,
        },
      ]),
    },
    turnOrder: [ME, OPPONENT],
    currentTurnIndex: 0,
    phase: 'playing',
    winnerId: null,
    winnerNickname: null,
    actionLog: [],
    drawPile: [
      { id: 'p1', value: 11, color: 'black', revealed: false, position: 0 },
      { id: 'p2', value: 'joker', color: 'black', revealed: false, position: 0, jokerPlaced: false },
    ],
    drawnTileId: null,
    canContinueTurn: false,
    pendingPenalty: null,
    drawCooldownEndsAt: null,
    guessDeadlineEndsAt: null,
    ...overrides,
  };
}

/** id·색·위치를 뺀 나머지. 숨김 타일끼리는 모두 같아야 구분할 수 없다. */
function distinguishing({ id: _id, color: _color, position: _position, ...rest }: Tile) {
  return rest;
}

describe('buildClientGameState', () => {
  it('makes hidden opponent tiles indistinguishable', () => {
    const [, number, joker] = logic.buildClientGameState(game(), ME).boards[OPPONENT].tiles;
    expect(distinguishing(number)).toStrictEqual(distinguishing(joker));
  });

  it('makes draw pile tiles indistinguishable', () => {
    const [number, joker] = logic.buildClientGameState(game(), ME).drawPile;
    expect(distinguishing(number)).toStrictEqual(distinguishing(joker));
  });

  it('keeps own tiles and revealed opponent tiles readable', () => {
    const view = logic.buildClientGameState(game(), ME);
    expect(view.boards[ME].tiles[0].value).toBe(4);
    expect(view.boards[OPPONENT].tiles[0].value).toBe(2);
  });

  it('does not tell opponents who holds an unplaced joker', () => {
    const state = game();
    state.boards[OPPONENT].jokerReady = false;
    expect(logic.buildClientGameState(state, ME).boards[OPPONENT].jokerReady).toBe(true);
    expect(logic.buildClientGameState(state, OPPONENT).boards[OPPONENT].jokerReady).toBe(false);
  });

  it('does not move opponent tiles when a joker is placed during the initial wait', () => {
    const number: Tile = { id: 'b', value: 7, color: 'white', revealed: false, position: 0 };
    const joker: Tile = {
      id: 'a', value: 'joker', color: 'white', revealed: false, position: 1, jokerPlaced: false,
    };
    const idsSeen = (tiles: Tile[]) =>
      logic
        .buildClientGameState(
          game({
            boards: { [ME]: board(ME, []), [OPPONENT]: board(OPPONENT, tiles) },
            drawCooldownEndsAt: Date.now() + 5_000,
          }),
          ME,
        )
        .boards[OPPONENT].tiles.map((t) => t.id);
    const placed: Tile = { ...joker, jokerPlaced: true, jokerAssignedValue: 0 };
    expect(idsSeen([number, joker])).toEqual(idsSeen([placed, number]));
  });

  it('does not leave a position gap where the hidden drawn tile sits', () => {
    const state = game({ currentTurnIndex: 1, drawnTileId: 'o2', drawCooldownEndsAt: Date.now() + 5_000 });
    const { tiles } = logic.buildClientGameState(state, ME).boards[OPPONENT];
    expect(tiles.map((t) => t.position)).toEqual([0, 1]);
  });
});

describe('dealTiles ids', () => {
  it('does not derive tile ids from tile values', () => {
    const idsInValueOrder = () => {
      const { hands, drawPile } = dealTiles(2);
      const all = [...hands.flat(), ...drawPile];
      return createFullDeck().map(
        (ref) => Number(all.find((t) => t.value === ref.value && t.color === ref.color)!.id.replace(/\D/g, '')),
      );
    };
    const ids = idsInValueOrder();
    expect(new Set(ids).size).toBe(26);
    expect(ids).not.toEqual([...ids].sort((a, b) => a - b));
  });
});
