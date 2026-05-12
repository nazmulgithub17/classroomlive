// ============================================
//   ClassRoom Live — script.js
//   localStorage + storage event দিয়ে
//   2 tab real-time sync হবে
// ============================================

const STORAGE_KEY = 'classroom_live_room';

// ---- Local state (এই tab-এর নিজস্ব) ----
const local = {
  role: null,
  roomCode: '',
  qFilter: 'all',
  isConfused: false,
  pollVoted: false,
  myVotedIds: new Set(),
};

// ---- Shared state helpers ----
function getRoom() {
  try { return JSON.parse(localStorage.getItem(STORAGE_KEY)) || null; }
  catch { return null; }
}

function saveRoom(room) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(room));
}

function defaultRoom(code, topic, teacherName) {
  return {
    code, topic, teacherName,
    studentCount: 0,
    confusedCount: 0,
    questions: [],
    slides: [''],
    currentSlide: 0,
    nextQId: 1,
    poll: null,
    active: true,
  };
}

// ---- Helpers ----
function $(id) { return document.getElementById(id); }

function generateCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  return Array.from({ length: 6 }, () => chars[Math.floor(Math.random() * chars.length)]).join('');
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;')
    .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function showPage(id) {
  document.querySelectorAll('.page').forEach(p => {
    p.classList.remove('active');
    p.style.display = 'none';
  });
  const pg = $(id);
  pg.style.display = 'flex';
  pg.classList.add('active');
}

// ============================================
//   LANDING
// ============================================
function selectRole(role) {
  local.role = role;
  $('teacher-setup').classList.add('hidden');
  $('student-join').classList.add('hidden');
  document.querySelectorAll('.role-card').forEach(c => c.style.opacity = '0.5');
  document.querySelector('.' + role + '-card').style.opacity = '1';
  if (role === 'teacher') $('teacher-setup').classList.remove('hidden');
  else $('student-join').classList.remove('hidden');
}

// ============================================
//   TEACHER: Create Room
// ============================================
function createRoom() {
  const name  = $('teacher-name').value.trim();
  const topic = $('room-topic').value.trim();
  if (!name)  { alert('আপনার নাম দিন!'); return; }
  if (!topic) { alert('Topic দিন!'); return; }

  const code = generateCode();
  const room = defaultRoom(code, topic, name);
  saveRoom(room);
  local.roomCode = code;
  loadTeacherPage(room);
}

function loadTeacherPage(room) {
  $('t-room-code').textContent     = room.code;
  $('t-topic').textContent         = room.topic;
  $('t-student-count').textContent = room.studentCount;
  $('slide-indicator').textContent = `${room.currentSlide + 1} / ${room.slides.length}`;
  $('slide-content').innerHTML     = room.slides[room.currentSlide] || '';
  renderTeacherQuestions(room);
  updateConfusionMeter(room);
  if (room.poll) { renderPollResults(room); $('poll-results').classList.remove('hidden'); }
  showPage('page-teacher');
}

// ============================================
//   STUDENT: Join Room
// ============================================
function joinRoom() {
  const code = $('room-code-input').value.trim().toUpperCase();
  if (!code) { alert('Room code দিন!'); return; }

  const room = getRoom();

  if (!room || room.code !== code) {
    alert(`❌ "${code}" নামে কোনো active room নেই!\n\nপ্রথমে Teacher tab-এ session শুরু করুন, তারপর সেই room code এখানে দিন।`);
    return;
  }
  if (!room.active) { alert('এই session শেষ হয়ে গেছে!'); return; }

  local.roomCode = code;
  room.studentCount++;
  saveRoom(room);
  loadStudentPage(room);
}

function demoJoin() {
  const room = getRoom();
  if (room && room.active) {
    $('room-code-input').value = room.code;
    joinRoom();
  } else {
    alert('আগে Teacher tab-এ একটা session শুরু করুন!\n\nTab 1 → Teacher → Session শুরু করুন\nTab 2 → Student → Room code দিন');
  }
}

function loadStudentPage(room) {
  $('s-room-code').textContent = room.code;
  $('s-topic').textContent     = room.topic;
  updateStudentSlide(room);
  renderStudentQuestions(room);
  if (room.poll) showStudentPoll(room.poll);
  showPage('page-student');
}

