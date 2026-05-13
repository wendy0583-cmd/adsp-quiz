// ── ADsP 기출문제 앱 v2 ──
let DB = null;
let quiz = null;
let storage = {};

// ── 초기화 ──
async function init() {
  try {
    const res = await fetch('src/questions.json');
    DB = await res.json();
    loadStorage();
    renderHomeStats();
    renderSelectGrids();
  } catch(e) {
    document.getElementById('app').innerHTML = '<div style="padding:40px;text-align:center;color:#ef4444">데이터 로드 실패: ' + e.message + '<br><small>로컬 서버로 실행해주세요</small></div>';
  }
}

function loadStorage() {
  try {
    storage = JSON.parse(localStorage.getItem('adsp_data') || '{}');
    if (!storage.results) storage.results = {};
    if (!storage.wrong) storage.wrong = [];
    if (!storage.history) storage.history = [];
  } catch(e) { storage = { results: {}, wrong: [], history: [] }; }
}

function saveStorage() {
  localStorage.setItem('adsp_data', JSON.stringify(storage));
}

// ── 텍스트 정제 ──
function cleanText(text) {
  if (!text) return '';
  return text
    .replace(/\s+/g, ' ')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

// 해설 포맷팅 (암기 포인트 분리)
function formatExplanation(text) {
  if (!text) return { main: '해설이 없습니다.', point: '' };
  const parts = text.split('\n\n🔑');
  if (parts.length >= 2) {
    return { main: parts[0].trim(), point: '🔑' + parts[1].trim() };
  }
  // 줄바꿈 기반 분리
  const lines = text.split('\n');
  const pointIdx = lines.findIndex(l => l.includes('🔑') || l.includes('암기 포인트'));
  if (pointIdx > 0) {
    return {
      main: lines.slice(0, pointIdx).join('\n').trim(),
      point: lines.slice(pointIdx).join('\n').trim()
    };
  }
  return { main: text.trim(), point: '' };
}

// ── 화면 전환 ──
function showScreen(id) {
  document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
  document.getElementById(id).classList.add('active');
  window.scrollTo(0, 0);
  if (id === 'screen-home') renderHomeStats();
  if (id === 'screen-wrong') renderWrongList();
  if (id === 'screen-stats') renderStats();
}

// ── 홈 통계 ──
function renderHomeStats() {
  if (!DB) return;
  const total = DB.total;
  const solved = Object.keys(storage.results).length;
  const correct = Object.values(storage.results).filter(r => r.correct).length;
  const rate = solved > 0 ? Math.round(correct / solved * 100) : 0;
  const wrongCnt = storage.wrong.length;
  document.getElementById('home-stats').innerHTML = `
    <div class="stat-item"><div class="stat-num">${total}</div><div class="stat-label">전체 문제</div></div>
    <div class="stat-item"><div class="stat-num">${solved}</div><div class="stat-label">풀이 완료</div></div>
    <div class="stat-item"><div class="stat-num">${rate}%</div><div class="stat-label">정답률</div></div>
    <div class="stat-item"><div class="stat-num">${wrongCnt}</div><div class="stat-label">오답</div></div>
  `;
}

// ── 선택 그리드 ──
function renderSelectGrids() {
  if (!DB) return;
  const examGrid = document.getElementById('exam-grid');
  examGrid.innerHTML = DB.exams.map(exam => {
    const qs = DB.questions.filter(q => q.exam === exam);
    const solved = qs.filter(q => storage.results[q.id]).length;
    const correct = qs.filter(q => storage.results[q.id]?.correct).length;
    const pct = qs.length > 0 ? Math.round(solved / qs.length * 100) : 0;
    const rate = solved > 0 ? Math.round(correct / solved * 100) : 0;
    return `<div class="select-card ${pct===100?'completed':''}" onclick="startQuiz('exam','${exam}')">
      <div class="card-title">${exam}</div>
      <div class="card-meta">${qs.length}문제 · 정답률 ${rate}%</div>
      <div class="card-progress">
        <div class="mini-bar"><div class="mini-fill" style="width:${pct}%"></div></div>
        <div class="card-pct">${solved}/${qs.length} 풀이</div>
      </div></div>`;
  }).join('');

  const subjectGrid = document.getElementById('subject-grid');
  subjectGrid.innerHTML = DB.subjects.map(subj => {
    const qs = DB.questions.filter(q => q.subject === subj);
    const solved = qs.filter(q => storage.results[q.id]).length;
    const correct = qs.filter(q => storage.results[q.id]?.correct).length;
    const pct = qs.length > 0 ? Math.round(solved / qs.length * 100) : 0;
    const rate = solved > 0 ? Math.round(correct / solved * 100) : 0;
    const shortName = subj.replace('과목: ', '\n');
    return `<div class="select-card ${pct===100?'completed':''}" onclick="startQuiz('subject','${subj}')">
      <div class="card-title" style="white-space:pre-line;font-size:13px">${shortName}</div>
      <div class="card-meta">${qs.length}문제 · 정답률 ${rate}%</div>
      <div class="card-progress">
        <div class="mini-bar"><div class="mini-fill" style="width:${pct}%"></div></div>
        <div class="card-pct">${solved}/${qs.length} 풀이</div>
      </div></div>`;
  }).join('');
}

function switchTab(tab) {
  document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
  document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));
  document.getElementById('tab-btn-' + tab).classList.add('active');
  document.getElementById('tab-' + tab).classList.add('active');
}

