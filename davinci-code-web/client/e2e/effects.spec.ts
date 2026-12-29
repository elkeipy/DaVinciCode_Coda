import { test, expect, type Browser, type Page } from '@playwright/test';

async function enter(browser: Browser, nickname: string): Promise<Page> {
  const page = await (await browser.newContext({ viewport: { width: 390, height: 844 } })).newPage();
  await page.goto('/');
  await page.getByPlaceholder('닉네임 입력').fill(nickname);
  await page.getByRole('button', { name: '로비 입장' }).click();
  await expect(page.getByRole('heading', { name: '로비' })).toBeVisible({ timeout: 10000 });
  return page;
}

async function startGame(browser: Browser): Promise<Page[]> {
  const title = `효과 ${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const pages = [await enter(browser, '방장'), await enter(browser, '손님')];
  const [host, guest] = pages;
  await host.getByRole('button', { name: '+ 방 만들기' }).click();
  await host.getByPlaceholder('ROOM 1').fill(title);
  await host.getByRole('button', { name: '생성', exact: true }).click();
  await guest.locator('div.rounded-xl', { hasText: title }).getByRole('button', { name: '들어가기' }).click();
  await host.getByRole('button', { name: /게임 시작/ }).click();
  return pages;
}

/** 방장 차례가 되면 손님의 첫 타일을 추리한다. 정답은 손님 화면에서 읽는다. */
async function guessFirstTile(host: Page, guest: Page, correct: boolean): Promise<void> {
  await expect(host.getByText('추리가 필요합니다')).toBeVisible({ timeout: 15000 });
  const answer = await guest.locator('[data-own] [data-tile] button').first().innerText();
  const joker = answer.startsWith('J');
  const wrongNumber = answer === '0' ? '1' : '0';
  await host.locator('[data-player]:not([data-own]) [data-tile] button').first().click();
  await host.getByRole('button', { name: '추리', exact: true }).click();
  const panel = host.locator('div.fixed', { hasText: '추리 선언' });
  const claim = correct ? (joker ? '조커다' : answer) : wrongNumber;
  await panel.getByRole('button', { name: claim, exact: true }).click();
}

async function expectNoLeftovers(page: Page): Promise<void> {
  await expect(page.locator('[data-fx-cover]')).toHaveCount(0, { timeout: 8000 });
  await expect(page.locator('[data-tile][style*="hidden"]')).toHaveCount(0);
}

test('celebrates a correct guess on both screens and cleans up', async ({ browser }) => {
  const [host, guest] = await startGame(browser);
  await guessFirstTile(host, guest, true);
  await Promise.all([expect(host.getByText('정답!')).toBeVisible(), expect(guest.getByText('정답!')).toBeVisible()]);
  await expectNoLeftovers(host);
  await expect(host.getByText('정답!')).toHaveCount(0);
  await expect(host.locator('[data-player]:not([data-own]) [data-tile] button').first()).not.toHaveText('?');
});

test('marks a wrong guess and announces the next turn', async ({ browser }) => {
  const [host, guest] = await startGame(browser);
  await guessFirstTile(host, guest, false);
  await expect(host.getByText('땡!')).toBeVisible();
  await expect(guest.getByText('내 턴!', { exact: true })).toBeVisible();
  await expectNoLeftovers(host);
  await expectNoLeftovers(guest);
});

test('remembers the sound setting', async ({ browser }) => {
  const [host] = await startGame(browser);
  const sound = host.getByRole('button', { name: '효과음' });
  await expect(sound).toHaveAttribute('aria-pressed', 'false');
  await sound.click();
  await expect(sound).toHaveAttribute('aria-pressed', 'true');
  expect(await host.evaluate(() => localStorage.getItem('davinci_sound'))).toBe('on');
});
