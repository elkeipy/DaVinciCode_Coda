import type { GameEvent } from './gameEvents';
import { sounds, vibrate } from './feedback';

const CANCELLED = Symbol('cancelled');
const GREEN = '#34d399';
const RED = '#fb7185';
const ORANGE = '#ea580c';
const VIOLET = '#a78bfa';
const PRIMARY = '#5eead4';
const AMBER = '#fbbf24';

const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

interface Offset {
  left: number;
  top: number;
}

/**
 * 이미 최신 상태로 그려진 화면 위에 효과만 덧입힌다.
 * 게임 상태나 입력을 막지 않으며, 중간에 멈춰도 finish()로 원래 화면이 남는다.
 */
export class EffectPlayer {
  private run = 0;
  private animations = new Set<Animation>();
  private covers = new Map<string, HTMLElement>();
  private hidden = new Set<HTMLElement>();
  private offsets = new Map<string, Offset>();
  private snapshots = new Map<string, HTMLElement>();

  constructor(
    private readonly stage: HTMLElement,
    private readonly layer: HTMLElement,
  ) {}

  /** 새 화면이 그려진 직후 호출한다. */
  update(events: GameEvent[]): void {
    if (events.length > 0) {
      this.finish();
      if (!document.hidden) {
        this.prepare(events);
        void this.playAll(events);
      }
    }
    this.slideMovedTiles(events);
    this.remember();
  }

  /** 진행 중인 효과를 즉시 끝내고 실제 화면만 남긴다. */
  finish(): void {
    this.run += 1;
    this.animations.forEach((a) => a.cancel());
    this.animations.clear();
    this.covers.forEach((c) => c.remove());
    this.covers.clear();
    this.hidden.forEach((el) => (el.style.visibility = ''));
    this.hidden.clear();
    this.layer.replaceChildren();
  }

  private async playAll(events: GameEvent[]): Promise<void> {
    const run = this.run;
    const wait = (ms: number) =>
      new Promise<void>((resolve, reject) =>
        setTimeout(() => (run === this.run ? resolve() : reject(CANCELLED)), ms),
      );
    try {
      for (const event of events) {
        await this.play(event, wait);
      }
      this.finish();
    } catch (e) {
      if (e !== CANCELLED) {
        this.finish();
        throw e;
      }
    }
  }

  // --- 화면 요소

  private tile(id: string): HTMLElement | null {
    return this.stage.querySelector(`[data-tile="${id}"]`);
  }

  private tiles(): HTMLElement[] {
    return [...this.stage.querySelectorAll<HTMLElement>('[data-tile]')];
  }

  private board(id: string): HTMLElement | null {
    return this.stage.querySelector(`[data-player="${id}"]`);
  }

  private remember(): void {
    this.offsets.clear();
    this.snapshots.clear();
    for (const el of this.tiles()) {
      const id = el.dataset.tile!;
      this.offsets.set(id, { left: el.offsetLeft, top: el.offsetTop });
      this.snapshots.set(id, el.querySelector('button')!.cloneNode(true) as HTMLElement);
    }
  }

  private hide(el: HTMLElement | null): void {
    if (el) {
      el.style.visibility = 'hidden';
      this.hidden.add(el);
    }
  }

  private show(el: HTMLElement): void {
    el.style.visibility = '';
    this.hidden.delete(el);
  }

  /** 결과가 미리 보이지 않도록 타일 위에 이전 모습이나 뒷면을 덮는다. */
  private cover(id: string, face: 'previous' | 'back'): void {
    const el = this.tile(id);
    const button = el?.querySelector('button');
    if (!el || !button || this.covers.has(id)) {
      return;
    }
    const previous = face === 'previous' ? this.snapshots.get(id) : undefined;
    const cover = document.createElement('div');
    cover.className = (previous ?? button).className;
    cover.textContent = previous?.textContent ?? '';
    cover.setAttribute('aria-hidden', 'true');
    cover.dataset.fxCover = id;
    Object.assign(cover.style, {
      position: 'absolute',
      inset: '4px',
      display: 'grid',
      placeItems: 'center',
      minWidth: '0',
      pointerEvents: 'none',
    });
    el.append(cover);
    this.covers.set(id, cover);
  }

