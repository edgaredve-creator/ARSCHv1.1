// routes/auth.js
const express = require('express');
const bcrypt = require('bcryptjs');
const { v4: uuidv4 } = require('uuid');
const db = require('../db/database');
const { signToken, authMiddleware } = require('../middleware/auth');

const router = express.Router();

const AVATARS = ['marshmallow1','marshmallow2','marshmallow3','marshmallow4','marshmallow5','marshmallow6'];

// POST /api/auth/register
router.post('/register', (req, res) => {
  const { username, password, avatar } = req.body;

  if (!username || !password) return res.status(400).json({ error: 'Username and password required' });
  if (username.length < 2 || username.length > 20) return res.status(400).json({ error: 'Username must be 2-20 characters' });
  if (password.length < 4) return res.status(400).json({ error: 'Password must be at least 4 characters' });
  if (!/^[a-zA-Z0-9_]+$/.test(username)) return res.status(400).json({ error: 'Username can only contain letters, numbers, underscores' });

  const selectedAvatar = AVATARS.includes(avatar) ? avatar : AVATARS[0];
  const id = uuidv4();
  const passwordHash = bcrypt.hashSync(password, 10);

  try {
    db.prepare('INSERT INTO users (id, username, password_hash, avatar) VALUES (?, ?, ?, ?)').run(id, username, passwordHash, selectedAvatar);
    db.prepare('INSERT OR IGNORE INTO leaderboard (user_id, username, avatar) VALUES (?, ?, ?)').run(id, username, selectedAvatar);
    const user = { id, username, avatar: selectedAvatar };
    res.json({ token: signToken(user), user });
  } catch (e) {
    if (e.message?.includes('UNIQUE')) return res.status(409).json({ error: 'Username already taken' });
    console.error(e);
    res.status(500).json({ error: 'Server error' });
  }
});

// POST /api/auth/login
router.post('/login', (req, res) => {
  const { username, password } = req.body;
  if (!username || !password) return res.status(400).json({ error: 'Missing credentials' });

  const user = db.prepare('SELECT * FROM users WHERE username = ?').get(username);
  if (!user || !bcrypt.compareSync(password, user.password_hash)) {
    return res.status(401).json({ error: 'Invalid username or password' });
  }

  const userData = { id: user.id, username: user.username, avatar: user.avatar };
  res.json({ token: signToken(userData), user: userData });
});

// GET /api/auth/me
router.get('/me', authMiddleware, (req, res) => {
  const user = db.prepare('SELECT id, username, avatar, total_wins, total_games FROM users WHERE id = ?').get(req.user.id);
  if (!user) return res.status(404).json({ error: 'User not found' });
  res.json({ user });
});

// PUT /api/auth/avatar
router.put('/avatar', authMiddleware, (req, res) => {
  const { avatar } = req.body;
  if (!AVATARS.includes(avatar)) return res.status(400).json({ error: 'Invalid avatar' });

  db.prepare('UPDATE users SET avatar = ? WHERE id = ?').run(avatar, req.user.id);
  db.prepare('UPDATE leaderboard SET avatar = ? WHERE user_id = ?').run(avatar, req.user.id);
  res.json({ success: true, avatar });
});

module.exports = router;
