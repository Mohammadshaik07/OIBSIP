/* ==========================================================================
   Level 2 Task 3 · TaskFlow To-Do App — Vanilla JS
   ========================================================================== */

(() => {
  const STORAGE_KEY = "oibsip_l2_todo_tasks_v1";

  const taskForm = document.getElementById("task-form");
  const taskInput = document.getElementById("task-input");
  const taskPriority = document.getElementById("task-priority");
  const taskCategory = document.getElementById("task-category");
  const formError = document.getElementById("form-error");
  const searchInput = document.getElementById("search-input");
  const priorityButtons = document.querySelectorAll("[data-priority-filter]");

  const pendingList = document.getElementById("pending-list");
  const completedList = document.getElementById("completed-list");
  const pendingCount = document.getElementById("pending-count");
  const completedCount = document.getElementById("completed-count");
  const pendingEmpty = document.getElementById("pending-empty");
  const completedEmpty = document.getElementById("completed-empty");
  const clearCompletedBtn = document.getElementById("clear-completed-btn");
  const progressPercent = document.getElementById("progress-percent");
  const progressFill = document.getElementById("progress-fill");
  const themeToggle = document.getElementById("theme-toggle");
  const seedDemoBtn = document.getElementById("seed-demo-btn");
  const exportBtn = document.getElementById("export-btn");
  const categoryFilterEl = document.getElementById("category-filter");
  const toastEl = document.getElementById("todo-toast");

  let priorityFilter = "all";
  let categoryFilter = "all";
  let searchQuery = "";
  let editingTaskId = null;
  let toastTimer = null;

  function showToast(msg) {
    if (!toastEl) return;
    toastEl.textContent = msg;
    toastEl.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toastEl.hidden = true;
    }, 2200);
  }

  function loadTasks() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  let tasks = loadTasks();

  function saveTasks() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
    } catch {
      // Ignore storage quota issues gracefully
    }
  }

  function formatTimestamp(isoString) {
    const dt = new Date(isoString);
    return dt.toLocaleString("en-US", {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  }

  function updateSummaryStats() {
    const totalPending = tasks.filter((t) => !t.completed).length;
    const totalCompleted = tasks.filter((t) => t.completed).length;
    const total = tasks.length;

    pendingCount.textContent = `${totalPending} pending`;
    completedCount.textContent = `${totalCompleted} completed`;

    const pct = total === 0 ? 0 : Math.round((totalCompleted / total) * 100);
    progressPercent.textContent = `${pct}%`;
    progressFill.style.width = `${pct}%`;
  }

  function matchesFilters(task) {
    const matchesPriority = priorityFilter === "all" || task.priority === priorityFilter;
    const matchesCategory = categoryFilter === "all" || task.category === categoryFilter;
    const matchesSearch =
      searchQuery === "" ||
      task.title.toLowerCase().includes(searchQuery) ||
      task.category.toLowerCase().includes(searchQuery);
    return matchesPriority && matchesCategory && matchesSearch;
  }

  function createTaskElement(task) {
    const li = document.createElement("li");
    li.className = task.completed ? "task-item is-completed" : "task-item";

    const topRow = document.createElement("div");
    topRow.className = "task-top";

    const checkWrap = document.createElement("div");
    checkWrap.className = "task-check-wrap";

    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.className = "task-checkbox";
    checkbox.checked = task.completed;
    checkbox.setAttribute("aria-label", `Mark "${task.title}" as ${task.completed ? "pending" : "complete"}`);
    checkbox.addEventListener("change", () => toggleComplete(task.id));

    checkWrap.appendChild(checkbox);

    if (editingTaskId === task.id) {
      const editInput = document.createElement("input");
      editInput.type = "text";
      editInput.className = "inline-edit-input";
      editInput.value = task.title;
      editInput.maxLength = 140;

      editInput.addEventListener("keydown", (e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          commitEdit(task.id, editInput.value);
        } else if (e.key === "Escape") {
          editingTaskId = null;
          render();
        }
      });

      checkWrap.appendChild(editInput);
      setTimeout(() => editInput.focus(), 0);
    } else {
      const titleSpan = document.createElement("span");
      titleSpan.className = "task-title";
      titleSpan.textContent = task.title;
      titleSpan.title = "Double-click to edit inline";
      titleSpan.addEventListener("dblclick", () => {
        editingTaskId = task.id;
        render();
      });
      checkWrap.appendChild(titleSpan);
    }

    const actions = document.createElement("div");
    actions.className = "task-actions";

    if (editingTaskId === task.id) {
      const saveBtn = document.createElement("button");
      saveBtn.type = "button";
      saveBtn.className = "action-btn";
      saveBtn.textContent = "Save";
      saveBtn.addEventListener("click", () => {
        const input = li.querySelector(".inline-edit-input");
        commitEdit(task.id, input ? input.value : task.title);
      });

      const cancelBtn = document.createElement("button");
      cancelBtn.type = "button";
      cancelBtn.className = "action-btn";
      cancelBtn.textContent = "Cancel";
      cancelBtn.addEventListener("click", () => {
        editingTaskId = null;
        render();
      });

      actions.append(saveBtn, cancelBtn);
    } else {
      const editBtn = document.createElement("button");
      editBtn.type = "button";
      editBtn.className = "action-btn";
      editBtn.textContent = "Edit";
      editBtn.addEventListener("click", () => {
        editingTaskId = task.id;
        render();
      });

      const deleteBtn = document.createElement("button");
      deleteBtn.type = "button";
      deleteBtn.className = "action-btn btn-delete";
      deleteBtn.textContent = "Delete";
      deleteBtn.addEventListener("click", () => deleteTask(task.id));

      actions.append(editBtn, deleteBtn);
    }

    topRow.append(checkWrap, actions);

    const metaRow = document.createElement("div");
    metaRow.className = "task-meta";

    const tags = document.createElement("div");
    tags.className = "task-tags";

    const prioBadge = document.createElement("span");
    prioBadge.className = `tag-pill prio-${task.priority}`;
    prioBadge.textContent = task.priority;

    const catBadge = document.createElement("span");
    catBadge.className = "tag-pill cat-pill";
    catBadge.textContent = task.category;

    tags.append(prioBadge, catBadge);

    const timeSpan = document.createElement("span");
    timeSpan.textContent = task.completed && task.completedAt
      ? `Completed ${formatTimestamp(task.completedAt)}`
      : `Added ${formatTimestamp(task.createdAt)}`;

    metaRow.append(tags, timeSpan);

    li.append(topRow, metaRow);
    return li;
  }

  function render() {
    pendingList.innerHTML = "";
    completedList.innerHTML = "";

    const filtered = tasks.filter(matchesFilters);
    const pendingItems = filtered.filter((t) => !t.completed);
    const completedItems = filtered.filter((t) => t.completed);

    pendingItems.forEach((task) => pendingList.appendChild(createTaskElement(task)));
    completedItems.forEach((task) => completedList.appendChild(createTaskElement(task)));

    pendingEmpty.hidden = pendingItems.length > 0;
    completedEmpty.hidden = completedItems.length > 0;

    updateSummaryStats();
  }

  function addTask(title, priority, category) {
    const newTask = {
      id: `${Date.now()}-${Math.random().toString(16).slice(2, 7)}`,
      title,
      priority,
      category,
      completed: false,
      createdAt: new Date().toISOString(),
      completedAt: null,
    };
    tasks.unshift(newTask);
    saveTasks();
    render();
  }

  function toggleComplete(id) {
    const task = tasks.find((t) => t.id === id);
    if (!task) return;
    task.completed = !task.completed;
    task.completedAt = task.completed ? new Date().toISOString() : null;
    if (editingTaskId === id) editingTaskId = null;
    saveTasks();
    render();
    showToast(task.completed ? "Task marked completed!" : "Moved back to pending.");
  }

  function commitEdit(id, newTitle) {
    const trimmed = newTitle.trim();
    if (!trimmed) {
      formError.textContent = "Task description cannot be empty.";
      return;
    }
    formError.textContent = "";
    const task = tasks.find((t) => t.id === id);
    if (task) {
      task.title = trimmed;
      saveTasks();
    }
    editingTaskId = null;
    render();
  }

  function deleteTask(id) {
    tasks = tasks.filter((t) => t.id !== id);
    if (editingTaskId === id) editingTaskId = null;
    saveTasks();
    render();
  }

  taskForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const text = taskInput.value.trim();
    if (!text) {
      formError.textContent = "Please enter a task description before adding.";
      return;
    }
    formError.textContent = "";
    addTask(text, taskPriority.value, taskCategory.value);
    taskInput.value = "";
    taskInput.focus();
  });

  searchInput.addEventListener("input", () => {
    searchQuery = searchInput.value.trim().toLowerCase();
    render();
  });

  if (categoryFilterEl) {
    categoryFilterEl.addEventListener("change", () => {
      categoryFilter = categoryFilterEl.value;
      render();
    });
  }

  priorityButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      priorityButtons.forEach((b) => b.classList.remove("is-active"));
      btn.classList.add("is-active");
      priorityFilter = btn.dataset.priorityFilter;
      render();
    });
  });

  clearCompletedBtn.addEventListener("click", () => {
    tasks = tasks.filter((t) => !t.completed);
    saveTasks();
    render();
  });

  if (themeToggle) {
    const saved = localStorage.getItem("todo-theme") || "light";
    document.documentElement.setAttribute("data-theme", saved);
    themeToggle.textContent = saved === "dark" ? "☀ Light" : "☾ Dark";
    themeToggle.addEventListener("click", () => {
      const next = document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark";
      document.documentElement.setAttribute("data-theme", next);
      localStorage.setItem("todo-theme", next);
      themeToggle.textContent = next === "dark" ? "☀ Light" : "☾ Dark";
    });
  }

  if (seedDemoBtn) {
    seedDemoBtn.addEventListener("click", () => {
      const demo = [
        { title: "Review OIBSIP Level 2 submission checklist", priority: "high", category: "Study" },
        { title: "Record 2-minute walkthrough video with title card", priority: "medium", category: "Work" },
        { title: "Comment on 2 peer intern LinkedIn demos", priority: "low", category: "Personal" },
      ];
      demo.reverse().forEach((item) => {
        if (!tasks.some((t) => t.title === item.title)) {
          addTask(item.title, item.priority, item.category);
        }
      });
    });
  }

  if (exportBtn) {
    exportBtn.addEventListener("click", () => {
      const blob = new Blob([JSON.stringify(tasks, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "taskflow-tasks.json";
      a.click();
      URL.revokeObjectURL(url);
      showToast("Exported tasks to taskflow-tasks.json");
    });
  }

  render();
})();
