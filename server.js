// server.js
const express = require('express');
const http = require('http');
const socketIo = require('socket.io');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const path = require('path');
const db = require('./db');

const SECRET = 'secretkey123';
const app = express();
const server = http.createServer(app);
const io = socketIo(server);

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// ----- SIGNUP -----
app.post('/signup', async (req, res) => {
  const { username, password, role } = req.body;
  if (!username || !password || !role) {
    return res.status(400).json({ message: 'Missing fields' });
  }
  const hashed = await bcrypt.hash(password, 10);
  db.run(
    'INSERT INTO users (username, password, role) VALUES (?, ?, ?)',
    [username, hashed, role],
    function (err) {
      if (err) return res.status(400).json({ message: 'User already exists' });
      res.json({ message: 'Signup successful', id: this.lastID });
    }
  );
});

// ----- LOGIN -----
app.post('/login', (req, res) => {
  const { username, password } = req.body;
  db.get('SELECT * FROM users WHERE username = ?', [username], async (err, user) => {
    if (err || !user) return res.status(400).json({ message: 'User not found' });
    const valid = await bcrypt.compare(password, user.password);
    if (!valid) return res.status(400).json({ message: 'Invalid password' });
    const token = jwt.sign({ id: user.id, role: user.role, username: user.username }, SECRET);
    res.json({ token, role: user.role, username: user.username });
  });
});

// ===== Socket.io student tracking =====
const students = {}; // { socketId: { username, status } }

io.on('connection', socket => {
  console.log('Client connected:', socket.id);

  // student announces they joined
  socket.on('studentJoin', ({ username }) => {
    students[socket.id] = { username, status: 'unlocked' };
    io.emit('studentList', students);
  });

  // student sends lock status
  socket.on('studentLocked', () => {
    if (students[socket.id]) {
      students[socket.id].status = 'locked';
      io.emit('studentList', students);
    }
  });

  // teacher unlocks a specific student
  socket.on('teacherUnlockOne', socketId => {
    io.to(socketId).emit('unlockStudent');
    if (students[socketId]) {
      students[socketId].status = 'unlocked';
      io.emit('studentList', students);
    }
  });

  socket.on('disconnect', () => {
    delete students[socket.id];
    io.emit('studentList', students);
    console.log('Disconnected:', socket.id);
  });
});

server.listen(3000, () =>
  console.log('✅ Server running at http://localhost:3000')
);
