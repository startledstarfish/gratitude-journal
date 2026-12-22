// ===== SUPABASE CONNECTION =====
// The publishable key is safe in a web page; your database rules protect the entries
const db = window.supabase.createClient(
  'https://fhakbebejdakzogleixl.supabase.co',
  'sb_publishable_zc-kO__VvHkqkd0nXS9Hbw_JSpNfsXg'
);

// ===== 1. PAGE ELEMENTS =====
const form = document.querySelector('#entry-form');
const dateInput = document.querySelector('#date');
const textInput = document.querySelector('#text');
const list = document.querySelector('#entries');
const calendar = document.querySelector('#calendar');
const monthTitle = document.querySelector('#month-title');
const selectedTitle = document.querySelector('#selected-title');
const calendarButton = document.querySelector('#calendar-button');
const listButton = document.querySelector('#list-button');
const editButton = document.querySelector('#edit-button');

// ===== 2. DATA AND SETTINGS =====
let entries = [];         // filled from Supabase after you sign in
let loaded = false;       // true once your entries have arrived
let currentUserId;        // who is signed in

const today = () => new Date().toLocaleDateString('en-CA'); // YYYY-MM-DD
dateInput.value = today();

let selectedDate = today();
let shownMonth = new Date();
shownMonth.setDate(1);

const PER_PAGE = 20; // entries per page in list view
let page = 1;

// ===== 3. FUNCTIONS =====
// The database calls the date "entry_date"; the rest of the app calls it "date"
const fromRow = row => ({ id: row.id, date: row.entry_date, text: row.text });

async function loadEntries() {
  const userId = currentUserId;
  const all = [];
  // Supabase returns up to 1000 rows at a time, so ask in chunks
  for (let from = 0; ; from += 1000) {
    const { data, error } = await db
      .from('entries')
      .select('id, entry_date, text')
      .order('entry_date')
      .order('created_at')
      .order('id')
      .range(from, from + 999);
    if (error) {
      alert(`Couldn't load your entries: ${error.message}`);
      return;
    }
    all.push(...data.map(fromRow));
    if (data.length < 1000) break;
  }
  if (userId !== currentUserId) return; // signed out while loading
  entries = all;
  loaded = true;
  showEntries();
}

function createEntryItem(entry, label) {
  const item = document.createElement('li');
  item.textContent = label;

  const deleteButton = document.createElement('button');
  deleteButton.type = 'button';
  deleteButton.textContent = 'x';
  deleteButton.className = 'delete';
  deleteButton.setAttribute('aria-label', 'Delete entry'); // for screen readers
  deleteButton.addEventListener('click', async () => {
    if (!confirm('Delete this entry?')) return;
    const { error } = await db.from('entries').delete().eq('id', entry.id);
    if (error) {
      alert(`Couldn't delete: ${error.message}`);
      return;
    }
    entries = entries.filter(other => other.id !== entry.id);
    showEntries();
  });

  item.appendChild(deleteButton);
  return item;
}

function showCalendar() {
  const year = shownMonth.getFullYear();
  const month = shownMonth.getMonth(); // 0 = January
  monthTitle.textContent = shownMonth.toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
  calendar.innerHTML = '';

  // Weekday headings
  for (const name of ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']) {
    const heading = document.createElement('div');
    heading.className = 'weekday';
    heading.textContent = name;
    calendar.appendChild(heading);
  }

  // Empty spaces before the 1st
  const blanks = new Date(year, month, 1).getDay();
  for (let i = 0; i < blanks; i++) {
    calendar.appendChild(document.createElement('div'));
  }

  // One button per day
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  for (let day = 1; day <= daysInMonth; day++) {
    const date = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = day;
    button.className = 'day';
    if (entries.some(entry => entry.date === date)) button.classList.add('has-entry');
    if (date === selectedDate) button.classList.add('selected');
    button.addEventListener('click', () => {
      selectedDate = date;
      dateInput.value = date;
      showEntries();
    });
    calendar.appendChild(button);
  }
}

// Turns "2026-12-22" into "Tuesday, December 22, 2026"
function formatDate(date) {
  return new Date(date + 'T00:00').toLocaleDateString('en-GB', {
    month: 'long',
    day: 'numeric',
    year: 'numeric'
  });
}

