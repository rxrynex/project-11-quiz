'use strict';
const TIME_LIMIT = 15;          // секунд на вопрос
const BASE_POINTS = 100;        // за верный ответ
const BONUS_POINTS = 50;        // максимум за скорость

// В тексте вопроса `так` превращается в <code>
const QUESTIONS = [
  { q: 'Какой тег HTML5 предназначен для блока основной навигации сайта?',
    options: ['<div>', '<nav>', '<menu>', '<section>'], answer: 1,
    why: '<nav> — семантический тег для главных навигационных ссылок. Его понимают скринридеры и поисковики.' },
  { q: 'Какое свойство CSS задаёт отступ между содержимым элемента и его границей?',
    options: ['margin', 'gap', 'padding', 'outline'], answer: 2,
    why: 'padding — внутренний отступ, margin — внешний, а gap работает между ячейками flex- и grid-контейнера.' },
  { q: 'Что выведет `console.log(typeof null)` в JavaScript?',
    options: ['"null"', '"undefined"', '"object"', '"number"'], answer: 2,
    why: 'Это историческая особенность языка: typeof null возвращает "object", хотя null — не объект.' },
  { q: 'Какой метод массива возвращает новый массив с результатами вызова функции для каждого элемента?',
    options: ['forEach()', 'filter()', 'reduce()', 'map()'], answer: 3,
    why: 'map() преобразует каждый элемент. forEach() ничего не возвращает, filter() отбирает элементы, reduce() сворачивает массив в одно значение.' },
  { q: 'Какой HTTP-статус означает, что запрошенная страница не найдена?',
    options: ['200', '301', '404', '500'], answer: 2,
    why: '404 Not Found — ресурс не найден. 200 — успех, 301 — постоянный редирект, 500 — ошибка сервера.' }
];

const $ = id => document.getElementById(id);
const BEST_KEY = 'quiz.best.v1';
const state = { i: 0, points: 0, results: [], locked: false, deadline: 0, timer: null, current: [] };

const shuffle = arr => {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
};

// «Мешок» вопросов для текущего прохождения: варианты ответов перемешаны, верный отслеживается по индексу
function prepare() {
  return QUESTIONS.map(q => {
    const opts = shuffle(q.options.map((text, idx) => ({ text, correct: idx === q.answer })));
    return { ...q, opts, correctIdx: opts.findIndex(o => o.correct) };
  });
}

function fillRich(el, text) {
  el.textContent = '';
  text.split('`').forEach((part, k) => {
    if (k % 2) { const c = document.createElement('code'); c.textContent = part; el.append(c); }
    else if (part) el.append(part);
  });
}

/* ---------- Запуск ---------- */
function start() {
  Object.assign(state, { i: 0, points: 0, results: [], locked: false, current: prepare() });
  $('resultView').hidden = true;
  $('quizView').hidden = false;
  showQuestion();
}

function showSteps() {
  const box = $('steps');
  box.textContent = '';
  state.current.forEach((_, k) => {
    const s = document.createElement('i');
    const r = state.results[k];
    if (r) s.className = r.status === 'ok' ? 'ok' : 'bad';
    else if (k === state.i) s.className = 'now';
    box.appendChild(s);
  });
}

function showQuestion() {
  const q = state.current[state.i];
  state.locked = false;
  $('counter').textContent = `Вопрос ${state.i + 1} из ${state.current.length}`;
  fillRich($('question'), q.q);
  const box = $('options');
  box.textContent = '';
  q.opts.forEach((o, k) => {
    const b = document.createElement('button');
    b.className = 'opt';
    b.type = 'button';
    const key = document.createElement('span');
    key.className = 'key';
    key.textContent = k + 1;
    const label = document.createElement('span');
    label.textContent = o.text;
    b.append(key, label);
    b.onclick = () => choose(k);
    box.appendChild(b);
  });
  $('feedback').textContent = '';
  $('nextBtn').hidden = true;
  showSteps();
  startTimer();
}

/* ---------- Таймер ---------- */
function startTimer() {
  clearInterval(state.timer);
  state.deadline = Date.now() + TIME_LIMIT * 1000;
  const bar = $('bar'), timer = $('timer');
  timer.className = 'timer';
  const tick = () => {
    const left = Math.max(0, state.deadline - Date.now());
    bar.style.transform = `scaleX(${left / (TIME_LIMIT * 1000)})`;
    timer.textContent = Math.ceil(left / 1000);
    timer.classList.toggle('low', left <= 5000 && left > 0);
    if (left === 0) { clearInterval(state.timer); timeUp(); }
  };
  tick();
  state.timer = setInterval(tick, 100);
}
function stopTimer() {
  clearInterval(state.timer);
  const left = Math.max(0, state.deadline - Date.now());
  $('timer').className = 'timer off';
  return left;
}