  private uncover(id: string): void {
    this.covers.get(id)?.remove();
    this.covers.delete(id);
  }

  private prepare(events: GameEvent[]): void {
    const still = reducedMotion();
    for (const event of events) {
      if (still) {
        continue;
      }
      if (event.type === 'deal') {
        event.tileIds.forEach((id) => {
          this.cover(id, 'back');
          this.hide(this.tile(id));
        });
      } else if (event.type === 'draw') {
        this.cover(event.tileId, 'back');
        this.hide(this.tile(event.tileId));
      } else if (event.type === 'correct' || event.type === 'expose') {
        this.cover(event.tileId, 'previous');
      } else if (event.type === 'win') {
        this.hide(this.stage.querySelector('[data-winner]'));
      }
    }
  }

  // --- 움직임

  private animate(el: Element, keyframes: Keyframe[], duration: number, options: KeyframeAnimationOptions = {}): void {
    const animation = el.animate(keyframes, {
      duration,
      easing: 'cubic-bezier(.2,.8,.3,1)',
      fill: 'backwards',
      ...options,
    });
    this.animations.add(animation);
    animation.onfinish = () => {
      if (options.fill !== 'both') {
        this.animations.delete(animation);
      }
    };
  }

  private slideMovedTiles(events: GameEvent[]): void {
    if (reducedMotion() || events.some((e) => e.type === 'deal')) {
      return;
    }
    for (const el of this.tiles()) {
      const before = this.offsets.get(el.dataset.tile!);
      if (!before || (before.left === el.offsetLeft && before.top === el.offsetTop)) {
        continue;
      }
      const x = before.left - el.offsetLeft;
      const y = before.top - el.offsetTop;
      this.animate(el, [{ transform: `translate(${x}px,${y}px)` }, { transform: 'none' }], 300);
    }
  }

  private add(css: Partial<CSSStyleDeclaration>, text = ''): HTMLElement {
    const el = document.createElement('div');
    el.textContent = text;
    Object.assign(el.style, { position: 'absolute', ...css });
    this.layer.append(el);
    return el;
  }

  private label(text: string, color: string, target: Element): void {
    const box = target.getBoundingClientRect();
    const el = this.add(
      {
        left: `${Math.min(Math.max(box.left + box.width / 2, 72), window.innerWidth - 72)}px`,
        top: `${box.bottom + 12}px`,
        color,
        fontWeight: '800',
        fontSize: '26px',
        whiteSpace: 'nowrap',
        textShadow: '0 2px 10px #0f172a, 0 0 3px #0f172a',
      },
      text,
    );
    const at = 'translate(-50%,-50%) rotate(-8deg)';
    this.animate(
      el,
      [
        { transform: `${at} scale(.3)`, opacity: 0 },
        { transform: `${at} scale(1.25)`, opacity: 1, offset: 0.25 },
        { transform: `${at} scale(1)`, opacity: 1, offset: 0.75 },
        { transform: `translateY(-14px) ${at}`, opacity: 0 },
      ],
      900,
      { fill: 'both' },
    );
  }

  private ring(target: Element, color: string): void {
    const box = target.getBoundingClientRect();
    const el = this.add({
      left: `${box.left}px`,
      top: `${box.top}px`,
      width: `${box.width}px`,
      height: `${box.height}px`,
      border: `3px solid ${color}`,
      borderRadius: '12px',
    });
    const grow = reducedMotion() ? 'none' : 'scale(2.3)';
    this.animate(el, [{ opacity: 0.9 }, { transform: grow, opacity: 0 }], 450, { fill: 'both' });
  }

  private burst(x: number, y: number, count: number, colors: string[], spread: number, fall: number, duration = 750): void {
    for (let i = 0; i < count; i += 1) {
      const angle = Math.random() * Math.PI * 2;
      const distance = spread * (0.4 + Math.random() * 0.6);
      const dx = Math.cos(angle) * distance;
      const dy = Math.sin(angle) * distance;
      const el = this.add({
        left: `${x}px`,
        top: `${y}px`,
        width: '7px',
        height: '7px',
        borderRadius: '2px',
        background: colors[i % colors.length],
      });
      this.animate(
        el,
        [
          { transform: 'none', opacity: 1 },
          { transform: `translate(${dx * 0.8}px,${dy - fall * 0.3}px) rotate(200deg)`, opacity: 1, offset: 0.45 },
          { transform: `translate(${dx}px,${dy + fall}px) rotate(${Math.random() * 720}deg)`, opacity: 0 },
        ],
        duration * (0.7 + Math.random() * 0.5),
        { fill: 'both' },
      );
    }
  }