// ============================================
//   STORAGE EVENT — অন্য tab থেকে change
// ============================================
window.addEventListener('storage', (e) => {
  if (e.key !== STORAGE_KEY) return;
  const room = getRoom();
  if (!room) return;

  if (local.role === 'teacher' && room.code === local.roomCode) {
    $('t-student-count').textContent = room.studentCount;
    renderTeacherQuestions(room);
    updateConfusionMeter(room);
    if (room.poll) { renderPollResults(room); $('poll-results').classList.remove('hidden'); }
  }

  if (local.role === 'student' && room.code === local.roomCode) {
    updateStudentSlide(room);
    renderStudentQuestions(room);
    if (room.poll && !local.pollVoted) showStudentPoll(room.poll);
    if (!room.active) {
      alert('Teacher session শেষ করেছেন!');
      showPage('page-landing');
    }
  }
});

// ============================================
//   SLIDES (Teacher only)
// ============================================
function saveCurrentSlide() {
  const room = getRoom();
  if (!room) return;
  room.slides[room.currentSlide] = $('slide-content').innerHTML;
  saveRoom(room);
  $('slide-indicator').textContent = `${room.currentSlide + 1} / ${room.slides.length}`;
}

function loadSlide(index) {
  const room = getRoom();
  if (!room) return;
  room.slides[room.currentSlide] = $('slide-content').innerHTML;
  room.currentSlide = index;
  saveRoom(room);
  $('slide-content').innerHTML = room.slides[index] || '';
  $('slide-indicator').textContent = `${room.currentSlide + 1} / ${room.slides.length}`;
}

function nextSlide() {
  const room = getRoom();
  if (room && room.currentSlide < room.slides.length - 1) loadSlide(room.currentSlide + 1);
}

function prevSlide() {
  const room = getRoom();
  if (room && room.currentSlide > 0) loadSlide(room.currentSlide - 1);
}

function addSlide() {
  const room = getRoom();
  if (!room) return;
  room.slides[room.currentSlide] = $('slide-content').innerHTML;
  room.slides.push('');
  room.currentSlide = room.slides.length - 1;
  saveRoom(room);
  $('slide-content').innerHTML = '';
  $('slide-indicator').textContent = `${room.currentSlide + 1} / ${room.slides.length}`;
  $('slide-content').focus();
}

function clearSlide() {
  const room = getRoom();
  if (!room) return;
  $('slide-content').innerHTML = '';
  room.slides[room.currentSlide] = '';
  saveRoom(room);
}

function formatSlide(type) {
  $('slide-content').focus();
  switch (type) {
    case 'h1':     document.execCommand('formatBlock', false, 'h1'); break;
    case 'h2':     document.execCommand('formatBlock', false, 'h2'); break;
    case 'bold':   document.execCommand('bold'); break;
    case 'bullet': document.execCommand('insertUnorderedList'); break;
  }
  saveCurrentSlide();
}

function updateStudentSlide(room) {
  const content = room.slides[room.currentSlide] || '';
  const el = $('student-slide-content');
  if (!el) return;
  $('s-slide-indicator').textContent = `Slide ${room.currentSlide + 1}`;
  if (content && content.trim() && content !== '<br>') {
    el.innerHTML = content;
    el.classList.add('has-content');
  } else {
    el.innerHTML = 'Teacher এখনো কিছু লেখেননি...';
    el.classList.remove('has-content');
  }
}

// ============================================
//   QUESTIONS
// ============================================
function submitQuestion() {
  const ta   = $('student-question');
  const text = ta.value.trim();
  if (!text) return;

  const room = getRoom();
  if (!room) return;

  const q = { id: room.nextQId++, text, votes: 0, answered: false };
  room.questions.unshift(q);
  saveRoom(room);

  ta.value = '';
  $('char-count').textContent = '0/300';

  const btn = document.querySelector('.ask-footer .btn-primary');
  if (btn) {
    btn.textContent = '✓ Sent!';
    btn.style.background = 'var(--accent3)';
    setTimeout(() => { btn.textContent = 'Send ✈️'; btn.style.background = ''; }, 1500);
  }
  renderStudentQuestions(room);
}

