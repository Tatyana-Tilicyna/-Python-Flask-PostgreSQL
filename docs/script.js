const API = "/api";

let selectedDate = getLocalDate(new Date());
let calendarDate = new Date();
let allClasses = [];
let editingClassId = null;
let toastTimer;

const elements = {
    calendarMonth: document.getElementById("calendarMonth"),
    calendarDays: document.getElementById("calendarDays"),
    selectedDateText: document.getElementById("selectedDateText"),
    scheduleList: document.getElementById("scheduleList"),
    totalClasses: document.getElementById("totalClasses"),
    completedClasses: document.getElementById("completedClasses"),
    upcomingClasses: document.getElementById("upcomingClasses"),
    totalDuration: document.getElementById("totalDuration"),
    statusFilter: document.getElementById("statusFilter"),
    subjectFilter: document.getElementById("subjectFilter"),
    classModal: document.getElementById("classModal"),
    classForm: document.getElementById("classForm"),
    modalTitle: document.getElementById("modalTitle"),
    classId: document.getElementById("classId"),
    classTitle: document.getElementById("classTitle"),
    subjectId: document.getElementById("subjectId"),
    teacherId: document.getElementById("teacherId"),
    classDate: document.getElementById("classDate"),
    startTime: document.getElementById("startTime"),
    endTime: document.getElementById("endTime"),
    classroom: document.getElementById("classroom"),
    description: document.getElementById("description"),
    toast: document.getElementById("toast")
};

function getLocalDate(date) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");

    return `${year}-${month}-${day}`;
}

function formatDate(dateString) {
    const [year, month, day] = dateString.split("-").map(Number);

    return new Date(year, month - 1, day).toLocaleDateString("ru-RU", {
        weekday: "long",
        day: "numeric",
        month: "long",
        year: "numeric"
    });
}

function showToast(message) {
    elements.toast.textContent = message;
    elements.toast.classList.add("show");

    clearTimeout(toastTimer);

    toastTimer = setTimeout(() => {
        elements.toast.classList.remove("show");
    }, 3000);
}

async function apiRequest(url, options = {}) {
    const response = await fetch(url, {
        ...options,
        headers: {
            "Content-Type": "application/json",
            ...options.headers
        }
    });

    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
        throw new Error(data.error || "Произошла ошибка при обращении к серверу");
    }

    return data;
}

async function loadSubjects() {
    try {
        const subjects = await apiRequest(`${API}/subjects`);

        elements.subjectId.innerHTML = '<option value="">Не выбран</option>';
        elements.subjectFilter.innerHTML = '<option value="">Все предметы</option>';

        subjects.forEach(subject => {
            const option = document.createElement("option");
            option.value = subject.id;
            option.textContent = subject.name;
            elements.subjectId.appendChild(option);

            const filterOption = document.createElement("option");
            filterOption.value = subject.id;
            filterOption.textContent = subject.name;
            elements.subjectFilter.appendChild(filterOption);
        });
    } catch (error) {
        showToast(error.message);
    }
}

async function loadTeachers() {
    try {
        const teachers = await apiRequest(`${API}/teachers`);

        elements.teacherId.innerHTML = '<option value="">Не выбран</option>';

        teachers.forEach(teacher => {
            const option = document.createElement("option");
            option.value = teacher.id;
            option.textContent = teacher.full_name;
            elements.teacherId.appendChild(option);
        });
    } catch (error) {
        showToast(error.message);
    }
}

async function loadClasses() {
    try {
        const status = elements.statusFilter.value;
        let url = `${API}/classes?date=${selectedDate}`;

        if (status) {
            url += `&status=${encodeURIComponent(status)}`;
        }

        allClasses = await apiRequest(url);

        renderClasses();
        await loadStatistics();
    } catch (error) {
        elements.scheduleList.innerHTML = `
            <div class="empty-state">
                <h3>Не удалось загрузить расписание</h3>
                <p>${escapeHtml(error.message)}</p>
            </div>
        `;
        showToast(error.message);
    }
}

