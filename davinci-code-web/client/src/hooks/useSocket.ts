import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { io, Socket } from 'socket.io-client';
import type { ChatMessage, GameState, LobbyState, PlayerBoard, RoomState } from '@davinci/shared';
import { useAppStore } from '../stores/sessionStore';

const SOCKET_URL = import.meta.env.VITE_SOCKET_URL ?? 'http://localhost:3001';

let socket: Socket | null = null;

export function getSocket(): Socket {
  if (!socket) {
    socket = io(SOCKET_URL, { autoConnect: false });
  }
  return socket;
}

export function useSocket(): Socket {
  const navigate = useNavigate();

  useEffect(() => {
    const s = getSocket();

    // 첫 접속뿐 아니라 네트워크가 끊겼다 이어질 때도 호출되므로 매번 세션을 복구한다.
    const onConnect = () => {
      const state = useAppStore.getState();
      state.setConnected(true);
      // 다른 탭이 localStorage를 덮어썼을 수 있어 이 탭의 세션을 우선한다.
      const sessionId = state.sessionId ?? localStorage.getItem('davinci_sessionId');
      const reconnectToken = state.sessionId
        ? state.reconnectToken
        : localStorage.getItem('davinci_reconnectToken');
      if (sessionId && reconnectToken) {
        s.emit('lobby:rejoin', { sessionId, reconnectToken });
      }
    };
    const onDisconnect = () => useAppStore.getState().setConnected(false);
    const onSessionAssigned = ({
      sessionId,
      nickname,
      reconnectToken,
    }: {
      sessionId: string;
      nickname: string;
      reconnectToken: string;
    }) => {
      const state = useAppStore.getState();
      state.setSession(sessionId, nickname, reconnectToken);
      if (state.room) {
        // 끊긴 사이 게임이 중단됐을 수 있다. 진행 중이면 서버가 상태를 다시 보낸다.
        state.setGame(null);
        s.emit('room:join', { roomId: state.room.room.roomId });
      }
    };
    const onLobbyState = (lobby: LobbyState) => useAppStore.getState().setLobby(lobby);
    const onRoomState = (room: RoomState | null) => useAppStore.getState().setRoom(room);
    const onGameState = (payload: {
      gameState: GameState;
      playerView: Record<string, PlayerBoard>;
      mySessionId: string;
    } | null) => useAppStore.getState().setGame(payload);
    const onChatMessage = (msg: ChatMessage) => useAppStore.getState().addChat(msg);
    const onChatHistory = ({
      scope,
      messages,
    }: {
      scope: 'lobby' | 'room';
      messages: ChatMessage[];
    }) => useAppStore.getState().setChatHistory(scope, messages);
    const onError = ({ code, message }: { code?: string; message: string }) => {
      if (code === 'SESSION_EXPIRED') {
        useAppStore.getState().clearSession();
      }
      if (code === 'ROOM_JOIN_FAILED') {
        useAppStore.getState().reset();
        navigate('/lobby');
      }
      useAppStore.getState().setError(message);
    };

    s.on('connect', onConnect);
    s.on('disconnect', onDisconnect);
    s.on('session:assigned', onSessionAssigned);
    s.on('lobby:state', onLobbyState);
    s.on('room:state', onRoomState);
    s.on('game:state', onGameState);
    s.on('chat:message', onChatMessage);
    s.on('chat:history', onChatHistory);
    s.on('error', onError);

    if (s.connected) {
      onConnect();
    } else {
      s.connect();
    }

    return () => {
      s.off('connect', onConnect);
      s.off('disconnect', onDisconnect);
      s.off('session:assigned', onSessionAssigned);
      s.off('lobby:state', onLobbyState);
      s.off('room:state', onRoomState);
      s.off('game:state', onGameState);
      s.off('chat:message', onChatMessage);
      s.off('chat:history', onChatHistory);
      s.off('error', onError);
    };
  }, []);

  return getSocket();
}