function upvoteQuestion(id) {
  if (local.myVotedIds.has(id)) return;
  const room = getRoom();
  if (!room) return;
  const q = room.questions.find(q => q.id === id);
  if (!q || q.answered) return;
  q.votes++;
  local.myVotedIds.add(id);
  sortQuestions(room);
  saveRoom(room);
  renderStudentQuestions(room);
}

function markAnswered(id) {
  const room = getRoom();
  if (!room) return;
  const q = room.questions.find(q => q.id === id);
  if (!q) return;
  q.answered = !q.answered;
  saveRoom(room);
  renderTeacherQuestions(room);
}

function sortQuestions(room) {
  room.questions.sort((a, b) => {
    if (a.answered !== b.answered) return a.answered ? 1 : -1;
    return b.votes - a.votes;
  });
}

function filterQ(filter, btn) {
  local.qFilter = filter;
  document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  renderTeacherQuestions(getRoom());
}

function getFilteredQ(room) {
  if (local.qFilter === 'answered')   return room.questions.filter(q => q.answered);
  if (local.qFilter === 'unanswered') return room.questions.filter(q => !q.answered);
  return room.questions;
}

function renderTeacherQuestions(room) {
  const list = $('teacher-q-list');
  if (!list || !room) return;
  const qs = getFilteredQ(room);

  if (qs.length === 0) {
    list.innerHTML = `<div class="empty-state"><span>🔇</span><p>এখনো কোনো প্রশ্ন নেই।<br>Student-রা anonymously পাঠালে এখানে দেখাবে।</p></div>`;
    return;
  }

  list.innerHTML = qs.map((q, i) => `
    <div class="q-card ${q.answered ? 'answered' : ''} ${i === 0 && q.votes > 0 ? 'top-voted' : ''}">
      <div class="q-text">${escapeHtml(q.text)}</div>
      <div class="q-meta">
        <div class="q-votes">🔥 <span>${q.votes} vote${q.votes !== 1 ? 's' : ''}</span></div>
        <button class="mark-btn" onclick="markAnswered(${q.id})">
          ${q.answered ? '↩️ Reopen' : '✅ Done'}
        </button>
      </div>
    </div>
  `).join('');
}

function renderStudentQuestions(room) {
  const list = $('student-q-list');
  if (!list || !room) return;
  const qs = room.questions;

  if (qs.length === 0) {
    list.innerHTML = `<div class="empty-state"><span>🤫</span><p>প্রথম প্রশ্ন করো!<br>তোমার নাম কেউ জানবে না।</p></div>`;
    return;
  }

  list.innerHTML = qs.map((q, i) => `
    <div class="q-card ${q.answered ? 'answered' : ''} ${i === 0 && q.votes > 0 ? 'top-voted' : ''}">
      <div class="q-text">${escapeHtml(q.text)}
        ${q.answered ? '<span style="color:var(--accent);font-size:0.75rem"> ✓ Answered</span>' : ''}
      </div>
      <div class="q-meta">
        <div class="q-votes">🔥 ${q.votes}</div>
        <button class="vote-btn ${local.myVotedIds.has(q.id) ? 'voted' : ''}"
                onclick="upvoteQuestion(${q.id})"
                ${q.answered ? 'disabled' : ''}>
          ${local.myVotedIds.has(q.id) ? '✓ Voted' : '👍 Same Q'}
        </button>
      </div>
    </div>
  `).join('');
}

// ============================================
//   CONFUSION METER
// ============================================
function toggleConfused() {
  const room = getRoom();
  if (!room) return;
  local.isConfused = !local.isConfused;
  const btn = $('confused-btn');

  if (local.isConfused) {
    btn.classList.add('active');
    room.confusedCount = (room.confusedCount || 0) + 1;
  } else {
    btn.classList.remove('active');
    room.confusedCount = Math.max((room.confusedCount || 1) - 1, 0);
  }
  saveRoom(room);
}

function updateConfusionMeter(room) {
  if (!room) return;
  const total = Math.max(room.studentCount, 1);
  const pct   = Math.round(((room.confusedCount || 0) / total) * 100);
  const fill  = $('confusion-fill');
  const pctEl = $('confusion-pct');
  if (fill)  fill.style.width  = pct + '%';
  if (pctEl) pctEl.textContent = pct + '%';
}

