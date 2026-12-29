const monthYearEl = document.getElementById("month-year");
const calendarDaysEl = document.getElementById("calendar-days");
const prevMonthBtn = document.getElementById("prev-month");
const nextMonthBtn = document.getElementById("next-month");

// Modal elements
const modal = document.getElementById("note-modal");
const closeModalBtn = document.getElementById("close-modal");
const modalDateTitle = document.getElementById("modal-date-title");
const noteInput = document.getElementById("note-input");
const saveNoteBtn = document.getElementById("save-note");
const deleteNoteBtn = document.getElementById("delete-note");

let currentDate = new Date();
let selectedDateKey = null;

// --- DATABASE LAYER (localStorage) ---
const DB_KEY = "gengar_calendar_notes";

function getNotesDB() {
    return JSON.parse(localStorage.getItem(DB_KEY)) || {};
}

function saveNoteToDB(dateKey, text) {
    const db = getNotesDB();
    if (text.trim() === "") {
        delete db[dateKey];
    } else {
        db[dateKey] = text.trim();
    }
    localStorage.setItem(DB_KEY, JSON.stringify(db));
}

// --- CALENDAR RENDERING ---
function renderCalendar() {
    calendarDaysEl.innerHTML = "";
    const year = currentDate.getFullYear();
    const month = currentDate.getMonth();

    const monthNames = [
        "January",
        "February",
        "March",
        "April",
        "May",
        "June",
        "July",
        "August",
        "September",
        "October",
        "November",
        "December",
    ];
    monthYearEl.textContent = `${monthNames[month]} ${year}`;

    const firstDayIndex = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const today = new Date();
    const notesDB = getNotesDB();

    // Blank padding cells before the 1st of the month
    for (let i = 0; i < firstDayIndex; i++) {
        const emptyCell = document.createElement("div");
        emptyCell.classList.add("day-cell", "empty");
        calendarDaysEl.appendChild(emptyCell);
    }

    // Actual day cells
    for (let day = 1; day <= daysInMonth; day++) {
        const cell = document.createElement("div");
        cell.classList.add("day-cell");

        const dateKey = `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;

        // Highlight today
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

        // Show saved note preview if it exists in DB
        if (notesDB[dateKey]) {
            const preview = document.createElement("div");
            preview.classList.add("note-preview");
            preview.textContent = notesDB[dateKey];
            cell.appendChild(preview);
        }

        cell.addEventListener("click", () =>
            openModal(dateKey, `${monthNames[month]} ${day}, ${year}`),
        );
        calendarDaysEl.appendChild(cell);
    }
}

// --- MODAL INTERACTIONS ---
function openModal(dateKey, formattedDate) {
    selectedDateKey = dateKey;
    const notesDB = getNotesDB();
    modalDateTitle.textContent = formattedDate;
    noteInput.value = notesDB[dateKey] || "";
    modal.classList.remove("hidden");
    noteInput.focus();
}

function closeModal() {
    modal.classList.add("hidden");
    selectedDateKey = null;
}

saveNoteBtn.addEventListener("click", () => {
    if (selectedDateKey) {
        saveNoteToDB(selectedDateKey, noteInput.value);
        renderCalendar();
        closeModal();
    }
});

deleteNoteBtn.addEventListener("click", () => {
    if (selectedDateKey) {
        saveNoteToDB(selectedDateKey, "");
        renderCalendar();
        closeModal();
    }
});

closeModalBtn.addEventListener("click", closeModal);
modal.addEventListener("click", (e) => {
    if (e.target === modal) closeModal();
});

prevMonthBtn.addEventListener("click", () => {
    currentDate.setMonth(currentDate.getMonth() - 1);
    renderCalendar();
});

nextMonthBtn.addEventListener("click", () => {
    currentDate.setMonth(currentDate.getMonth() + 1);
    renderCalendar();
});

// Initialize
renderCalendar();
