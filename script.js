// --- 1. CLOUD DATABASE CONFIG (Paste your Supabase details here) ---
const SUPABASE_URL = "https://bqfeldyjseztqqmcscbb.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_0ORp1hF2uNZrAZcGbpRNOA_K3zwtuKu";

const hasValidConfig =
  SUPABASE_URL.startsWith("http") && SUPABASE_ANON_KEY.length > 20;
const useCloud = hasValidConfig && typeof window.supabase !== "undefined";
const supabaseClient = useCloud
  ? window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY)
  : null;

const syncStatusEl = document.getElementById("sync-status");
if (syncStatusEl) {
  if (useCloud) {
    syncStatusEl.textContent = "☁️ Cloud Sync Active";
    syncStatusEl.style.borderColor = "#ff1e56";
    syncStatusEl.style.color = "#e8dff5";
  } else if (hasValidConfig) {
    syncStatusEl.textContent = "⚠️ Local Mode (CDN Unavailable)";
  }
}

// --- 2. DOM ELEMENTS & STATE ---
const monthYearEl = document.getElementById("month-year");
const calendarDaysEl = document.getElementById("calendar-days");
const prevMonthBtn = document.getElementById("prev-month");
const nextMonthBtn = document.getElementById("next-month");

const modal = document.getElementById("note-modal");
const closeModalBtn = document.getElementById("close-modal");
const modalDateTitle = document.getElementById("modal-date-title");
const taskForm = document.getElementById("task-form");
const newTaskInput = document.getElementById("new-task-input");
const taskListEl = document.getElementById("task-list");

let currentDate = new Date();
let selectedDateKey = null;
let tasksCache = {}; // Format: { "2026-12-29": [ { id, task_text, is_done } ] }

// --- 3. DATABASE OPERATIONS (Cloud or Local Fallback) ---
const LOCAL_KEY = "gengar_tasks_v2";

function readLocalTasks() {
  try {
    return JSON.parse(localStorage.getItem(LOCAL_KEY)) || {};
  } catch {
    return {};
  }
}