// ============================================
//   POLL
// ============================================
function launchPoll() {
  const question = $('poll-question').value.trim();
  const opts = [$('opt-a'), $('opt-b'), $('opt-c'), $('opt-d')]
    .map(el => el.value.trim()).filter(Boolean);

  if (!question || opts.length < 2) {
    alert('Question এবং কমপক্ষে ২টা option দিন!');
    return;
  }

  const room = getRoom();
  if (!room) return;
  room.poll = { question, options: opts, votes: Array(opts.length).fill(0) };
  saveRoom(room);
  renderPollResults(room);
  $('poll-results').classList.remove('hidden');
}

function showStudentPoll(poll) {
  const pollEl = $('student-poll');
  if (!pollEl || !poll) return;
  pollEl.classList.remove('hidden');
  $('poll-q-text').textContent = poll.question;
  $('poll-voted-msg').classList.add('hidden');

  $('poll-choices').innerHTML = poll.options.map((opt, i) => `
    <button class="poll-choice-btn" onclick="votePoll(${i})" ${local.pollVoted ? 'disabled' : ''}>
      ${String.fromCharCode(65 + i)}. ${escapeHtml(opt)}
    </button>
  `).join('');

  if (local.pollVoted) $('poll-voted-msg').classList.remove('hidden');
}

function votePoll(index) {
  if (local.pollVoted) return;
  const room = getRoom();
  if (!room || !room.poll) return;
  room.poll.votes[index]++;
  local.pollVoted = true;
  saveRoom(room);
  document.querySelectorAll('.poll-choice-btn').forEach(b => b.disabled = true);
  $('poll-voted-msg').classList.remove('hidden');
}

function renderPollResults(room) {
  const el = $('poll-results');
  if (!el || !room || !room.poll) return;
  const total = room.poll.votes.reduce((a, b) => a + b, 0) || 1;
  el.innerHTML = room.poll.options.map((opt, i) => {
    const pct = Math.round((room.poll.votes[i] / total) * 100);
    return `
      <div class="poll-bar-row">
        <div class="poll-bar-label">
          <span>${String.fromCharCode(65 + i)}. ${escapeHtml(opt)}</span>
          <span>${room.poll.votes[i]} votes (${pct}%)</span>
        </div>
        <div class="poll-bar-track">
          <div class="poll-bar-fill" style="width:${pct}%"></div>
        </div>
      </div>`;
  }).join('');
}

// ============================================
//   END SESSION
// ============================================
function endSession() {
  if (!confirm('Session শেষ করবেন? Student-রা disconnect হবে।')) return;
  const room = getRoom();
  if (room) { room.active = false; saveRoom(room); }
  setTimeout(() => localStorage.removeItem(STORAGE_KEY), 500);

  $('slide-content').innerHTML = '';
  ['poll-question','opt-a','opt-b','opt-c','opt-d'].forEach(id => { const el=$(id); if(el) el.value=''; });
  const pr = $('poll-results'); if(pr) pr.classList.add('hidden');
  document.querySelectorAll('.role-card').forEach(c => c.style.opacity = '1');
  $('teacher-setup').classList.add('hidden');
  $('student-join').classList.add('hidden');
  local.role = null;
  showPage('page-landing');
}

// ============================================
//   EVENT LISTENERS
// ============================================
document.addEventListener('DOMContentLoaded', () => {
  // Slide auto-save
  const sc = $('slide-content');
  if (sc) {
    let saveTimer;
    sc.addEventListener('input', () => {
      clearTimeout(saveTimer);
      saveTimer = setTimeout(saveCurrentSlide, 300);
    });
  }

  // Char count
  const ta = $('student-question');
  if (ta) {
    ta.addEventListener('input', () => {
      $('char-count').textContent = `${ta.value.length}/300`;
    });
  }

  // Enter to send
  document.addEventListener('keydown', (e) => {
    if (e.target.id === 'student-question' && e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      submitQuestion();
    }
  });

  // Room code uppercase
  const rc = $('room-code-input');
  if (rc) rc.addEventListener('input', () => { rc.value = rc.value.toUpperCase(); });
});