  private flash(color: string): void {
    const el = this.add({ inset: '0', background: color });
    this.animate(el, [{ opacity: 0.35 }, { opacity: 0 }], 320, { fill: 'both' });
  }

  private shake(el: Element, distance: number, duration = 260): void {
    const steps = [0, -1, 1, -0.7, 0.7, 0];
    this.animate(el, steps.map((s) => ({ transform: `translateX(${s * distance}px)` })), duration);
  }

  private pop(el: Element, scale: number): void {
    this.animate(
      el,
      [
        { transform: 'none' },
        { transform: `scale(${scale})`, offset: 0.35 },
        { transform: 'scale(.96)', offset: 0.7 },
        { transform: 'none' },
      ],
      300,
    );
  }

  /** 덮개를 벗기며 뒤집는다. base는 뒤집는 동안 유지할 위치·크기다. */
  private async flip(id: string, el: Element, duration: number, wait: (ms: number) => Promise<void>, base = ''): Promise<void> {
    const at = (degree: number) => ({ transform: `${base} perspective(600px) rotateY(${degree}deg)` });
    this.animate(el, [at(0), at(90)], duration / 2, { easing: 'ease-in', fill: 'both' });
    await wait(duration / 2);
    this.uncover(id);
    sounds.flip();
    this.animate(el, [at(-90), at(0)], duration / 2, { easing: 'ease-out', fill: base ? 'both' : 'backwards' });
    if (!base) {
      this.release(el);
    }
    await wait(duration / 2);
  }

  /** fill로 고정된 이전 움직임을 풀어 타일이 원래 자리로 돌아가게 한다. */
  private release(el: Element): void {
    for (const animation of this.animations) {
      const effect = animation.effect as KeyframeEffect | null;
      if (effect?.target === el && animation.effect?.getTiming().fill === 'both') {
        animation.cancel();
        this.animations.delete(animation);
      }
    }
  }

  private fromPile(el: Element): string {
    const pile = this.stage.querySelector('[data-pile]');
    if (!pile) {
      return 'translateY(-40px)';
    }
    const from = pile.getBoundingClientRect();
    const to = el.getBoundingClientRect();
    return `translate(${from.left + from.width / 2 - to.left - to.width / 2}px,${from.top + from.height / 2 - to.top - to.height / 2}px)`;
  }

  private async fly(el: HTMLElement, wait: (ms: number) => Promise<void>): Promise<void> {
    const start = this.fromPile(el);
    this.show(el);
    this.animate(
      el,
      [{ transform: `${start} scale(.5) rotate(-14deg)` }, { transform: 'scale(1.12) rotate(4deg)', offset: 0.8 }, { transform: 'none' }],
      270,
    );
    await wait(270);
    sounds.tick();
  }

  // --- 사건별 효과

  private play(event: GameEvent, wait: (ms: number) => Promise<void>): Promise<void> {
    switch (event.type) {
      case 'deal':
        return this.playDeal(event.tileIds, wait);
      case 'turn':
        return this.playTurn(wait);
      case 'draw':
        return this.playDraw(event.tileId, event.mine, wait);
      case 'correct':
        return this.playCorrect(event, wait);
      case 'wrong':
        return this.playWrong(event, wait);
      case 'expose':
        return this.playExpose(event.tileId, event.byMe, wait);
      case 'eliminated':
        return this.playEliminated(event.playerId, wait);
      case 'win':
        return this.playWin(event.mine, wait);
    }
  }

