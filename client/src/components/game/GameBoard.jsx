import { useState, useEffect, useCallback, useRef } from 'react';
import { useAuth } from '../../context/AuthContext';
import { PlayerArea } from './PlayerArea';
import { GameCard } from './GameCard';
import { TurnTimer } from './TurnTimer';
import { Avatar } from '../ui/Avatar';
import { playSound } from '../../utils/sounds';
import './GameBoard.css';

// Action flow states
const FLOW = {
  IDLE: 'idle',
  DREW_CARD: 'drew_card',             // Drew a card, decide what to do
  MUST_FLIP: 'must_flip',             // Discarded drawn card, must flip own
  GROUP_SELECT: 'group_select',       // Selecting cards for group discard
  PENDING_SPY: 'pending_spy',         // Select target for SPY
  PENDING_SWAP_MY: 'pending_swap_my', // Select own card for SWAP
  PENDING_SWAP_THEIR: 'pending_swap_their', // Select target for SWAP
};

export function GameBoard({ socket, gameState, roomCode, onToast }) {
  const { user } = useAuth();
  const [flow, setFlow] = useState(FLOW.IDLE);
  const [drawnCard, setDrawnCard] = useState(null);
  const [selectedIndices, setSelectedIndices] = useState([]);
  const [swapMyIndex, setSwapMyIndex] = useState(null);
  const [swapTarget, setSwapTarget] = useState(null);
  const [spiedCard, setSpiedCard] = useState(null);
  const [actionLog, setActionLog] = useState([]);
  const lastTurnRef = useRef(null);

  const myPlayer = gameState?.players?.find(p => p.id === user?.id);
  const myIndex = gameState?.players?.findIndex(p => p.id === user?.id);
  const isMyTurn = gameState?.currentPlayerIndex === myIndex;
  const currentPlayer = gameState?.players?.[gameState?.currentPlayerIndex];
  const pendingAction = gameState?.pendingAction;
  const phase = gameState?.phase;

  // ── Socket listeners ──────────────────────────────────────────────────────
  useEffect(() => {
    if (!socket) return;

    socket.on('card_drawn', ({ card }) => {
      setDrawnCard(card);
      setFlow(FLOW.DREW_CARD);
      playSound('cardDraw');
    });

    socket.on('must_flip_card', () => {
      setDrawnCard(null);
      setFlow(FLOW.MUST_FLIP);
    });

    socket.on('spy_result', ({ card, targetPlayerId, cardIndex }) => {
      setSpiedCard({ card, targetPlayerId, cardIndex });
      setTimeout(() => setSpiedCard(null), 3000);
      playSound('spy');
    });

    socket.on('action_pending', ({ action }) => {
      addLog(`🎴 ${currentPlayer?.username || 'Someone'} played ${action}`);
    });

    socket.on('swap_done', ({ byPlayerId, targetPlayerId }) => {
      playSound('swap');
      addLog(`🔄 ${nameOf(byPlayerId)} swapped with ${nameOf(targetPlayerId)}`);
    });

    socket.on('go_again', ({ byPlayerId }) => {
      addLog(`⚡ ${nameOf(byPlayerId)} plays again!`);
    });

    socket.on('arschmallows_called', ({ username }) => {
      playSound('arschmallows');
      addLog(`🎉 ${username} called ARSCHMALLOWS!`);
    });

    socket.on('turn_timeout', () => {
      if (isMyTurn) onToast?.('⏱ Time\'s up! Turn skipped.', 'error');
      resetFlow();
    });

    socket.on('turn_changed', () => {
      if (lastTurnRef.current !== gameState?.currentPlayerIndex) {
        resetFlow();
        lastTurnRef.current = gameState?.currentPlayerIndex;
      }
    });

    socket.on('opponent_drew', ({ playerId, source }) => {
      if (playerId !== user.id) {
        addLog(`🃏 ${nameOf(playerId)} drew from ${source}`);
      }
    });

    socket.on('spy_used', ({ byPlayerId, targetPlayerId }) => {
      if (byPlayerId !== user.id) {
        addLog(`👁 ${nameOf(byPlayerId)} spied on ${nameOf(targetPlayerId)}`);
      }
    });

    return () => {
      ['card_drawn','must_flip_card','spy_result','action_pending','swap_done',
       'go_again','arschmallows_called','turn_timeout','turn_changed','opponent_drew','spy_used']
        .forEach(e => socket.off(e));
    };
  }, [socket, isMyTurn, gameState]);

  // Auto-reset flow on turn change
  useEffect(() => {
    if (!isMyTurn) { resetFlow(); }
  }, [isMyTurn]);

  // Notify on my turn
  useEffect(() => {
    if (isMyTurn && phase === 'PLAYING') {
      playSound('yourTurn');
      onToast?.('⚡ Your turn!', 'info', 2000);
    }
  }, [gameState?.currentPlayerIndex]);

  function addLog(msg) {
    setActionLog(prev => [msg, ...prev].slice(0, 8));
  }

  function nameOf(id) {
    return gameState?.players?.find(p => p.id === id)?.username || 'Unknown';
  }

  function resetFlow() {
    setFlow(FLOW.IDLE);
    setDrawnCard(null);
    setSelectedIndices([]);
    setSwapMyIndex(null);
    setSwapTarget(null);
  }

  // ── Actions ───────────────────────────────────────────────────────────────

  function drawCard(source) {
    if (!isMyTurn || flow !== FLOW.IDLE) return;
    socket?.emit('draw_card', { source });
  }

  function swapDrawnWithOwn(cardIndex) {
    socket?.emit('swap_drawn_with_own', { cardIndex });
    playSound('cardFlip');
    resetFlow();
  }

  function discardDrawn() {
    socket?.emit('discard_drawn_card');
    setDrawnCard(null);
    setFlow(FLOW.MUST_FLIP);
  }

  function flipOwnCard(cardIndex) {
    socket?.emit('flip_own_card', { cardIndex });
    playSound('cardFlip');
    resetFlow();
  }

  function playAction(action) {
    if (!drawnCard || drawnCard.type !== 'ACTION') return;
    socket?.emit('play_action', { action: drawnCard.action });
    setDrawnCard(null);
    if (drawnCard.action === 'SPY') setFlow(FLOW.PENDING_SPY);
    else if (drawnCard.action === 'SWAP') setFlow(FLOW.PENDING_SWAP_MY);
    else if (drawnCard.action === 'GO_AGAIN') {
      socket?.emit('resolve_go_again');
      resetFlow();
    }
  }

  function callArschmallows() {
    if (!isMyTurn || flow !== FLOW.IDLE || drawnCard) return;
    socket?.emit('call_arschmallows');
    playSound('arschmallows');
  }

  function startGroupSelect() {
    setFlow(FLOW.GROUP_SELECT);
    setSelectedIndices([]);
  }

  function handleGroupCardToggle(idx) {
    setSelectedIndices(prev => prev.includes(idx) ? prev.filter(i => i !== idx) : [...prev, idx]);
  }

  function submitGroupDiscard() {
    if (selectedIndices.length < 2) { onToast?.('Select at least 2 cards', 'error'); return; }
    socket?.emit('group_discard', { cardIndices: selectedIndices });
    socket?.once('group_discard_failed', ({ message }) => onToast?.(message, 'error'));
    socket?.once('group_discard_ok', () => { onToast?.('Group discarded!', 'success'); resetFlow(); });
    resetFlow();
  }

  function handleMyCardClick(idx) {
    if (!isMyTurn) return;
    const card = myPlayer?.cards?.[idx];
    if (!card) return;

    if (flow === FLOW.DREW_CARD) {
      if (!card.faceUp) swapDrawnWithOwn(idx);
    } else if (flow === FLOW.MUST_FLIP) {
      if (!card.faceUp) flipOwnCard(idx);
    } else if (flow === FLOW.GROUP_SELECT) {
      if (!card.faceUp) handleGroupCardToggle(idx);
    } else if (flow === FLOW.PENDING_SWAP_MY) {
      if (!card.faceUp) { setSwapMyIndex(idx); setFlow(FLOW.PENDING_SWAP_THEIR); }
    }
  }

  function handleOpponentCardClick(idx, player) {
    if (!isMyTurn) return;
    if (flow === FLOW.PENDING_SPY) {
      socket?.emit('resolve_spy', { targetPlayerId: player.id, cardIndex: idx });
      resetFlow();
    } else if (flow === FLOW.PENDING_SWAP_THEIR) {
      const theirCard = player?.cards?.[idx];
      if (theirCard && !theirCard.faceUp) {
        socket?.emit('resolve_swap', { myCardIndex: swapMyIndex, targetPlayerId: player.id, theirCardIndex: idx });
        resetFlow();
      }
    }
  }

  function getMySelectableIndices() {
    if (!isMyTurn || !myPlayer) return [];
    const faceDownIndices = myPlayer.cards?.map((c, i) => c.faceUp ? null : i).filter(i => i !== null) || [];
    if (flow === FLOW.DREW_CARD || flow === FLOW.MUST_FLIP || flow === FLOW.GROUP_SELECT || flow === FLOW.PENDING_SWAP_MY) return faceDownIndices;
    return [];
  }

  function getOpponentSelectableIndices(player) {
    if (!isMyTurn) return [];
    if (flow === FLOW.PENDING_SPY) return player.cards?.map((c, i) => !c.faceUp ? i : null).filter(i => i !== null) || [];
    if (flow === FLOW.PENDING_SWAP_THEIR && player.id !== user.id) return player.cards?.map((c, i) => !c.faceUp ? i : null).filter(i => i !== null) || [];
    return [];
  }

  // ── Hint text ─────────────────────────────────────────────────────────────
  function getHint() {
    if (!isMyTurn) return `Waiting for ${currentPlayer?.username || '...'}`;
    if (flow === FLOW.IDLE) return 'Draw a card from the pile, or call Arschmallows!';
    if (flow === FLOW.DREW_CARD) {
      if (drawnCard?.type === 'ACTION') return `Drew ${drawnCard.action}! Use it or swap with one of your facedown cards`;
      return 'Swap with one of your facedown cards, or discard and flip one';
    }
    if (flow === FLOW.MUST_FLIP) return '↓ Tap one of your facedown cards to flip it';
    if (flow === FLOW.GROUP_SELECT) return 'Select 3+ same-value cards or 2+ action cards, then confirm';
    if (flow === FLOW.PENDING_SPY) return '👁 Tap any facedown card to peek at it';
    if (flow === FLOW.PENDING_SWAP_MY) return '🔄 Tap one of YOUR facedown cards to swap';
    if (flow === FLOW.PENDING_SWAP_THEIR) return '🔄 Now tap an OPPONENT\'s facedown card';
    return '';
  }

  // ── Peek phase ────────────────────────────────────────────────────────────
  if (phase === 'PEEK') {
    return <PeekPhase socket={socket} gameState={gameState} myPlayer={myPlayer} />;
  }

  // ── Opponents (all except me) ──────────────────────────────────────────────
  const opponents = gameState?.players?.filter(p => p.id !== user?.id) || [];

  return (
    <div className="game-board">
      {/* Header */}
      <div className="game-header">
        <div className="game-round-info">
          <span className="round-badge">Round {gameState?.round || 1} / 6</span>
        </div>
        {phase === 'PLAYING' && (
          <TurnTimer
            turnStartedAt={gameState?.turnStartedAt}
            timeLimit={gameState?.turnTimeLimit || 45}
            isMyTurn={isMyTurn}
          />
        )}
        <div className="action-log">
          {actionLog[0] && <span className="log-entry">{actionLog[0]}</span>}
        </div>
      </div>

      {/* Opponents */}
      <div className={`opponents-grid opponents-${opponents.length}`}>
        {opponents.map((p, i) => (
          <PlayerArea
            key={p.id}
            player={p}
            isCurrentPlayer={gameState?.players?.[gameState?.currentPlayerIndex]?.id === p.id}
            isMe={false}
            onCardClick={(idx) => handleOpponentCardClick(idx, p)}
            selectableIndices={getOpponentSelectableIndices(p)}
          />
        ))}
      </div>

      {/* Center table */}
      <div className="table-center">
        {/* Draw pile */}
        <div className="pile-area" onClick={() => isMyTurn && flow === FLOW.IDLE && drawCard('draw')}>
          <div className={`pile draw-pile ${isMyTurn && flow === FLOW.IDLE ? 'clickable' : ''}`}>
            <span className="pile-emoji">🃏</span>
            <span className="pile-count">{gameState?.drawPileCount || 0}</span>
          </div>
          <span className="pile-label">Draw</span>
        </div>

        {/* Drawn card (if any) */}
        {drawnCard && (
          <div className="drawn-card-area">
            <GameCard card={drawnCard} size="lg" />
            <div className="drawn-card-actions">
              {drawnCard.type === 'ACTION' && (
                <button className="btn btn-primary btn-sm" onClick={playAction}>
                  Use {drawnCard.action}
                </button>
              )}
              <button className="btn btn-ghost btn-sm" onClick={discardDrawn}>
                Discard & Flip
              </button>
            </div>
          </div>
        )}

        {/* Discard pile */}
        <div className="pile-area" onClick={() => isMyTurn && flow === FLOW.IDLE && drawCard('discard')}>
          <div className={`pile discard-pile ${isMyTurn && flow === FLOW.IDLE && gameState?.topDiscard ? 'clickable' : ''}`}>
            {gameState?.topDiscard
              ? <GameCard card={gameState.topDiscard} size="md" />
              : <span className="pile-emoji">⬜</span>}
          </div>
          <span className="pile-label">Discard</span>
        </div>
      </div>

      {/* Spy result popup */}
      {spiedCard && (
        <div className="spy-popup">
          <div className="spy-popup-inner">
            <p>👁 You peeked!</p>
            <GameCard card={spiedCard.card} size="lg" />
          </div>
        </div>
      )}

      {/* Hint bar */}
      <div className={`hint-bar ${isMyTurn ? 'my-turn' : ''}`}>
        {getHint()}
      </div>

      {/* My player area */}
      <div className="my-area">
        <PlayerArea
          player={myPlayer || { username: user?.username, cards: [], totalScore: 0, avatar: user?.avatar }}
          isCurrentPlayer={isMyTurn}
          isMe
          onCardClick={handleMyCardClick}
          selectableIndices={getMySelectableIndices()}
        />

        {/* Action buttons */}
        <div className="my-actions">
          {isMyTurn && flow === FLOW.IDLE && (
            <>
              <button
                className="btn btn-primary arschmallows-btn"
                onClick={callArschmallows}
                disabled={!isMyTurn || !!drawnCard}
              >
                🍡 Arschmallows!
              </button>
              <button className="btn btn-ghost btn-sm" onClick={startGroupSelect}>
                🃏 Group Discard
              </button>
            </>
          )}
          {flow === FLOW.GROUP_SELECT && (
            <div className="group-discard-bar">
              <span>{selectedIndices.length} selected</span>
              <button className="btn btn-primary btn-sm" onClick={submitGroupDiscard}>
                Discard Group
              </button>
              <button className="btn btn-ghost btn-sm" onClick={resetFlow}>Cancel</button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ── Peek Phase ────────────────────────────────────────────────────────────────
function PeekPhase({ socket, gameState, myPlayer }) {
  const [peekedCards, setPeekedCards] = useState({});
  const [confirmed, setConfirmed] = useState(false);

  function peekCard(idx) {
    if (Object.keys(peekedCards).length >= 2 || peekedCards[idx]) return;
    socket?.emit('peek_card', { cardIndex: idx });
    socket?.once('card_peeked', ({ card, index }) => {
      setPeekedCards(prev => ({ ...prev, [index]: card }));
    });
  }

  function confirm() {
    socket?.emit('confirm_peek');
    setConfirmed(true);
  }

  const waitingCount = gameState?.players?.filter(p => !p.peekConfirmed).length || 0;

  return (
    <div className="peek-phase">
      <div className="peek-title">
        <h2>👀 Peek at 2 of your cards!</h2>
        <p>Tap to reveal. Remember them — they'll flip back!</p>
      </div>
      <div className="peek-cards">
        {myPlayer?.cards?.map((card, i) => (
          <div
            key={i}
            className={`peek-card-wrap ${peekedCards[i] ? 'peeked' : ''} ${Object.keys(peekedCards).length >= 2 && !peekedCards[i] ? 'disabled' : ''}`}
            onClick={() => !confirmed && peekCard(i)}
          >
            <GameCard
              card={peekedCards[i] ? { ...peekedCards[i], faceUp: true } : card}
              size="lg"
              peeked={!!peekedCards[i]}
            />
          </div>
        ))}
      </div>
      {!confirmed ? (
        <button
          className="btn btn-primary btn-lg"
          onClick={confirm}
          disabled={Object.keys(peekedCards).length < 2}
        >
          ✓ I remember my cards!
        </button>
      ) : (
        <div className="waiting-text">⏳ Waiting for {waitingCount} player{waitingCount !== 1 ? 's' : ''}...</div>
      )}
    </div>
  );
}