// ── 퀴즈 시작 ──
function startQuiz(type, value) {
  let questions;
  if (type === 'exam') questions = DB.questions.filter(q => q.exam === value);
  else if (type === 'subject') questions = DB.questions.filter(q => q.subject === value);
  else questions = [...DB.questions];
  questions = shuffle(questions);
  quiz = { type, value, questions, current: 0, score: 0, total: questions.length, wrongIds: [], answered: false };
  showScreen('screen-quiz');
  renderQuestion();
}

function startRandom() { startQuiz('random', '전체 랜덤'); }

function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// ── 문제 렌더링 ──
function renderQuestion() {
  if (!quiz) return;
  const q = quiz.questions[quiz.current];
  const idx = quiz.current;
  const total = quiz.total;

  document.getElementById('quiz-title').textContent = quiz.value || '랜덤';
  document.getElementById('quiz-progress').textContent = `${idx + 1} / ${total}`;
  document.getElementById('quiz-score').textContent = `${quiz.score}점`;
  document.getElementById('progress-fill').style.width = `${(idx / total) * 100}%`;
  document.getElementById('q-subject').textContent = q.subject;
  document.getElementById('q-type').textContent = q.type === 'short' ? '단답형' : '객관식';
  document.getElementById('question-text').textContent = `Q${q.number}. ${cleanText(q.question)}`;

  const choicesEl = document.getElementById('choices');
  const shortEl = document.getElementById('short-answer-area');
  const resultEl = document.getElementById('result-area');
  resultEl.style.display = 'none';
  quiz.answered = false;
  quiz._pendingSelfScore = false;

  if (q.type === 'short' || q.choices.length === 0) {
    choicesEl.innerHTML = '';
    shortEl.style.display = 'flex';
    document.getElementById('short-answer-input').value = '';
    document.getElementById('short-answer-input').disabled = false;
  } else {
    shortEl.style.display = 'none';
    // 보기 번호 순 정렬
    const order = ['①','②','③','④'];
    const sorted = [...q.choices].sort((a, b) => {
      const ai = order.indexOf((a.match(/^[①②③④]/)||[''])[0]);
      const bi = order.indexOf((b.match(/^[①②③④]/)||[''])[0]);
      return (ai < 0 ? 99 : ai) - (bi < 0 ? 99 : bi);
    });
    choicesEl.innerHTML = sorted.map(c => {
      const num = (c.match(/^[①②③④]/)||['?'])[0];
      const text = cleanText(c.replace(/^[①②③④]\s*/, ''));
      return `<button class="choice-btn" onclick="selectChoice(this,'${num}')" data-choice="${num}">
        <span class="choice-num">${num}</span>
        <span class="choice-text">${text}</span>
      </button>`;
    }).join('');
  }
}

