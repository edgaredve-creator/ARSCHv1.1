import './Card.css';

const ROAST_COLORS = {
  0: { bg: '#6bea7a', text: '#1a5c23', label: '❄️ Frozen' },
  1: { bg: '#a8f0a8', text: '#1a5c23', label: '🌿 Fresh' },
  2: { bg: '#c8f080', text: '#2a5010', label: '🌱 Cool' },
  3: { bg: '#e8f060', text: '#3a4a08', label: '☀️ Warm' },
  4: { bg: '#f8d840', text: '#5a3a00', label: '🌤 Toasty' },
  5: { bg: '#ffc020', text: '#5a2a00', label: '🔆 Hot' },
  6: { bg: '#ff9040', text: '#4a1500', label: '🌶 Spicy' },
  7: { bg: '#ff6840', text: '#3a0800', label: '🔥 Fired' },
  8: { bg: '#ff4040', text: '#2a0000', label: '💥 Blazing' },
  9: { bg: '#e02020', text: '#fff', label: '🌋 Scorched' },
  10: { bg: '#c00000', text: '#fff', label: '☠️ Cremated' },
  11: { bg: '#900000', text: '#ffaaaa', label: '💀 Ashed' },
  12: { bg: '#600000', text: '#ffaaaa', label: '☠💀 Nuclear' },
};

const ACTION_STYLES = {
  SPY: { bg: '#9b7fe8', emoji: '👁', label: 'SPY', desc: 'Peek at any card' },
  GO_AGAIN: { bg: '#40e0d0', emoji: '⚡', label: 'GO AGAIN', desc: 'Take 2 more turns' },
  SWAP: { bg: '#ff9240', emoji: '🔄', label: 'SWAP', desc: 'Swap any 2 cards' },
};

const FRESH_STYLE = { bg: '#1a8c4a', emoji: '✨', label: 'FRESH', text: '#fff' };

export function GameCard({ card, size = 'md', selected, selectable, onClick, peeked, myCard, className = '' }) {
  const sizeMap = { sm: 'card-sm', md: 'card-md', lg: 'card-lg' };

  if (!card || !card.faceUp && !peeked) {
    return (
      <div
        className={`game-card card-back ${sizeMap[size]} ${selectable ? 'selectable' : ''} ${selected ? 'selected' : ''} ${className}`}
        onClick={onClick}
        style={{ animationDelay: `${Math.random() * 0.1}s` }}
      >
        <div className="card-back-inner">
          <span className="card-marshmallow">🍡</span>
          {peeked && <div className="peeked-indicator">👁</div>}
        </div>
      </div>
    );
  }

  if (card.type === 'ACTION') {
    const style = ACTION_STYLES[card.action] || ACTION_STYLES.SPY;
    return (
      <div
        className={`game-card card-action ${sizeMap[size]} ${selectable ? 'selectable' : ''} ${selected ? 'selected' : ''} ${className}`}
        onClick={onClick}
        style={{ '--card-bg': style.bg }}
      >
        <div className="card-action-emoji">{style.emoji}</div>
        <div className="card-action-label">{style.label}</div>
        <div className="card-action-desc">{style.desc}</div>
      </div>
    );
  }

  if (card.type === 'FRESH') {
    return (
      <div
        className={`game-card card-fresh ${sizeMap[size]} ${selectable ? 'selectable' : ''} ${selected ? 'selected' : ''} ${className}`}
        onClick={onClick}
      >
        <div className="card-fresh-emoji">{FRESH_STYLE.emoji}</div>
        <div className="card-value" style={{ color: '#fff' }}>{card.value}</div>
        <div className="card-fresh-label">FRESH</div>
      </div>
    );
  }

  // ROAST card
  const roast = ROAST_COLORS[card.value] || ROAST_COLORS[12];
  return (
    <div
      className={`game-card card-roast ${sizeMap[size]} ${selectable ? 'selectable' : ''} ${selected ? 'selected' : ''} ${className}`}
      onClick={onClick}
      style={{ '--card-bg': roast.bg, '--card-text': roast.text }}
    >
      <div className="card-value-top">{card.value}</div>
      <div className="card-marshmallow-art">
        {card.value <= 2 ? '😊' : card.value <= 4 ? '😅' : card.value <= 6 ? '😰' : card.value <= 8 ? '🥵' : card.value <= 10 ? '🔥' : '💀'}
      </div>
      <div className="card-roast-label">{roast.label}</div>
      <div className="card-value-bottom">{card.value}</div>
    </div>
  );
}
