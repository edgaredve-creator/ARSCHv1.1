import { Avatar } from '../ui/Avatar';
import { GameCard } from './GameCard';
import './PlayerArea.css';

export function PlayerArea({ player, isCurrentPlayer, isMe, onCardClick, selectableIndices = [] }) {
  return (
    <div className={`player-area ${isCurrentPlayer ? 'active' : ''} ${isMe ? 'me' : ''}`}>
      <div className="player-info">
        <div className="player-avatar-wrap">
          <Avatar id={player.avatar} size={isMe ? 40 : 32} />
          {isCurrentPlayer && <div className="active-indicator">⚡</div>}
          {!player.connected && <div className="disconnected-indicator">📵</div>}
        </div>
        <div className="player-name-score">
          <span className="player-name">{player.username}{isMe ? ' (you)' : ''}</span>
          <span className="player-score">{player.totalScore ?? 0} pts</span>
        </div>
      </div>
      <div className="player-cards">
        {player.cards?.map((card, i) => (
          <GameCard
            key={card.id || i}
            card={card}
            size={isMe ? 'md' : 'sm'}
            peeked={card.peeked}
            myCard={isMe}
            selectable={selectableIndices.includes(i)}
            onClick={() => onCardClick && onCardClick(i, player)}
          />
        ))}
      </div>
    </div>
  );
}