async function loadStatistics() {
    try {
        const statistics = await apiRequest(
            `${API}/classes/statistics?date=${selectedDate}`
        );

        elements.totalClasses.textContent = statistics.total_classes;
        elements.completedClasses.textContent = statistics.completed_classes;
        elements.upcomingClasses.textContent = statistics.upcoming_classes;

        const minutes = Math.round(Number(statistics.total_minutes));
        const hours = Math.floor(minutes / 60);
        const remainingMinutes = minutes % 60;

        elements.totalDuration.textContent =
            `${hours} ч ${remainingMinutes} мин`;
    } catch (error) {
        showToast(error.message);
    }
}

function escapeHtml(value) {
    return String(value ?? "").replace(/[&<>"']/g, character => {
        const symbols = {
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#039;"
        };

        return symbols[character];
    });
}

function renderClasses() {
    elements.selectedDateText.textContent = formatDate(selectedDate);

    const subjectFilter = elements.subjectFilter.value;

    const filteredClasses = allClasses.filter(item => {
        return !subjectFilter || String(item.subject_id) === subjectFilter;
    });

    if (filteredClasses.length === 0) {
        elements.scheduleList.innerHTML = `
            <div class="empty-state">
                <div class="empty-icon">▦</div>
                <h3>Занятий пока нет</h3>
                <p>На выбранную дату занятия не найдены.</p>
            </div>
        `;
        return;
    }

    elements.scheduleList.innerHTML = filteredClasses.map(item => {
        const completed = item.status === "Выполнено";
        const statusClass = completed ? "completed" : "upcoming";

        const start = String(item.start_time).slice(0, 5);
        const end = String(item.end_time).slice(0, 5);

        return `
            <article class="schedule-card">
                <div class="schedule-time">
                    ${escapeHtml(start)}<br>
                    ${escapeHtml(end)}
                </div>

                <div class="schedule-info">
                    <h4>${escapeHtml(item.title)}</h4>
                    <p>
                        ${escapeHtml(item.subject_name || "Предмет не указан")}
                        ·
                        ${escapeHtml(item.teacher_name || "Преподаватель не указан")}
                    </p>
                    <p>
                        ${item.classroom ? `Аудитория: ${escapeHtml(item.classroom)}` : "Аудитория не указана"}
                    </p>
                    <span class="status-badge ${statusClass}">
                        ${escapeHtml(item.status)}
                    </span>
                </div>

                <div class="schedule-actions">
                    <button class="action-button" type="button"
                        data-action="status" data-id="${item.id}"
                        title="${completed ? "Вернуть в предстоящие" : "Отметить выполненным"}">
                        ${completed ? "↶" : "✓"}
                    </button>

                    <button class="action-button" type="button"
                        data-action="edit" data-id="${item.id}"
                        title="Редактировать">✎</button>

                    <button class="action-button delete" type="button"
                        data-action="delete" data-id="${item.id}"
                        title="Удалить">×</button>
                </div>
            </article>
        `;
    }).join("");
}

function renderCalendar() {
    const year = calendarDate.getFullYear();
    const month = calendarDate.getMonth();

    elements.calendarMonth.textContent = new Date(year, month, 1)
        .toLocaleDateString("ru-RU", {
            month: "long",
            year: "numeric"
        });

    const firstDay = new Date(year, month, 1).getDay();
    const offset = (firstDay + 6) % 7;
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const today = getLocalDate(new Date());

    let html = "";

    for (let i = 0; i < offset; i++) {
        html += '<span class="calendar-day empty"></span>';
    }

    for (let day = 1; day <= daysInMonth; day++) {
        const dateString = getLocalDate(new Date(year, month, day));
        const classes = ["calendar-day"];

        if (dateString === selectedDate) {
            classes.push("selected");
        }

        if (dateString === today) {
            classes.push("today");
        }

        html += `
            <button type="button" class="${classes.join(" ")}"
                data-date="${dateString}">
                ${day}
            </button>
        `;
    }

    elements.calendarDays.innerHTML = html;
}

function selectDate(date) {
    selectedDate = date;

    const [year, month] = date.split("-").map(Number);
    calendarDate = new Date(year, month - 1, 1);

    renderCalendar();
    loadClasses();
}

