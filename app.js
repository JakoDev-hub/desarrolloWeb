const MONTHS_ES = [
    "ENERO", "FEBRERO", "MARZO", "ABRIL", "MAYO", "JUNIO",
    "JULIO", "AGOSTO", "SEPTIEMBRE", "OCTUBRE", "NOVIEMBRE", "DICIEMBRE"
];

const TODO_ROWS = 10;

let currentYear = 2026;
let currentMonth = 9; // 0 = Enero, 9 = Octubre
let storeData = {};
let saveTimeout = null;

const monthDisplay = document.getElementById("month-display");
const yearDisplay = document.getElementById("year-display");
const calendarGrid = document.getElementById("calendar-grid");
const todoList = document.getElementById("todo-list");
const notesArea = document.getElementById("notes-area");
const syncStatus = document.getElementById("sync-status");

function getMonthKey() {
    const m = String(currentMonth + 1).padStart(2, "0");
    return `${currentYear}-${m}`;
}

function getMonthState() {
    const key = getMonthKey();
    if (!storeData[key]) {
        storeData[key] = {
            days: {},
            todos: Array.from({ length: TODO_ROWS }, () => ({ text: "", done: false })),
            notes: ""
        };
    }
    return storeData[key];
}

async function loadData() {
    try {
        const res = await fetch("api.php");
        if (res.ok) {
            storeData = await res.json();
            localStorage.setItem("planner_backup", JSON.stringify(storeData));
        } else {
            throw new Error("Sin respuesta del servidor");
        }
    } catch (e) {
        const local = localStorage.getItem("planner_backup");
        if (local) storeData = JSON.parse(local);
        syncStatus.textContent = "Modo local";
    }
    renderAll();
}

function triggerSave() {
    syncStatus.textContent = "Guardando...";
    localStorage.setItem("planner_backup", JSON.stringify(storeData));

    clearTimeout(saveTimeout);
    saveTimeout = setTimeout(async () => {
        try {
            const res = await fetch("api.php", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(storeData)
            });
            if (res.ok) {
                syncStatus.textContent = "Sincronizado";
            } else {
                syncStatus.textContent = "Error al sincronizar";
            }
        } catch (err) {
            syncStatus.textContent = "Guardado local";
        }
    }, 600);
}

// 1. Renderizar Calendario (Lunes a Domingo)
function renderCalendar() {
    yearDisplay.textContent = currentYear;
    monthDisplay.textContent = MONTHS_ES[currentMonth];
    calendarGrid.innerHTML = "";

    const state = getMonthState();
    const firstDayDate = new Date(currentYear, currentMonth, 1);
    const daysInMonth = new Date(currentYear, currentMonth + 1, 0).getDate();

    let startOffset = firstDayDate.getDay() - 1;
    if (startOffset < 0) startOffset = 6;

    const totalCells = Math.ceil((startOffset + daysInMonth) / 7) * 7;
    const today = new Date();

    for (let i = 0; i < totalCells; i++) {
        const cell = document.createElement("div");
        cell.className = "day-cell";

        const dayNum = i - startOffset + 1;
        if (dayNum < 1 || dayNum > daysInMonth) {
            cell.classList.add("empty");
        } else {
            if (
                today.getFullYear() === currentYear &&
                today.getMonth() === currentMonth &&
                today.getDate() === dayNum
            ) {
                cell.classList.add("today");
            }

            const numSpan = document.createElement("span");
            numSpan.className = "day-number";
            numSpan.textContent = String(dayNum).padStart(2, "0");

            const textarea = document.createElement("textarea");
            textarea.className = "day-note";
            textarea.value = state.days[dayNum] || "";
            textarea.addEventListener("input", (e) => {
                state.days[dayNum] = e.target.value;
                triggerSave();
            });

            cell.appendChild(numSpan);
            cell.appendChild(textarea);
        }

        calendarGrid.appendChild(cell);
    }
}

// 2. Renderizar To Do (1 al 10) con botón cuadrado activo solo si hay texto
function renderTodos() {
    const state = getMonthState();
    todoList.innerHTML = "";

    state.todos.forEach((item, index) => {
        const hasText = item.text.trim().length > 0;
        if (!hasText) item.done = false;

        const li = document.createElement("li");
        li.className = "todo-item";
        if (item.done) li.classList.add("done");

        const checkbox = document.createElement("input");
        checkbox.type = "checkbox";
        checkbox.className = "todo-check";
        checkbox.disabled = !hasText;
        checkbox.checked = hasText && item.done;
        checkbox.title = hasText ? "Marcar tarea como completada" : "Escribe una tarea para habilitar";

        checkbox.addEventListener("change", () => {
            if (item.text.trim().length === 0) {
                checkbox.checked = false;
                return;
            }
            item.done = checkbox.checked;
            li.classList.toggle("done", item.done);
            triggerSave();
        });

        const num = document.createElement("span");
        num.className = "todo-num";
        num.textContent = `${index + 1}.`;

        const input = document.createElement("input");
        input.type = "text";
        input.className = "todo-input";
        input.value = item.text;
        input.addEventListener("input", (e) => {
            item.text = e.target.value;
            const nowHasText = item.text.trim().length > 0;
            checkbox.disabled = !nowHasText;
            checkbox.title = nowHasText ? "Marcar tarea como completada" : "Escribe una tarea para habilitar";

            if (!nowHasText) {
                item.done = false;
                checkbox.checked = false;
                li.classList.remove("done");
            }
            triggerSave();
        });

        li.appendChild(checkbox);
        li.appendChild(num);
        li.appendChild(input);
        todoList.appendChild(li);
    });
}

// 3. Renderizar Notes
function renderNotes() {
    const state = getMonthState();
    notesArea.value = state.notes || "";
}

notesArea.addEventListener("input", (e) => {
    const state = getMonthState();
    state.notes = e.target.value;
    triggerSave();
});

function renderAll() {
    renderCalendar();
    renderTodos();
    renderNotes();
}

document.getElementById("prev-month").addEventListener("click", () => {
    currentMonth--;
    if (currentMonth < 0) {
        currentMonth = 11;
        currentYear--;
    }
    renderAll();
});

document.getElementById("next-month").addEventListener("click", () => {
    currentMonth++;
    if (currentMonth > 11) {
        currentMonth = 0;
        currentYear++;
    }
    renderAll();
});

document.getElementById("today-btn").addEventListener("click", () => {
    const now = new Date();
    currentYear = now.getFullYear();
    currentMonth = now.getMonth();
    renderAll();
});

loadData();