function showAllEntries() {
  const allList = document.querySelector('#all-entries');
  allList.innerHTML = '';
  const newestFirst = [...entries].sort((a, b) => b.date.localeCompare(a.date));

  const totalPages = Math.max(1, Math.ceil(newestFirst.length / PER_PAGE));
  page = Math.min(page, totalPages);

  const start = (page - 1) * PER_PAGE;
    for (const entry of newestFirst.slice(start, start + PER_PAGE)) {
    const item = createEntryItem(entry, ` ${entry.text}`); // text only, with a space in front

    const dateLabel = document.createElement('strong'); // <strong> shows as bold
    dateLabel.textContent = `${formatDate(entry.date)}:`;
    item.prepend(dateLabel); // put the date before the text

    allList.appendChild(item);
  }
  if (entries.length === 0) allList.textContent = 'No entries yet.';

  document.querySelector('#page-info').textContent = `Page ${page} of ${totalPages}`;
  document.querySelector('#newer').disabled = page === 1;
  document.querySelector('#older').disabled = page === totalPages;
}

function showEntries() {
  showCalendar();
  selectedTitle.textContent = formatDate(selectedDate);
  list.innerHTML = '';
  const matches = entries.filter(entry => entry.date === selectedDate);
  for (const entry of matches) {
    list.appendChild(createEntryItem(entry, entry.text));
  }
  if (matches.length === 0) list.textContent = 'No entry for this day yet.';
  showAllEntries();
}

function switchView(view) {
  document.querySelector('#calendar-view').hidden = view !== 'calendar';
  document.querySelector('#list-view').hidden = view !== 'list';
  calendarButton.classList.toggle('active', view === 'calendar');
  listButton.classList.toggle('active', view === 'list');
}


// ===== 4. CLICKS AND KEY PRESSES =====
calendarButton.addEventListener('click', () => switchView('calendar'));
listButton.addEventListener('click', () => switchView('list'));

editButton.addEventListener('click', () => {
  const editing = document.body.classList.toggle('editing');
  editButton.classList.toggle('active', editing);
  editButton.textContent = editing ? 'Done' : 'Edit entries';
});

document.querySelector('#prev').addEventListener('click', () => {
  shownMonth.setMonth(shownMonth.getMonth() - 1);
  showCalendar();
});
document.querySelector('#next').addEventListener('click', () => {
  shownMonth.setMonth(shownMonth.getMonth() + 1);
  showCalendar();
});

document.querySelector('#newer').addEventListener('click', () => {
  page--;
  showAllEntries();
});
document.querySelector('#older').addEventListener('click', () => {
  page++;
  showAllEntries();
});

let saving = false; // stops a double press saving twice

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (saving) return;
  saving = true;

  const { data, error } = await db
    .from('entries')
    .insert({ entry_date: dateInput.value, text: textInput.value })
    .select('id, entry_date, text')
    .single();

  saving = false;
  if (error) {
    alert(`Couldn't save: ${error.message}`); // your writing stays in the box
    return;
  }
  entries.push(fromRow(data));
  selectedDate = data.entry_date;
  shownMonth = new Date(selectedDate + 'T00:00');
  shownMonth.setDate(1);
  textInput.value = '';
  showEntries();
});

// Enter saves, Shift+Enter starts a new line
textInput.addEventListener('keydown', (event) => {
  if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) {
    event.preventDefault();
    form.requestSubmit();
  }
});


// ===== CSV IMPORT =====
// Change these to match the first row of your CSV exactly
const DATE_COLUMN = 'entryDate';
const TEXT_COLUMNS = ['entrycontent'];

// Converts a date from the file to YYYY-MM-DD, or null if it can't be read
function toISODate(value) {
  const text = (value || '').trim();
  const iso = text.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  const us = text.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/); // month/day/year
  const hasTimeZone = /\d:\d\d.*(Z|[+-]\d\d:?\d\d)$/.test(text);

  let year, month, day;
  if (iso && !hasTimeZone) [, year, month, day] = iso.map(Number);
  else if (us) [, month, day, year] = us.map(Number);
  else {
    const parsed = new Date(text);
    return isNaN(parsed) ? null : parsed.toLocaleDateString('en-CA');
  }

  const check = new Date(year, month - 1, day);
  if (check.getMonth() !== month - 1) return null; // impossible date
  return check.toLocaleDateString('en-CA');
}