// ── 객관식 선택 ──
function selectChoice(btn, choice) {
  if (quiz.answered) return;
  quiz.answered = true;
  const q = quiz.questions[quiz.current];
  const correct = q.answer;
  const isCorrect = choice === correct;
  document.querySelectorAll('.choice-btn').forEach(b => {
    b.disabled = true;
    if (b.dataset.choice === correct) b.classList.add('correct');
    if (b === btn && !isCorrect) b.classList.add('wrong');
  });
  showResult(q, isCorrect, choice);
}

// ── 단답형 제출 ──
function submitShortAnswer() {
  if (quiz.answered) return;
  const input = document.getElementById('short-answer-input');
  const userAns = input.value.trim();
  if (!userAns) return;
  quiz.answered = true;
  input.disabled = true;
  showResult(quiz.questions[quiz.current], null, userAns);
}

// ── 결과 표시 ──
function showResult(q, isCorrect, userAnswer) {
  const resultEl = document.getElementById('result-area');
  const badge = document.getElementById('result-badge');
  const expMain = document.getElementById('exp-main');
  const expPoint = document.getElementById('exp-point');
  const expPointBox = document.getElementById('exp-point-box');

  // 해설 파싱
  const { main, point } = formatExplanation(q.explanation);
  expMain.textContent = main;
  if (point) {
    expPoint.textContent = point;
    expPointBox.style.display = 'block';
  } else {
    expPointBox.style.display = 'none';
  }

  if (isCorrect === null) {
    // 단답형
    badge.className = 'result-badge';
    badge.style.cssText = 'background:#fef3c7;color:#92400e';
    badge.innerHTML = `📝 단답형<br><small style="font-size:13px">정답: <strong>${q.answer || '해설 참고'}</strong></small>
      <br><div style="margin-top:10px;display:flex;gap:8px;justify-content:center">
        <button onclick="selfScore(true)" style="padding:6px 16px;background:#10b981;color:white;border:none;border-radius:8px;cursor:pointer;font-size:13px;font-weight:600">✓ 맞음</button>
        <button onclick="selfScore(false)" style="padding:6px 16px;background:#ef4444;color:white;border:none;border-radius:8px;cursor:pointer;font-size:13px;font-weight:600">✗ 틀림</button>
      </div>`;
    quiz._pendingSelfScore = true;
    document.getElementById('next-btn').style.display = 'none';
  } else {
    badge.style.cssText = '';
    badge.className = 'result-badge ' + (isCorrect ? 'correct-badge' : 'wrong-badge');
    if (isCorrect) {
      badge.innerHTML = `✅ 정답! <span style="font-size:16px;font-weight:400">(${q.answer})</span>`;
    } else {
      badge.innerHTML = `❌ 오답<br><span style="font-size:14px;font-weight:400">내 답: ${userAnswer} &nbsp;|&nbsp; 정답: <strong>${q.answer}</strong></span>`;
    }
    recordResult(q, isCorrect, userAnswer);
    document.getElementById('next-btn').style.display = 'block';
  }

  const nextBtn = document.getElementById('next-btn');
  nextBtn.textContent = quiz.current + 1 >= quiz.total ? '결과 보기 🎉' : '다음 문제 →';
  resultEl.style.display = 'block';
}

function selfScore(correct) {
  const q = quiz.questions[quiz.current];
  recordResult(q, correct, '단답형');
  quiz._pendingSelfScore = false;
  const badge = document.getElementById('result-badge');
  badge.style.cssText = '';
  badge.className = 'result-badge ' + (correct ? 'correct-badge' : 'wrong-badge');
  badge.innerHTML = correct ? '✅ 정답 처리' : '❌ 오답 처리';
  const nextBtn = document.getElementById('next-btn');
  nextBtn.style.display = 'block';
  nextBtn.textContent = quiz.current + 1 >= quiz.total ? '결과 보기 🎉' : '다음 문제 →';
}