  private async playDeal(ids: string[], wait: (ms: number) => Promise<void>): Promise<void> {
    if (reducedMotion()) {
      return;
    }
    const step = Math.min(75, 900 / ids.length);
    const own = this.stage.querySelector('[data-own]');
    const flights = ids.map(async (id, i) => {
      const el = this.tile(id);
      if (!el) {
        return;
      }
      await wait(i * step);
      await this.fly(el, wait);
      if (!own?.contains(el)) {
        this.uncover(id);
      }
    });
    await Promise.all(flights);
    const mine = ids.filter((id) => own?.contains(this.tile(id)));
    await Promise.all(
      mine.map(async (id, i) => {
        await wait(i * 80);
        const el = this.tile(id);
        if (el) {
          await this.flip(id, el, 240, wait);
        }
      }),
    );
  }

  private async playTurn(wait: (ms: number) => Promise<void>): Promise<void> {
    sounds.turn();
    vibrate(40);
    if (reducedMotion()) {
      return;
    }
    const own = this.stage.querySelector('[data-own]');
    if (own) {
      this.ringBoard(own);
    }
    const el = this.add(
      {
        left: '50%',
        top: '45%',
        color: PRIMARY,
        fontWeight: '800',
        fontSize: '44px',
        whiteSpace: 'nowrap',
        textShadow: '0 2px 14px #0f172a, 0 0 4px #0f172a',
      },
      '내 턴!',
    );
    this.animate(
      el,
      [
        { transform: 'translate(-60vw,-50%) translateX(-50%)', opacity: 0 },
        { transform: 'translate(-8px,-50%) translateX(-50%)', opacity: 1, offset: 0.3 },
        { transform: 'translate(8px,-50%) translateX(-50%)', opacity: 1, offset: 0.7 },
        { transform: 'translate(60vw,-50%) translateX(-50%)', opacity: 0 },
      ],
      950,
      { fill: 'both' },
    );
    await wait(950);
  }

  private ringBoard(board: Element): void {
    this.animate(
      board,
      [{ boxShadow: `0 0 0 2px ${PRIMARY}, 0 0 0 0 ${PRIMARY}aa` }, { boxShadow: `0 0 0 2px ${PRIMARY}, 0 0 0 16px ${PRIMARY}00` }],
      650,
    );
  }

  private async playDraw(id: string, mine: boolean, wait: (ms: number) => Promise<void>): Promise<void> {
    const el = this.tile(id);
    if (!el || reducedMotion()) {
      return;
    }
    if (!mine) {
      await this.fly(el, wait);
      this.uncover(id);
      return;
    }
    const box = el.getBoundingClientRect();
    const stage = this.stage.getBoundingClientRect();
    const start = this.fromPile(el);
    const center = `translate(${stage.left + stage.width / 2 - box.left - box.width / 2}px,${stage.top + stage.height * 0.45 - box.top - box.height / 2}px) scale(2)`;
    this.show(el);
    this.animate(el, [{ transform: `${start} scale(.5)` }, { transform: center }], 300, { fill: 'both' });
    await wait(320);
    await this.flip(id, el, 240, wait, center);
    await wait(420);
    this.release(el);
    this.animate(el, [{ transform: center }, { transform: 'none' }], 260, { easing: 'ease-in' });
    await wait(260);
    sounds.tick();
    this.ring(el, VIOLET);
    this.pop(el, 1.18);
    await wait(300);
  }

  private async playCorrect(
    { tileId, streak, byMe, onMe }: Extract<GameEvent, { type: 'correct' }>,
    wait: (ms: number) => Promise<void>,
  ): Promise<void> {
    const el = this.tile(tileId);
    if (!el) {
      return;
    }
    if (!reducedMotion()) {
      this.animate(
        el,
        [0, -2, 2, -2, 2, -3, 3, 0].map((x) => ({ transform: `translateX(${x}px) rotate(${x}deg)` })),
        300,
      );
      await wait(300);
      await this.flip(tileId, el, 170, wait);
      this.pop(el, 1.28);
      const box = el.getBoundingClientRect();
      this.burst(box.left + box.width / 2, box.top + box.height / 2, 18, [GREEN, PRIMARY, '#fde68a'], 80, 30);
      this.flash(GREEN);
      this.shake(this.stage, 3);
    }
    sounds.correct(streak);
    if (byMe) {
      vibrate(30);
    } else if (onMe) {
      vibrate([30, 40, 30]);
    }
    this.ring(el, GREEN);
    this.label(streak > 1 ? `${streak}연속!` : '정답!', GREEN, el);
    await wait(850);
  }