function openModal(item = null) {
    editingClassId = item ? item.id : null;

    elements.classForm.reset();
    elements.classId.value = item ? item.id : "";
    elements.modalTitle.textContent = item ? "Редактировать занятие" : "Добавить занятие";

    elements.classTitle.value = item ? item.title : "";
    elements.subjectId.value = item?.subject_id ?? "";
    elements.teacherId.value = item?.teacher_id ?? "";
    elements.classDate.value = item ? selectedDate : selectedDate;
    elements.startTime.value = item ? String(item.start_time).slice(0, 5) : "";
    elements.endTime.value = item ? String(item.end_time).slice(0, 5) : "";
    elements.classroom.value = item?.classroom ?? "";
    elements.description.value = item?.description ?? "";

    elements.classModal.classList.remove("hidden");
}

function closeModal() {
    elements.classModal.classList.add("hidden");
    editingClassId = null;
}

async function saveClass(event) {
    event.preventDefault();

    const data = {
        title: elements.classTitle.value.trim(),
        class_date: elements.classDate.value,
        start_time: elements.startTime.value,
        end_time: elements.endTime.value,
        description: elements.description.value.trim(),
        classroom: elements.classroom.value.trim(),
        subject_id: elements.subjectId.value || null,
        teacher_id: elements.teacherId.value || null
    };

    if (!data.title || !data.class_date || !data.start_time || !data.end_time) {
        showToast("Заполните обязательные поля");
        return;
    }

    if (data.start_time >= data.end_time) {
        showToast("Время окончания должно быть позже времени начала");
        return;
    }

    try {
        if (editingClassId) {
            await apiRequest(`${API}/classes/${editingClassId}`, {
                method: "PUT",
                body: JSON.stringify(data)
            });

            showToast("Занятие успешно изменено");
        } else {
            await apiRequest(`${API}/classes`, {
                method: "POST",
                body: JSON.stringify(data)
            });

            showToast("Занятие успешно добавлено");
        }

        closeModal();

        if (selectedDate !== data.class_date) {
            selectDate(data.class_date);
        } else {
            await loadClasses();
            renderCalendar();
        }
    } catch (error) {
        showToast(error.message);
    }
}

async function changeClassStatus(id) {
    const item = allClasses.find(classItem => classItem.id === id);

    if (!item) {
        return;
    }

    const newStatus = item.status === "Выполнено" ? "Предстоит" : "Выполнено";

    try {
        await apiRequest(`${API}/classes/${id}/status`, {
            method: "PATCH",
            body: JSON.stringify({ status: newStatus })
        });

        showToast("Статус занятия изменён");
        await loadClasses();
    } catch (error) {
        showToast(error.message);
    }
}

async function deleteClass(id) {
    const confirmed = confirm("Вы действительно хотите удалить это занятие?");

    if (!confirmed) {
        return;
    }

    try {
        await apiRequest(`${API}/classes/${id}`, {
            method: "DELETE"
        });

        showToast("Занятие удалено");
        await loadClasses();
    } catch (error) {
        showToast(error.message);
    }
}

elements.calendarDays.addEventListener("click", event => {
    const button = event.target.closest("[data-date]");

    if (button) {
        selectDate(button.dataset.date);
    }
});

document.getElementById("prevMonth").addEventListener("click", () => {
    calendarDate.setMonth(calendarDate.getMonth() - 1);
    renderCalendar();
});

document.getElementById("nextMonth").addEventListener("click", () => {
    calendarDate.setMonth(calendarDate.getMonth() + 1);
    renderCalendar();
});

document.getElementById("addClassButton").addEventListener("click", () => {
    openModal();
});

document.getElementById("closeModal").addEventListener("click", closeModal);
document.getElementById("cancelModal").addEventListener("click", closeModal);
document.getElementById("modalBackdrop").addEventListener("click", closeModal);

elements.classForm.addEventListener("submit", saveClass);

elements.statusFilter.addEventListener("change", loadClasses);
elements.subjectFilter.addEventListener("change", renderClasses);

elements.scheduleList.addEventListener("click", event => {
    const button = event.target.closest("[data-action]");

    if (!button) {
        return;
    }

    const id = Number(button.dataset.id);
    const action = button.dataset.action;

    if (action === "status") {
        changeClassStatus(id);
    }

    if (action === "edit") {
        const item = allClasses.find(classItem => classItem.id === id);

        if (item) {
            openModal(item);
        }
    }

    if (action === "delete") {
        deleteClass(id);
    }
});

async function initializeApp() {
    renderCalendar();

    await Promise.all([
        loadSubjects(),
        loadTeachers()
    ]);

    await loadClasses();
}

initializeApp();