function recordResult(q, isCorrect, userAnswer) {
  if (isCorrect) quiz.score++;
  else quiz.wrongIds.push(q.id);
  storage.results[q.id] = { correct: isCorrect, userAnswer, count: (storage.results[q.id]?.count || 0) + 1 };
  if (!isCorrect) { if (!storage.wrong.includes(q.id)) storage.wrong.push(q.id); }
  else { storage.wrong = storage.wrong.filter(id => id !== q.id); }
  saveStorage();
  document.getElementById('quiz-score').textContent = `${quiz.score}점`;
}

// ── 다음 문제 ──
function nextQuestion() {
  quiz.current++;
  if (quiz.current >= quiz.total) finishQuiz();
  else { renderQuestion(); window.scrollTo(0, 0); }
}

// ── 퀴즈 종료 ──
function finishQuiz() {
  const total = quiz.total;
  const score = quiz.score;
  const rate = Math.round(score / total * 100);
  storage.history.push({ label: quiz.value, score, total, rate, date: new Date().toLocaleDateString('ko-KR') });
  if (storage.history.length > 50) storage.history = storage.history.slice(-50);
  saveStorage();
  const grade = rate >= 60 ? '합격권 🎉' : '불합격권 😅';
  const gradeColor = rate >= 60 ? '#10b981' : '#ef4444';
  document.getElementById('result-summary').innerHTML = `
    <div class="summary-card">
      <div class="summary-big" style="color:${gradeColor}">${rate}%</div>
      <div class="summary-label">${grade} (${score}/${total}문제 정답)</div>
    </div>
    <div class="summary-row">
      <div class="summary-card"><div class="summary-big" style="font-size:32px;color:#10b981">${score}</div><div class="summary-label">정답</div></div>
      <div class="summary-card"><div class="summary-big" style="font-size:32px;color:#ef4444">${total - score}</div><div class="summary-label">오답</div></div>
    </div>`;
  showScreen('screen-result');
  renderSelectGrids();
}

function exitQuiz() {
  if (confirm('퀴즈를 종료하시겠습니까?')) { quiz = null; showScreen('screen-home'); }
}

// ── 오답 복습 ──
function reviewWrong() {
  if (storage.wrong.length === 0) { alert('오답이 없습니다!'); return; }
  const wrongQs = DB.questions.filter(q => storage.wrong.includes(q.id));
  quiz = { type: 'wrong', value: '오답 복습', questions: shuffle(wrongQs), current: 0, score: 0, total: wrongQs.length, wrongIds: [], answered: false };
  showScreen('screen-quiz');
  renderQuestion();
}

// ── 오답 노트 ──
function renderWrongList() {
  const list = document.getElementById('wrong-list');
  if (!DB || storage.wrong.length === 0) {
    list.innerHTML = '<div class="empty-msg">🎉 오답이 없습니다!</div>';
    return;
  }
  const wrongQs = DB.questions.filter(q => storage.wrong.includes(q.id));
  list.innerHTML = wrongQs.map(q => {
    const { main, point } = formatExplanation(q.explanation);
    return `<div class="wrong-card">
      <div class="wrong-card-header">
        <span style="font-size:11px;padding:2px 8px;background:#ede9fe;color:#4f46e5;border-radius:20px">${q.subject}</span>
        <span class="wrong-exam">${q.exam} · Q${q.number}</span>
      </div>
      <div class="wrong-q">${cleanText(q.question).slice(0, 120)}${q.question.length > 120 ? '...' : ''}</div>
      <div class="wrong-answer">정답: <span class="correct-ans">${q.answer || '해설 참고'}</span></div>
      ${main ? `<div class="wrong-exp">${main.slice(0, 200)}${main.length > 200 ? '...' : ''}</div>` : ''}
      ${point ? `<div class="wrong-point">${point}</div>` : ''}
    </div>`;
  }).join('');
}