  private async playWrong(
    { targetTileId, playerId, timeout, byMe }: Extract<GameEvent, { type: 'wrong' }>,
    wait: (ms: number) => Promise<void>,
  ): Promise<void> {
    const target = (targetTileId && this.tile(targetTileId)) || this.board(playerId);
    if (!target) {
      return;
    }
    sounds.wrong();
    if (byMe) {
      vibrate([60, 40, 60]);
    }
    this.label(timeout ? '시간 초과!' : '땡!', RED, target);
    this.ring(target, RED);
    if (!reducedMotion()) {
      this.shake(target, 7, 380);
      this.flash('#e11d48');
      this.shake(this.stage, 5);
    }
    await wait(480);
  }

  private async playExpose(id: string, byMe: boolean, wait: (ms: number) => Promise<void>): Promise<void> {
    const el = this.tile(id);
    if (!el) {
      return;
    }
    if (reducedMotion()) {
      this.ring(el, ORANGE);
      return;
    }
    this.animate(
      el,
      [
        { transform: 'none' },
        { transform: 'translateY(-14px) scale(1.25)', offset: 0.55, easing: 'ease-in' },
        { transform: 'scale(1.1,.85)', offset: 0.8 },
        { transform: 'none' },
      ],
      380,
    );
    await wait(290);
    this.uncover(id);
    sounds.thud();
    if (byMe) {
      vibrate(80);
    }
    this.ring(el, ORANGE);
    const box = el.getBoundingClientRect();
    this.burst(box.left + box.width / 2, box.bottom, 12, [ORANGE, '#94a3b8'], 45, 0);
    this.shake(this.stage, 4);
    await wait(450);
  }

  private async playEliminated(playerId: string, wait: (ms: number) => Promise<void>): Promise<void> {
    const board = this.board(playerId);
    if (!board) {
      return;
    }
    if (!reducedMotion()) {
      const tiles = [...board.querySelectorAll('[data-tile]')];
      tiles.forEach((el, i) =>
        this.animate(el, [{ transform: 'none' }, { transform: 'rotate(16deg) translateY(5px)', offset: 0.5 }, { transform: 'none' }], 420, {
          delay: i * 60,
        }),
      );
      await wait(420);
    }
    const box = board.getBoundingClientRect();
    const stamp = this.add(
      {
        left: `${box.left + box.width / 2}px`,
        top: `${box.top + box.height / 2}px`,
        color: AMBER,
        background: '#0f172acc',
        border: '3px solid',
        borderRadius: '8px',
        padding: '2px 12px',
        fontWeight: '800',
        fontSize: '26px',
      },
      '탈락',
    );
    const at = 'translate(-50%,-50%) rotate(-10deg)';
    const from = reducedMotion() ? at : `${at} scale(2.6)`;
    this.animate(stamp, [{ transform: from, opacity: 0 }, { transform: at, opacity: 1 }], 200, { easing: 'ease-in', fill: 'both' });
    await wait(200);
    sounds.thud();
    if (!reducedMotion()) {
      this.shake(this.stage, 4);
    }
    await wait(800);
    stamp.remove();
  }

  private async playWin(mine: boolean, wait: (ms: number) => Promise<void>): Promise<void> {
    const banner = this.stage.querySelector<HTMLElement>('[data-winner]');
    sounds.win();
    if (mine) {
      vibrate([60, 60, 60, 60, 160]);
    }
    if (!banner || reducedMotion()) {
      return;
    }
    this.show(banner);
    banner.scrollIntoView({ block: 'nearest' });
    this.animate(
      banner,
      [{ transform: 'scale(.4)', opacity: 0 }, { transform: 'scale(1.1)', opacity: 1, offset: 0.6 }, { transform: 'none' }],
      420,
    );
    const colors = [PRIMARY, '#fde68a', RED, VIOLET, '#ffffff'];
    const { innerWidth: width, innerHeight: height } = window;
    this.burst(width * 0.2, height * 0.45, 40, colors, 200, 220, 1500);
    this.burst(width * 0.8, height * 0.45, 40, colors, 200, 220, 1500);
    await wait(1800);
  }
}
