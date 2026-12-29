import { test, expect, type Browser, type Page, type WebSocketRoute } from '@playwright/test';

interface Player {
  page: Page;
  /** 네트워크 끊김을 흉내 낸다. serverNotices=false면 서버는 아직 연결된 것으로 안다. */
  cut: (serverNotices: boolean) => Promise<void>;
}

async function enter(browser: Browser, nickname: string): Promise<Player> {
  const page = await (await browser.newContext()).newPage();
  const links: { client: WebSocketRoute; server: WebSocketRoute }[] = [];
  await page.routeWebSocket(/socket\.io/, (client) => {
    const server = client.connectToServer();
    // 기본 동작은 한쪽이 닫히면 반대쪽도 닫는다. 끊김을 서버가 모르는 상황을 만들기 위해 막는다.
    client.onClose(() => {});
    links.push({ client, server });
  });
  await page.goto('/');
  await page.getByPlaceholder('닉네임 입력').fill(nickname);
  await page.getByRole('button', { name: '로비 입장' }).click();
  await expect(page.getByRole('heading', { name: '로비' })).toBeVisible({ timeout: 10000 });
  await expect.poll(() => links.length).toBeGreaterThan(0);
  return {
    page,
    cut: async (serverNotices) => {
      const link = links.at(-1)!;
      if (serverNotices) {
        await link.server.close();
      }
      await link.client.close();
    },
  };
}

async function startRoom(browser: Browser): Promise<{ host: Player; guest: Player }> {
  const title = `재접속 ${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const host = await enter(browser, '방장');
  const guest = await enter(browser, '손님');
  await host.page.getByRole('button', { name: '+ 방 만들기' }).click();
  await host.page.getByPlaceholder('ROOM 1').fill(title);
  await host.page.getByRole('button', { name: '생성', exact: true }).click();
  const card = guest.page.locator('div.rounded-xl', { hasText: title });
  await card.getByRole('button', { name: '들어가기' }).click();
  await host.page.getByRole('button', { name: /게임 시작/ }).click();
  await expect(guest.page.getByText('남은 더미')).toBeVisible();
  return { host, guest };
}

const banner = (page: Page) => page.getByText('다시 연결하는 중');

test('resumes the game when the server has not noticed the drop', async ({ browser }) => {
  const { host, guest } = await startRoom(browser);
  await guest.cut(false);
  await expect(banner(guest.page)).toBeVisible();
  await expect(banner(guest.page)).toBeHidden({ timeout: 10000 });
  await expect(guest.page.getByText('남은 더미')).toBeVisible();
  await guest.page.getByRole('button', { name: /채팅/ }).click();
  await guest.page.getByPlaceholder('메시지 입력').fill('돌아왔어요');
  await guest.page.getByRole('button', { name: '전송' }).click();
  await host.page.getByRole('button', { name: /채팅/ }).click();
  await expect(host.page.getByText('돌아왔어요')).toBeVisible();
});

test('returns to the waiting room when the game was aborted', async ({ browser }) => {
  const { host, guest } = await startRoom(browser);
  await guest.cut(true);
  await expect(host.page.getByRole('button', { name: '게임 시작 (2인)' })).toBeVisible({ timeout: 10000 });
  await expect(guest.page.getByText('방장 시작 대기')).toBeVisible();
});

test('returns to the lobby when the room is gone', async ({ browser }) => {
  const { page, cut } = await enter(browser, '혼자');
  await page.getByRole('button', { name: '+ 방 만들기' }).click();
  await page.getByRole('button', { name: '생성', exact: true }).click();
  await expect(page.getByRole('button', { name: '나가기' })).toBeVisible();
  await cut(true);
  await expect(page.getByRole('heading', { name: '로비' })).toBeVisible({ timeout: 10000 });
});

test('returns to the entry page when the session expired', async ({ browser }) => {
  const context = await browser.newContext();
  const page = await context.newPage();
  await page.goto('/');
  await page.evaluate(() => {
    localStorage.setItem('davinci_sessionId', 'expired');
    localStorage.setItem('davinci_reconnectToken', 'expired');
  });
  await page.reload();
  await expect(page.getByRole('alert')).toContainText('세션이 만료');
  await page.getByPlaceholder('닉네임 입력').fill('다시입장');
  await page.getByRole('button', { name: '로비 입장' }).click();
  await expect(page.getByRole('heading', { name: '로비' })).toBeVisible();
  await expect(page.getByRole('alert')).toBeHidden();
});
