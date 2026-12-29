import { describe, expect, it } from 'vitest';
import { AppStore } from './store.js';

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