async function importRows(rows, columns) {
  if (!loaded) {
    alert('Your entries are still loading. Try again in a moment.');
    return;
  }
  const needed = [DATE_COLUMN, ...TEXT_COLUMNS];
  if (!needed.every(name => columns.includes(name))) {
    alert(`Column names don't match. Your file has: ${columns.join(', ')}`);
    return;
  }

  const seen = new Set(entries.map(e => `${e.date}|${e.text}`));
  const newEntries = [];
  let skipped = 0;

  for (const row of rows) {
    const date = toISODate(row[DATE_COLUMN]);
    const text = TEXT_COLUMNS.map(name => (row[name] || '').trim()).filter(Boolean).join('\n');
    const key = `${date}|${text}`;
    if (!date || !text || seen.has(key)) { skipped++; continue; }
    seen.add(key);
    newEntries.push({ date, text });
  }

  if (newEntries.length === 0) {
    alert(`Nothing new to import. Skipped ${skipped} rows.`);
    return;
  }

  const sample = newEntries[0];
  const message = `Import ${newEntries.length} entries? (${skipped} skipped)\n\nFirst one: ${formatDate(sample.date)}\n${sample.text}`;
  if (!confirm(message)) return;

  // Send to Supabase in batches of 500
  for (let i = 0; i < newEntries.length; i += 500) {
    const batch = newEntries.slice(i, i + 500)
      .map(e => ({ entry_date: e.date, text: e.text }));
    const { error } = await db.from('entries').insert(batch);
    if (error) {
      alert(`Import stopped: ${error.message}\nImport the file again to add the rest.`);
      break;
    }
  }
  await loadEntries();
}

document.querySelector('#csv-file').addEventListener('change', (event) => {
  const file = event.target.files[0];
  if (!file) return;
  Papa.parse(file, {
    header: true,
    skipEmptyLines: 'greedy',
    transformHeader: name => name.trim(),
    complete: results => importRows(results.data, results.meta.fields || [])
  });
  event.target.value = ''; // lets you choose the same file again
});

// ===== CSV IMPORT / EXPORT =====
document.querySelector('#import-button').addEventListener('click', () => {
  document.querySelector('#csv-file').click();
});

document.querySelector('#export-button').addEventListener('click', () => {
  const rows = entries.map(e => {
  const [year, month, day] = e.date.split('-');
  return { [DATE_COLUMN]: `${month}/${day}/${year}`, [TEXT_COLUMNS[0]]: e.text };
});
  const file = new Blob([Papa.unparse(rows)], { type: 'text/csv' });

  const link = document.createElement('a');
  link.href = URL.createObjectURL(file);
  link.download = `gratitude-backup-${today()}.csv`;
  link.click();
  URL.revokeObjectURL(link.href);
});


// ===== SIGN IN AND OUT =====
const loginForm = document.querySelector('#login-form');
const loginMessage = document.querySelector('#login-message');

loginForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  loginMessage.textContent = 'Signing in...';
  const { error } = await db.auth.signInWithPassword({
    email: document.querySelector('#email').value,
    password: document.querySelector('#password').value
  });
  loginMessage.textContent = error ? error.message : '';
  if (!error) loginForm.reset();
});

document.querySelector('#sign-out-button').addEventListener('click', async () => {
  const { error } = await db.auth.signOut({ scope: 'local' }); // this device only
  if (error) alert(`Couldn't sign out: ${error.message}`);
});

function handleSession(session) {
  const userId = session ? session.user.id : null;
  document.querySelector('#login').hidden = Boolean(userId);
  document.querySelector('#app').hidden = !userId;
  if (userId === currentUserId) return; // nothing changed

  currentUserId = userId;
  entries = [];
  loaded = false;
  showEntries();
  if (userId) loadEntries();
}

// ===== 5. START (keep this last) =====
// Runs when the page opens and whenever you sign in or out
db.auth.onAuthStateChange((event, session) => {
  setTimeout(() => handleSession(session), 0);

  if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('sw.js');
}
});