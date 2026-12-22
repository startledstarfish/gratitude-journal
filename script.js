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
let entries = JSON.parse(localStorage.getItem('entries')) || [];

const today = () => new Date().toLocaleDateString('en-CA'); // YYYY-MM-DD
dateInput.value = today();

let selectedDate = today();
let shownMonth = new Date();
shownMonth.setDate(1);

const PER_PAGE = 20; // entries per page in list view
let page = 1;

// ===== 3. FUNCTIONS =====
function saveEntries() {
  localStorage.setItem('entries', JSON.stringify(entries));
}

function createEntryItem(entry, label) {
  const item = document.createElement('li');
  item.textContent = label;

  const deleteButton = document.createElement('button');
  deleteButton.type = 'button';
  deleteButton.textContent = 'x';
  deleteButton.className = 'delete';
  deleteButton.setAttribute('aria-label', 'Delete entry'); // for screen readers
  deleteButton.addEventListener('click', () => {
    if (!confirm('Delete this entry?')) return;
    entries = entries.filter(other => other !== entry);
    saveEntries();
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

form.addEventListener('submit', (event) => {
  event.preventDefault();
  entries.push({ date: dateInput.value, text: textInput.value });
  saveEntries();
  selectedDate = dateInput.value;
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

function importRows(rows, columns) {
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

  entries.push(...newEntries);
  saveEntries();
  showEntries();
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


// ===== 5. START (keep this last) =====
showEntries();