function writeLocalTasks(data) {
  try {
    localStorage.setItem(LOCAL_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota or private-mode errors
  }
}

async function loadAllTasks() {
  if (useCloud) {
    const { data, error } = await supabaseClient
      .from("calendar_tasks")
      .select("*")
      .order("id", { ascending: true });

    if (!error && Array.isArray(data)) {
      tasksCache = {};
      data.forEach((row) => {
        if (!tasksCache[row.date_key]) tasksCache[row.date_key] = [];
        tasksCache[row.date_key].push(row);
      });
    } else {
      tasksCache = readLocalTasks();
    }
  } else {
    tasksCache = readLocalTasks();
  }
  renderCalendar();
}

async function addTask(dateKey, text) {
  if (useCloud) {
    const { data, error } = await supabaseClient
      .from("calendar_tasks")
      .insert([{ date_key: dateKey, task_text: text, is_done: false }])
      .select();

    if (!error && data && data[0]) {
      if (!tasksCache[dateKey]) tasksCache[dateKey] = [];
      tasksCache[dateKey].push(data[0]);
      return;
    }
  }

  if (!tasksCache[dateKey]) tasksCache[dateKey] = [];
  tasksCache[dateKey].push({
    id: Date.now(),
    date_key: dateKey,
    task_text: text,
    is_done: false,
  });
  writeLocalTasks(tasksCache);
}

async function toggleTask(dateKey, taskId, currentState) {
  const nextState = !currentState;

  if (useCloud) {
    const { error } = await supabaseClient
      .from("calendar_tasks")
      .update({ is_done: nextState })
      .eq("id", taskId);

    if (error) return;
  }

  const task = tasksCache[dateKey]?.find((t) => t.id === taskId);
  if (task) task.is_done = nextState;
  if (!useCloud) writeLocalTasks(tasksCache);
}

async function deleteTask(dateKey, taskId) {
  if (useCloud) {
    const { error } = await supabaseClient
      .from("calendar_tasks")
      .delete()
      .eq("id", taskId);

    if (error) return;
  }

  tasksCache[dateKey] = (tasksCache[dateKey] || []).filter(
    (t) => t.id !== taskId
  );
  if (!useCloud) writeLocalTasks(tasksCache);
}

// --- 4. CALENDAR & MODAL RENDERING ---
function renderCalendar() {
  calendarDaysEl.innerHTML = "";
  const year = currentDate.getFullYear();
  const month = currentDate.getMonth();

  const monthNames = [
    "January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December",
  ];
  monthYearEl.textContent = `${monthNames[month]} ${year}`;

  const firstDayIndex = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const today = new Date();

  for (let i = 0; i < firstDayIndex; i++) {
    const emptyCell = document.createElement("div");
    emptyCell.classList.add("day-cell", "empty");
    calendarDaysEl.appendChild(emptyCell);
  }

  for (let day = 1; day <= daysInMonth; day++) {
    const cell = document.createElement("div");
    cell.classList.add("day-cell");

    const dateKey = `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;

    if (
      day === today.getDate() &&
      month === today.getMonth() &&
      year === today.getFullYear()
    ) {
      cell.classList.add("today");
    }

    const dayNumber = document.createElement("span");
    dayNumber.classList.add("day-number");
    dayNumber.textContent = day;
    cell.appendChild(dayNumber);

    const dayTasks = tasksCache[dateKey] || [];
    if (dayTasks.length > 0) {
      const ul = document.createElement("ul");
      ul.classList.add("cell-bullets");

      dayTasks.slice(0, 3).forEach((task) => {
        const li = document.createElement("li");
        li.textContent = `• ${task.task_text}`;
        if (task.is_done) li.classList.add("done");
        ul.appendChild(li);
      });

      if (dayTasks.length > 3) {
        const more = document.createElement("li");
        more.textContent = `+${dayTasks.length - 3} more...`;
        more.style.borderLeftColor = "#8f57d1";
        ul.appendChild(more);
      }

      cell.appendChild(ul);
    }

    cell.addEventListener("click", () =>
      openModal(dateKey, `${monthNames[month]} ${day}, ${year}`)
    );
    calendarDaysEl.appendChild(cell);
  }
}

function renderModalTasks() {
  taskListEl.innerHTML = "";
  const dayTasks = tasksCache[selectedDateKey] || [];

  dayTasks.forEach((task) => {
    const li = document.createElement("li");
    li.className = `task-item ${task.is_done ? "done" : ""}`;

    const leftLabel = document.createElement("label");
    leftLabel.className = "task-left";

    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.checked = Boolean(task.is_done);
    checkbox.addEventListener("change", async () => {
      await toggleTask(selectedDateKey, task.id, task.is_done);
      renderModalTasks();
      renderCalendar();
    });

    const span = document.createElement("span");
    span.textContent = task.task_text;

    leftLabel.appendChild(checkbox);
    leftLabel.appendChild(span);

    const delBtn = document.createElement("button");
    delBtn.type = "button";
    delBtn.className = "delete-task-btn";
    delBtn.title = "Banish task";
    delBtn.innerHTML = "&times;";
    delBtn.addEventListener("click", async () => {
      await deleteTask(selectedDateKey, task.id);
      renderModalTasks();
      renderCalendar();
    });

    li.appendChild(leftLabel);
    li.appendChild(delBtn);
    taskListEl.appendChild(li);
  });
}

function openModal(dateKey, formattedDate) {
  selectedDateKey = dateKey;
  modalDateTitle.textContent = formattedDate;
  renderModalTasks();
  modal.classList.remove("hidden");
  newTaskInput.focus();
}

function closeModal() {
  modal.classList.add("hidden");
  selectedDateKey = null;
}

taskForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  const text = newTaskInput.value.trim();
  if (!text || !selectedDateKey) return;

  newTaskInput.value = "";
  await addTask(selectedDateKey, text);
  renderModalTasks();
  renderCalendar();
});

closeModalBtn.addEventListener("click", closeModal);
modal.addEventListener("click", (e) => {
  if (e.target === modal) closeModal();
});

prevMonthBtn.addEventListener("click", () => {
  currentDate = new Date(currentDate.getFullYear(), currentDate.getMonth() - 1, 1);
  renderCalendar();
});

nextMonthBtn.addEventListener("click", () => {
  currentDate = new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 1);
  renderCalendar();
});

// Start App
loadAllTasks();
