import { test, expect, type Browser, type Page } from '@playwright/test';

const TILE_COUNT = 13;
const LOG_COUNT = 12;

/** 긴 게임을 기다리지 않도록 서버가 보낸 game:state의 타일과 기록을 늘린다. */
function enlarge(message: string): string {
  if (!message.startsWith('42["game:state",{')) {
    return message;
  }
  const [event, payload] = JSON.parse(message.slice(2));
  for (const board of Object.values<{ tiles: { id: string }[] }>(payload.playerView)) {
    const [first] = board.tiles;
    board.tiles = Array.from({ length: TILE_COUNT }, (_, i) => ({ ...first, id: `${first.id}-${i}` }));
  }
  payload.gameState.actionLog = Array.from({ length: LOG_COUNT }, (_, i) => ({
    id: `log-${i + 1}`,
    timestamp: i,
    text: `기록 ${i + 1}번 ✗`,
  }));
  return `42${JSON.stringify([event, payload])}`;
}

async function enter(browser: Browser, nickname: string): Promise<Page> {
  const page = await (await browser.newContext({ viewport: { width: 390, height: 844 } })).newPage();
  let upgraded = false;
  await page.routeWebSocket(/socket\.io/, (client) => {
    upgraded = true;
    client.connectToServer().onMessage((m) => client.send(typeof m === 'string' ? enlarge(m) : m));
  });
  await page.goto('/');
  await page.getByPlaceholder('닉네임 입력').fill(nickname);
  await page.getByRole('button', { name: '로비 입장' }).click();
  await expect(page.getByRole('heading', { name: '로비' })).toBeVisible({ timeout: 10000 });
  await expect.poll(() => upgraded).toBe(true);
  return page;
}

async function startGame(browser: Browser): Promise<Page> {
  const title = `화면 ${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const host = await enter(browser, '방장');
  const guest = await enter(browser, '손님');
  await host.getByRole('button', { name: '+ 방 만들기' }).click();
  await host.getByPlaceholder('ROOM 1').fill(title);
  await host.getByRole('button', { name: '생성', exact: true }).click();
  await guest.locator('div.rounded-xl', { hasText: title }).getByRole('button', { name: '들어가기' }).click();
  await host.getByRole('button', { name: /게임 시작/ }).click();
  await expect(guest.getByText('남은 더미')).toBeVisible();
  return guest;
}

test('shows every tile without horizontal scrolling on a phone', async ({ browser }) => {
  const page = await startGame(browser);
  const tiles = page.locator('button.h-14');
  await expect(tiles).toHaveCount(TILE_COUNT * 2);
  const clipped = await tiles.evaluateAll((els) =>
    els.filter((el) => {
      const row = el.parentElement!.parentElement!.getBoundingClientRect();
      const { left, right } = el.getBoundingClientRect();
      return left < row.left || right > row.right;
    }).length,
  );
  expect(clipped).toBe(0);
});

test('shows the whole draw pile without horizontal scrolling on a phone', async ({ browser }) => {
  const page = await startGame(browser);
  const pile = page.locator('section', { hasText: '남은 더미' }).locator('div.flex').last();
  const overflow = await pile.evaluate((el) => el.scrollWidth - el.clientWidth);
  expect(overflow).toBe(0);
});

test('expands the game log to show every action', async ({ browser }) => {
  const page = await startGame(browser);
  await expect(page.getByText('기록 12번')).toBeVisible();
  await expect(page.getByText('기록 1번')).toHaveCount(0);
  await page.getByRole('button', { name: '기록 전체 보기 (12)' }).click();
  await expect(page.getByText(/^기록 \d+번/)).toHaveCount(LOG_COUNT);
  await page.getByText('기록 1번').scrollIntoViewIfNeeded();
  await expect(page.getByText('기록 1번')).toBeInViewport();
  await page.getByRole('button', { name: '기록 접기' }).click();
  await expect(page.getByText('기록 1번')).toHaveCount(0);
});