function clearWrong() {
  if (confirm('오답 노트를 초기화하시겠습니까?')) { storage.wrong = []; saveStorage(); renderWrongList(); }
}

// ── 통계 ──
function renderStats() {
  if (!DB) return;
  const total = DB.total;
  const solved = Object.keys(storage.results).length;
  const correct = Object.values(storage.results).filter(r => r.correct).length;
  const rate = solved > 0 ? Math.round(correct / solved * 100) : 0;
  const subjectStats = DB.subjects.map(subj => {
    const qs = DB.questions.filter(q => q.subject === subj);
    const s = qs.filter(q => storage.results[q.id]).length;
    const c = qs.filter(q => storage.results[q.id]?.correct).length;
    return { subj, total: qs.length, solved: s, correct: c, rate: s > 0 ? Math.round(c/s*100) : 0 };
  });
  const examStats = DB.exams.map(exam => {
    const qs = DB.questions.filter(q => q.exam === exam);
    const s = qs.filter(q => storage.results[q.id]).length;
    const c = qs.filter(q => storage.results[q.id]?.correct).length;
    return { exam, total: qs.length, solved: s, correct: c, rate: s > 0 ? Math.round(c/s*100) : 0 };
  });
  const colors = ['green', 'blue', 'orange'];
  document.getElementById('stats-content').innerHTML = `
    <div class="stats-section">
      <h3>전체 현황</h3>
      <div class="stat-row"><span class="stat-row-label">전체 문제</span><span class="stat-row-val">${total}문제</span></div>
      <div class="stat-row"><span class="stat-row-label">풀이 완료</span><span class="stat-row-val">${solved}문제</span></div>
      <div class="stat-row"><span class="stat-row-label">정답</span><span class="stat-row-val">${correct}문제</span></div>
      <div class="stat-row"><span class="stat-row-label">정답률</span><span class="stat-row-val">${rate}%</span></div>
      <div class="stat-row"><span class="stat-row-label">오답 노트</span><span class="stat-row-val">${storage.wrong.length}문제</span></div>
    </div>
    <div class="stats-section">
      <h3>과목별 정답률</h3>
      ${subjectStats.map((s,i) => `<div class="bar-row">
        <div class="bar-label"><span>${s.subj.replace('과목: ','')}</span><span>${s.rate}% (${s.correct}/${s.solved})</span></div>
        <div class="bar-track"><div class="bar-fill ${colors[i]}" style="width:${s.rate}%"></div></div>
      </div>`).join('')}
    </div>
    <div class="stats-section">
      <h3>회차별 진도</h3>
      ${examStats.map(s => `<div class="stat-row">
        <span class="stat-row-label">${s.exam}</span>
        <span class="stat-row-val">${s.solved}/${s.total} · ${s.rate}%</span>
      </div>`).join('')}
    </div>
    ${storage.history.length > 0 ? `<div class="stats-section"><h3>최근 풀이 기록</h3>
      ${storage.history.slice(-10).reverse().map(h => `<div class="stat-row">
        <span class="stat-row-label">${h.label} <small style="color:#94a3b8">${h.date}</small></span>
        <span class="stat-row-val" style="color:${h.rate>=60?'#10b981':'#ef4444'}">${h.rate}%</span>
      </div>`).join('')}
    </div>` : ''}
    <div style="padding:8px 0">
      <button onclick="resetAll()" style="width:100%;padding:12px;background:none;border:1px solid #ef4444;color:#ef4444;border-radius:12px;cursor:pointer;font-size:14px">전체 학습 데이터 초기화</button>
    </div>`;
}

function resetAll() {
  if (confirm('모든 학습 데이터를 초기화하시겠습니까?\n이 작업은 되돌릴 수 없습니다.')) {
    localStorage.removeItem('adsp_data');
    loadStorage();
    renderHomeStats();
    renderSelectGrids();
    showScreen('screen-home');
  }
}

init();
