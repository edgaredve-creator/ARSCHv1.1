// routes/game.js
const express = require('express');
const db = require('../db/database');
const { authMiddleware } = require('../middleware/auth');
const router = express.Router();

// GET /api/game/leaderboard
router.get('/leaderboard', (req, res) => {
  const rows = db.prepare(`
    SELECT user_id as id, username, avatar, total_wins, total_games,
    CASE WHEN total_games > 0 THEN ROUND(CAST(total_wins AS FLOAT)/total_games*100, 1) ELSE 0 END as win_rate
    FROM leaderboard ORDER BY total_wins DESC, win_rate DESC LIMIT 50
  `).all();
  res.json({ leaderboard: rows });
});

// GET /api/game/history  (requires auth)
router.get('/history', authMiddleware, (req, res) => {
  const rows = db.prepare(`
    SELECT * FROM game_history
    WHERE players LIKE ? ORDER BY completed_at DESC LIMIT 20
  `).all(`%${req.user.id}%`);
  const parsed = rows.map(r => ({
    ...r,
    players: JSON.parse(r.players),
    scores: JSON.parse(r.scores),
  }));
  res.json({ history: parsed });
});

module.exports = router;
