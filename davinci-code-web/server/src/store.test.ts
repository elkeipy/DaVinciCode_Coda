import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppStore, SESSION_RETENTION_MS } from './store.js';

describe('disconnected sessions', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  const onlineNames = (store: AppStore) => store.getLobbyState().onlineUsers.map((u) => u.nickname);

  it('disappear from the online list immediately', () => {
    const store = new AppStore();
    store.registerSession('s1', 'stays');
    store.registerSession('s2', 'leaves');
    store.removeSocket('s2');
    expect(onlineNames(store)).toEqual(['stays']);
  });

  it('can reconnect within the retention time and then stay registered', () => {
    const store = new AppStore();
    const { sessionId, reconnectToken } = store.registerSession('old', 'player');
    store.removeSocket('old');
    vi.advanceTimersByTime(SESSION_RETENTION_MS - 1);
    expect(store.reconnectSession('new', sessionId, reconnectToken)).not.toBeNull();
    vi.advanceTimersByTime(SESSION_RETENTION_MS * 2);
    expect(onlineNames(store)).toEqual(['player']);
  });

  it('are deleted after the retention time', () => {
    const store = new AppStore();
    const { sessionId, reconnectToken } = store.registerSession('old', 'player');
    store.removeSocket('old');
    vi.advanceTimersByTime(SESSION_RETENTION_MS);
    expect(store.sessions.size).toBe(0);
    expect(store.reconnectSession('new', sessionId, reconnectToken)).toBeNull();
  });
});

describe('reconnectSession', () => {
  it('rejects a session id without its reconnect token', () => {
    const store = new AppStore();
    const victim = store.registerSession('victim-socket', 'victim');
    // 로비에 공개되는 값만으로는 세션을 넘겨받을 수 없어야 한다.
    const publicId = store.getLobbyState().onlineUsers[0].sessionId;
    expect(store.reconnectSession('attacker-socket', publicId, undefined)).toBeNull();
    expect(store.reconnectSession('attacker-socket', publicId, publicId)).toBeNull();
    expect(store.getSessionBySocket('victim-socket')).toBe(victim);
  });

  it('moves the session to the new socket when the token matches', () => {
    const store = new AppStore();
    const session = store.registerSession('old-socket', 'player');
    expect(session.reconnectToken).toBeTruthy();
    expect(store.reconnectSession('new-socket', session.sessionId, session.reconnectToken)).toBe(session);
    expect(store.getSessionBySocket('new-socket')).toBe(session);
    expect(store.getSessionBySocket('old-socket')).toBeUndefined();
  });

  it('never includes the token in lobby or room state', () => {
    const store = new AppStore();
    const session = store.registerSession('socket', 'player');
    expect(session.reconnectToken).toBeTruthy();
    const room = store.createRoom(session.sessionId, 'room');
    const broadcast = JSON.stringify([store.getLobbyState(), store.getRoomState(room.roomId)]);
    expect(broadcast).not.toContain(session.reconnectToken);
  });
});

describe('nicknames', () => {
  const online = (store: AppStore) => store.getLobbyState().onlineUsers.map((u) => u.nickname);

  it('are numbered only while the same name is connected', () => {
    const store = new AppStore();
    store.registerSession('s1', 'kim');
    expect(store.registerSession('s2', 'kim').nickname).toBe('kim#2');
    store.removeSocket('s1');
    store.removeSocket('s2');
    expect(store.registerSession('s3', 'kim').nickname).toBe('kim');
  });

  it('stay unique when a user reconnects after the name was reused', () => {
    const store = new AppStore();
    const first = store.registerSession('s1', 'kim');
    store.removeSocket('s1');
    store.registerSession('s2', 'kim');
    store.reconnectSession('s3', first.sessionId, first.reconnectToken);
    expect(online(store).sort()).toEqual(['kim', 'kim#2']);
  });

  it('do not leave a duplicate user when one socket joins twice', () => {
    const store = new AppStore();
    store.registerSession('s1', 'kim');
    store.registerSession('s1', 'lee');
    expect(online(store)).toEqual(['lee']);
  });
});
