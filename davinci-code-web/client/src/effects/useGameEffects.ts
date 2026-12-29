import { useCallback, useLayoutEffect, useRef } from 'react';
import { EffectPlayer } from './EffectPlayer';
import { detectGameEvents, type EffectView } from './gameEvents';

/** 게임 상태가 바뀔 때마다 알맞은 효과를 재생한다. 돌려준 ref를 게임 영역과 효과 층에 단다. */
export function useGameEffects(game: EffectView | null) {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const layerRef = useRef<HTMLDivElement | null>(null);
  const playerRef = useRef<EffectPlayer | null>(null);
  const previousRef = useRef<EffectView | null>(null);

  const stop = useCallback(() => {
    playerRef.current?.finish();
    playerRef.current = null;
  }, []);

  useLayoutEffect(() => {
    if (!game) {
      stop();
      previousRef.current = null;
      return;
    }
    if (!stageRef.current || !layerRef.current || previousRef.current === game) {
      return;
    }
    playerRef.current ??= new EffectPlayer(stageRef.current, layerRef.current);
    playerRef.current.update(detectGameEvents(previousRef.current, game));
    previousRef.current = game;
  }, [game, stop]);

  useLayoutEffect(() => stop, [stop]);

  return { stageRef, layerRef };
}
