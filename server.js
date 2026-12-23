const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const questions = [].concat(require('./q1.json'), require('./q2.json'), require('./q3.json'), require('./q4.json'));

const app = express();
const server = http.createServer(app);
const io = new Server(server);

app.use(express.static(__dirname + '/public'));
app.get('/host', (req, res) => res.sendFile(__dirname + '/public/host.html'));

let players = {};
let idx = -1;
let open = false;
let locked = new Set();

function board() {
  return Object.values(players)
    .map(p => ({ name: p.name, score: p.score }))
    .sort((a, b) => b.score - a.score);
}

io.on('connection', (s) => {
  s.emit('board', board());

  s.on('join', (name) => {
    players[s.id] = { name: String(name).slice(0, 20), score: 0 };
    io.emit('board', board());
  });

  s.on('host', () => { s.join('host'); s.emit('board', board()); });

  s.on('next', () => {
    idx++;
    if (idx >= questions.length) { idx = -1; io.emit('end'); return; }
    open = true;
    locked = new Set();
    const q = questions[idx];
    io.emit('question', { n: idx + 1, q: q.q, options: q.options });
    io.to('host').emit('answerKey', q.options[q.answer]);
  });

  s.on('answer', (i) => {
    if (!open || !players[s.id] || locked.has(s.id)) return;
    const q = questions[idx];
    if (i === q.answer) {
      open = false;
      players[s.id].score++;
      io.emit('winner', { name: players[s.id].name, answer: q.options[q.answer] });
      io.emit('board', board());
    } else {
      locked.add(s.id);
      s.emit('wrong');
    }
  });

  s.on('disconnect', () => { delete players[s.id]; io.emit('board', board()); });
});

server.listen(process.env.PORT || 3000);
