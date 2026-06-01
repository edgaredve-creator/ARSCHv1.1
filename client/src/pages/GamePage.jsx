import { useState, useEffect, useRef } from 'react';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import { Lobby } from '../components/lobby/Lobby';
import { GameBoard } from '../components/game/GameBoard';
import { RoundEndOverlay } from '../components/game/RoundEnd';
import { GameOverScreen } from '../components/game/GameOver';
import { ToastContainer } from '../components/ui/Toast';
import { useToast } from '../hooks/useToast';
import { isSoundEnabled, toggleSound } from '../utils/sounds';
import './GamePage.css';

export function GamePage({ onLeaderboard, onLogout }) {
  const { user } = useAuth();
  const { socket, connected } = useSocket();
  const { toasts, toast } = useToast();
  const [appView, setAppView] = useState('lobby'); // lobby | game
  const [gameState, setGameState] = useState(null);
  const [roomData, setRoomData] = useState(null);
  const [roundEndData, setRoundEndData] = useState(null);
  const [gameOverData, setGameOverData] = useState(null);
  const [soundOn, setSoundOn] = useState(isSoundEnabled());
  const roomDataRef = useRef(null);

  useEffect(() => { roomDataRef.current = roomData; }, [roomData]);

  // ── Main socket event routing ──────────────────────────────────────────────
  useEffect(() => {
    if (!socket) return;

    socket.on('game_state', (state) => {
      setGameState(state);
      if (state.phase === 'PLAYING' || state.phase === 'PEEK') {
        setAppView('game');
        setRoundEndData(null);
      }
    });

    socket.on('game_started', ({ room }) => {
      setRoomData(room);
      setAppView('game');
      setRoundEndData(null);
      setGameOverData(null);
    });

    socket.on('play_started', () => {
      setRoundEndData(null);
    });

    socket.on('round_end', (data) => {
      setRoundEndData(data);
    });

    socket.on('game_over', (data) => {
      setRoundEndData(null);
      setGameOverData(data);
    });

    socket.on('back_to_lobby', ({ room }) => {
      setRoomData(room);
      setGameState(null);
      setRoundEndData(null);
      setGameOverData(null);
      setAppView('lobby');
    });

    socket.on('error', ({ error }) => {
      toast.error(error);
    });

    socket.on('auth_error', () => {
      onLogout?.();
    });

    return () => {
      ['game_state','game_started','play_started','round_end',
       'game_over','back_to_lobby','error','auth_error'].forEach(e => socket.off(e));
    };
  }, [socket]);

  function handleRoomJoined(room) {
    setRoomData(room);
    if (room.phase !== 'LOBBY') setAppView('game');
  }

  function handleNextRound() {
    socket?.emit('next_round');
  }

  function handlePlayAgain() {
    socket?.emit('play_again');
  }

  function handleLeaveGame() {
    socket?.emit('leave_room');
    setRoomData(null);
    setGameState(null);
    setRoundEndData(null);
    setGameOverData(null);
    setAppView('lobby');
  }

  function handleToggleSound() {
    const on = toggleSound();
    setSoundOn(on);
    toast.info(on ? '🔊 Sound on' : '🔇 Sound off', 1500);
  }

  const isHost = roomData?.hostId === user?.id;
  const currentRound = gameState?.round || 1;

  return (
    <div className="game-page">
      {/* Top bar */}
      <div className="topbar">
        <div className="topbar-left">
          <span className="topbar-logo">🍡</span>
          <span className="topbar-title">Arschmallows</span>
        </div>
        <div className="topbar-right">
          {!connected && <span className="conn-indicator offline">📵 Offline</span>}
          <button className="btn btn-ghost btn-sm topbar-btn" onClick={handleToggleSound} title="Toggle sound">
            {soundOn ? '🔊' : '🔇'}
          </button>
          <button className="btn btn-ghost btn-sm topbar-btn" onClick={onLeaderboard} title="Leaderboard">
            🏆
          </button>
          <button className="btn btn-ghost btn-sm topbar-btn" onClick={onLogout} title="Logout">
            🚪
          </button>
        </div>
      </div>

      {/* Main content */}
      <div className="game-page-content">
        {appView === 'lobby' && (
          <Lobby socket={socket} onRoomJoined={handleRoomJoined} />
        )}

        {appView === 'game' && gameState && (
          <GameBoard
            socket={socket}
            gameState={gameState}
            roomCode={roomData?.code}
            onToast={(msg, type, dur) => toast[type || 'info'](msg, dur)}
          />
        )}
      </div>

      {/* Round end overlay */}
      {roundEndData && (
        <RoundEndOverlay
          roundData={roundEndData}
          players={roomData?.players || gameState?.players}
          isHost={isHost}
          onNextRound={handleNextRound}
          currentRound={currentRound}
          totalRounds={6}
        />
      )}

      {/* Game over overlay */}
      {gameOverData && (
        <GameOverScreen
          winner={gameOverData.winner}
          finalScores={gameOverData.finalScores}
          players={roomData?.players || gameState?.players}
          isHost={isHost}
          onPlayAgain={handlePlayAgain}
          onLeave={handleLeaveGame}
        />
      )}

      <ToastContainer toasts={toasts} />
    </div>
  );
}