/* ---------- Ответы ---------- */
function lock(chosen) {
  state.locked = true;
  const q = state.current[state.i];
  document.querySelectorAll('.opt').forEach((b, k) => {
    b.disabled = true;
    const mark = document.createElement('span');
    mark.className = 'mark';
    if (k === q.correctIdx) { b.classList.add('correct'); mark.textContent = '✓'; }
    else if (k === chosen) { b.classList.add('wrong'); mark.textContent = '✗'; }
    else b.classList.add('dim');
    if (mark.textContent) b.appendChild(mark);
  });
}

function finishQuestion(status, points, headline) {
  const q = state.current[state.i];
  state.points += points;
  state.results.push({ status, points, q: q.q, answer: q.opts[q.correctIdx].text });
  const fb = $('feedback');
  fb.textContent = '';
  const b = document.createElement('b');
  b.textContent = headline;
  const why = document.createElement('span');
  why.className = 'why';
  why.textContent = q.why;
  fb.append(b, why);
  showSteps();
  const next = $('nextBtn');
  next.textContent = state.i === state.current.length - 1 ? 'Показать результат' : 'Дальше';
  next.hidden = false;
  next.focus();
}

function choose(k) {
  if (state.locked) return;
  const left = stopTimer();
  const q = state.current[state.i];
  lock(k);
  if (k === q.correctIdx) {
    const pts = BASE_POINTS + Math.round(BONUS_POINTS * left / (TIME_LIMIT * 1000));
    finishQuestion('ok', pts, `Верно! +${pts} баллов`);
  } else {
    finishQuestion('bad', 0, 'Неверно. Правильный ответ подсвечен зелёным.');
  }
}

function timeUp() {
  if (state.locked) return;
  stopTimer();
  $('timer').textContent = 0;
  lock(-1);
  finishQuestion('time', 0, 'Время вышло! Правильный ответ подсвечен зелёным.');
}

function next() {
  if (state.i < state.current.length - 1) { state.i++; showQuestion(); }
  else showResult();
}

/* ---------- Финал ---------- */
function showResult() {
  clearInterval(state.timer);
  $('quizView').hidden = true;
  $('resultView').hidden = false;

  const total = state.current.length;
  const correct = state.results.filter(r => r.status === 'ok').length;
  const verdicts = ['Стоит повторить основы', 'Стоит повторить основы', 'Неплохое начало', 'Хороший результат', 'Отличный результат', 'Безупречно!'];
  $('points').textContent = state.points;
  $('verdict').textContent = verdicts[correct];

  let best = 0;
  try { best = Number(localStorage.getItem(BEST_KEY)) || 0; } catch {}
  const isRecord = state.points > best;
  if (isRecord) { try { localStorage.setItem(BEST_KEY, state.points); } catch {} best = state.points; }
  $('sub').textContent = `Верных ответов: ${correct} из ${total}. ` + (isRecord && state.points > 0 ? 'Новый рекорд!' : `Рекорд: ${best}.`);

  const list = $('review');
  list.textContent = '';
  state.results.forEach((r, k) => {
    const li = document.createElement('li');
    li.className = r.status;
    const ic = document.createElement('span');
    ic.className = 'ic';
    ic.textContent = r.status === 'ok' ? '✓' : r.status === 'bad' ? '✗' : '⏱';
    const body = document.createElement('div');
    fillRich(body, `${k + 1}. ${r.q}`);
    const small = document.createElement('small');
    small.textContent = r.status === 'ok' ? `Верно, +${r.points}` : `${r.status === 'time' ? 'Время вышло' : 'Ошибка'}. Ответ: ${r.answer}`;
    body.appendChild(small);
    li.append(ic, body);
    list.appendChild(li);
  });
  $('restartBtn').focus();
}

/* ---------- События ---------- */
$('nextBtn').onclick = next;
$('restartBtn').onclick = start;
document.addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey || $('quizView').hidden) return;
  if (!state.locked && /^[1-4]$/.test(e.key)) choose(Number(e.key) - 1);
  else if (state.locked && e.key === 'Enter' && document.activeElement !== $('nextBtn')) next();
});
// если вкладку свернули надолго — таймер продолжает идти по реальному времени (честный режим)

start();
