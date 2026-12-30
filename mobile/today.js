'use strict';

const get = id => document.getElementById(id);
const status = get('status');
const content = get('content');
const sleepForm = get('sleep');
let state;
let shownSleep;
let saving = false;

function setBusy(busy) {
  for (const control of document.querySelectorAll('button')) {
    control.disabled = busy;
  }
  content.setAttribute('aria-busy', String(busy));
}

function notice(message, level = 'info') {
  status.textContent = message;
  status.dataset.status = level;
}

async function request(command) {
  const options = { cache: 'no-store', signal: AbortSignal.timeout(18000) };
  if (command) Object.assign(options, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(command)
  });
  const response = await fetch('/api/hoje', options);
  const data = await response.json();
  if (!response.ok || !data.state) throw new Error(data.error || 'O Painel não respondeu.');
  return data.state;
}

async function run(action, message, writing = false) {
  if (saving) { notice('Aguarde a ação atual terminar antes de tentar outra.', 'warn'); return; }
  saving = true;
  setBusy(true);
  notice(message);
  try { await action(); }
  catch (error) {
    const timedOut = error?.name === 'TimeoutError' || error?.name === 'AbortError';
    notice(timedOut
      ? (writing ? 'A resposta demorou. Confira se o registro foi salvo antes de tentar novamente.' : 'A resposta demorou. Toque em “Atualizar” para tentar novamente.')
      : error instanceof TypeError ? 'Sem conexão com o Painel. Confira o Tailscale e tente novamente.' : error.message, 'crit');
  }
  finally { saving = false; setBusy(false); }
}

function updateSummary() {
  const done = state.habits.filter(habit => habit.done).length;
  const total = state.habits.length;
  get('count').textContent = `${done} de ${total} feitos`;
  get('progress').max = total || 1;
  get('progress').value = done;
}

async function save(command, message, show) {
  const date = state.date;
  return run(async () => {
    state = await request({ ...command, date });
    if (state.date !== date) return draw();
    updateSummary();
    show();
    notice(message, 'ok');
  }, 'Salvando no Painel…', true);
}

function pageLabel(book) {
  return book ? book.title + ' · pág. ' + book.page + (book.pages ? ' de ' + book.pages : '') + ' · Lidas hoje neste livro' : 'Total de páginas hoje';
}

function addHabit(list, habit) {
  let shown = habit.value;
  const row = document.createElement('li');
  const name = document.createElement('span');
  name.className = 'habit-name';
  name.textContent = habit.id === 'paginas' ? pageLabel(habit.book) : habit.name;
  const unit = habit.unit && habit.type !== 'check' ? document.createElement('small') : null;
  if (unit) {
    unit.textContent = ' · ' + habit.unit;
    name.append(unit);
  }
  const send = (value, show) => save(
    { kind: 'habit', id: habit.id, value, expected: shown, ...(habit.id === 'paginas' ? { bookId: habit.book?.id || null } : {}) }, 'Hábito salvo.', () => {
      const updated = state.habits.find(item => item.id === habit.id);
      if (!updated) return draw();
      const changedBook = habit.id === 'paginas' && updated.book?.id !== habit.book?.id;
      if (habit.id === 'paginas') {
        // Ao concluir o livro, o próximo envio deve usar o novo vínculo e a nova contagem.
        habit = updated;
        name.textContent = pageLabel(updated.book);
        if (unit) name.append(unit);
      }
      shown = updated.value;
      show(changedBook);
    });

  if (habit.type === 'check') {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'habit-check';
    const mark = document.createElement('span');
    mark.setAttribute('aria-hidden', 'true');
    const paint = () => {
      button.setAttribute('aria-pressed', String(shown));
      mark.textContent = shown ? '✓' : '';
    };
    button.append(mark, name);
    button.addEventListener('click', () => send(!shown, paint));
    paint();
    row.append(button);
  } else {
    const form = document.createElement('form');
    form.className = 'habit-number';
    const field = document.createElement('label');
    const input = document.createElement('input');
    input.type = 'number';
    input.inputMode = 'decimal';
    input.min = '0';
    input.max = '1000000';
    input.step = 'any';
    input.value = shown || '';
    const button = document.createElement('button');
    button.textContent = 'Salvar';
    button.setAttribute('aria-label', 'Salvar ' + habit.name);
    field.append(name, input);
    form.append(field, button);
    form.addEventListener('submit', event => {
      event.preventDefault();
      const sent = input.value;
      send(sent === '' ? 0 : input.valueAsNumber, changedBook => {
        if (changedBook || input.value === sent) input.value = shown || '';
      });
    });
    row.append(form);
  }
  list.append(row);
}

function updateSleep() {
  shownSleep = state.sleep;
  sleepForm.elements.start.value = shownSleep.start;
  sleepForm.elements.end.value = shownSleep.end;
  const minutes = shownSleep.minutes;
  get('duration').textContent = minutes === null
    ? shownSleep.start || shownSleep.end ? 'Registro parcial' : 'Sem registro'
    : `${Math.floor(minutes / 60)} h ${String(minutes % 60).padStart(2, '0')} min`;
}

function draw() {
  document.documentElement.setAttribute('data-palette','menta');
  document.documentElement.setAttribute('data-theme',state.theme || 'auto');
  get('date').textContent = new Intl.DateTimeFormat('pt-BR', {
    weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC'
  }).format(new Date(state.date + 'T12:00:00Z'));
  const list = get('habits');
  list.replaceChildren();
  for (const habit of state.habits) addHabit(list, habit);
  if (!state.habits.length) {
    const empty = document.createElement('li');
    empty.textContent = 'Nenhum hábito programado para hoje.';
    list.append(empty);
  }
  updateSummary();
  updateSleep();
  content.hidden = false;
}

const load = () => run(async () => {
  state = await request();
  draw();
  notice('');
}, 'Atualizando…');

function saveSleep(start, end, message) {
  const draftStart = sleepForm.elements.start.value;
  const draftEnd = sleepForm.elements.end.value;
  return save({ kind: 'sleep', start, end, expectedStart: shownSleep.start, expectedEnd: shownSleep.end }, message, () => {
    const currentStart = sleepForm.elements.start.value;
    const currentEnd = sleepForm.elements.end.value;
    updateSleep();
    if (currentStart !== draftStart) sleepForm.elements.start.value = currentStart;
    if (currentEnd !== draftEnd) sleepForm.elements.end.value = currentEnd;
  });
}
sleepForm.addEventListener('submit', event => {
  event.preventDefault();
  saveSleep(sleepForm.elements.start.value, sleepForm.elements.end.value, 'Sono salvo.');
});
get('clear-sleep').addEventListener('click', () => saveSleep('', '', 'Horários limpos.'));
get('refresh').addEventListener('click', load);
load();
