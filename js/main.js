// Clean copy of the Todo app logic without developer details
// Reuses the same architecture: TodoItemFormatter, TodoManager, UIManager, ThemeSwitcher

class TodoItemFormatter {
    formatTask(task, truncate = true) {
        return truncate && task.length > 14 ? task.slice(0, 14) + "..." : task;
    }
    formatDueDate(dueDate) { return dueDate || "No due date"; }
    formatStatus(completed) { return completed ? "Completed" : "Pending"; }
    formatTaskForDisplay(task) { return task.replace(/</g, "&lt;").replace(/>/g, "&gt;"); }
}

class TodoManager {
    constructor(todoItemFormatter) {
        this.todos = this.loadFromLocalStorage();
        this.todoItemFormatter = todoItemFormatter;
        this.observers = [];
        this.currentOrder = this.loadOrderFromLocalStorage();
    }
    subscribe(observer) { this.observers.push(observer); }
    notify(event, data) { this.observers.forEach(o => o[event] && o[event](data)); }

    loadFromLocalStorage() {
        try {
            const stored = localStorage.getItem("todos");
            const todos = stored ? JSON.parse(stored) : [];
            return todos.map(t => ({
                ...t,
                subtasks: t.subtasks || [],
                priority: t.priority || 0,
                originalTask: t.originalTask || t.task,
                parent: t.parent || null,
                isExpanded: t.isExpanded !== undefined ? t.isExpanded : true,
                createdAt: t.createdAt || new Date().toISOString(),
                updatedAt: t.updatedAt || new Date().toISOString(),
            }));
        } catch (e) { console.error(e); return []; }
    }
    loadOrderFromLocalStorage() { try { const order = localStorage.getItem("todoOrder"); return order ? JSON.parse(order) : []; } catch (e) { console.error(e); return []; } }

    addTodo(task, dueDate, parentId = null) {
        const newTodo = {
            id: this.getRandomId(),
            task: task.trim(),
            originalTask: task.trim(),
            dueDate: this.todoItemFormatter.formatDueDate(dueDate),
            completed: false,
            status: "pending",
            subtasks: [],
            priority: 0,
            parent: parentId,
            isExpanded: true,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString()
        };
        this.todos.push(newTodo);
        if (parentId) {
            const p = this.todos.find(t => t.id === parentId);
            if (p) {
                p.subtasks.push(newTodo.id);
                p.updatedAt = new Date().toISOString();
            }
        }
        this.saveToLocalStorage();
        this.notify("todoAdded", newTodo);
        return newTodo;
    }
    editTodo(id, updatedTask) {
        const t = this.todos.find(x => x.id === id);
        if (t) {
            t.task = t.originalTask = updatedTask.trim();
            t.updatedAt = new Date().toISOString();
            this.saveToLocalStorage();
            this.notify("todoUpdated", t);
        }
        return t;
    }
    deleteTodo(id) {
        const todo = this.todos.find(t => t.id === id);
        if (!todo) return;
        if (todo.subtasks && todo.subtasks.length) { todo.subtasks.forEach(sid => { this.todos = this.todos.filter(t => t.id !== sid); }); }
        if (todo.parent) {
            const p = this.todos.find(t => t.id === todo.parent);
            if (p) {
                p.subtasks = p.subtasks.filter(sid => sid !== id);
                p.updatedAt = new Date().toISOString();
            }
        }
        this.todos = this.todos.filter(t => t.id !== id);
        this.currentOrder = this.currentOrder.filter(x => x !== id);
        this.saveToLocalStorage();
        this.saveOrderToLocalStorage();
        this.notify("todoDeleted", { id, todo });
    }
    toggleTodoStatus(id) {
        const t = this.todos.find(x => x.id === id);
        if (!t) return;
        t.completed = !t.completed;
        t.status = t.completed ? "completed" : "pending";
        t.updatedAt = new Date().toISOString();
        if (t.subtasks && t.subtasks.length) {
            t.subtasks.forEach(sid => {
                const s = this.todos.find(x => x.id === sid);
                if (s) {
                    s.completed = t.completed;
                    s.status = t.completed ? "completed" : "pending";
                    s.updatedAt = new Date().toISOString();
                }
            });
        }
        if (t.parent) {
            const p = this.todos.find(x => x.id === t.parent);
            if (p) {
                const all = p.subtasks.every(sid => { const s = this.todos.find(x => x.id === sid); return s ? s.completed : false; });
                if (all && p.subtasks.length > 0) {
                    p.completed = true;
                    p.status = "completed";
                } else if (!t.completed) {
                    p.completed = false;
                    p.status = "pending";
                }
                p.updatedAt = new Date().toISOString();
            }
        }
        this.saveToLocalStorage();
        this.notify("todoStatusChanged", t);
    }
    toggleExpanded(id) {
        const t = this.todos.find(x => x.id === id);
        if (t && t.subtasks.length > 0) {
            t.isExpanded = !t.isExpanded;
            t.updatedAt = new Date().toISOString();
            this.saveToLocalStorage();
            this.notify("todoExpansionChanged", t);
        }
    }
    clearAllTodos() {
        if (this.todos.length > 0) {
            const deleted = [...this.todos];
            this.todos = [];
            this.currentOrder = [];
            this.saveToLocalStorage();
            this.saveOrderToLocalStorage();
            this.notify("allTodosCleared", { deletedTodos: deleted });
        }
    }
    reorderTodos(newOrder) {
        this.currentOrder = newOrder;
        this.saveOrderToLocalStorage();
        this.notify("todosReordered", { newOrder });
    }

    filterTodos(status, searchQuery = "") {
        let filtered = [];
        if (status === "all") filtered = this.todos;
        else if (status === "pending") filtered = this.todos.filter(t => !t.completed);
        else if (status === "completed") filtered = this.todos.filter(t => t.completed);
        if (searchQuery.trim()) {
            const q = searchQuery.toLowerCase().trim();
            filtered = filtered.filter(t => t.originalTask.toLowerCase().includes(q) || t.dueDate.toLowerCase().includes(q));
        }
        return this.applySortOrder(filtered);
    }
    applySortOrder(todos) {
        if (this.currentOrder.length === 0) return todos;
        const ordered = [];
        const unordered = [];
        todos.forEach(t => {
            const idx = this.currentOrder.indexOf(t.id);
            if (idx !== -1) ordered[idx] = t;
            else unordered.push(t);
        });
        return ordered.filter(Boolean).concat(unordered);
    }
    getStatistics() { const total = this.todos.filter(t => !t.parent).length; const completed = this.todos.filter(t => !t.parent && t.completed).length; const pending = total - completed; const completionPercentage = total > 0 ? Math.round((completed / total) * 100) : 0; return { total, completed, pending, completionPercentage, totalIncludingSubtasks: this.todos.length, completedIncludingSubtasks: this.todos.filter(t => t.completed).length }; }
    searchTodos(q) { if (!q.trim()) return this.todos; const s = q.toLowerCase().trim(); return this.todos.filter(t => t.originalTask.toLowerCase().includes(s) || t.dueDate.toLowerCase().includes(s)); }
    getRandomId() { return Math.random().toString(36).substring(2, 15) + Math.random().toString(36).substring(2, 15); }
    saveToLocalStorage() { try { localStorage.setItem("todos", JSON.stringify(this.todos)); } catch (e) { console.error(e); } }
    saveOrderToLocalStorage() { try { localStorage.setItem("todoOrder", JSON.stringify(this.currentOrder)); } catch (e) { console.error(e); } }
}

class UIManager {
    constructor(todoManager, todoItemFormatter) {
        this.todoManager = todoManager;
        this.todoItemFormatter = todoItemFormatter;
        this.currentFilter = "all";
        this.currentSearchQuery = "";
        this.draggedElement = null;
        this.isEditing = false;
        this.editingId = null;
        this.initializeElements();
        this.setupEventListeners();
        this.showAllTodos();
        this.updateProgressDisplay();
        this.todoManager.subscribe(this);
    }
    initializeElements() {
        this.taskInput = document.querySelector("input[type='text']");
        this.dateInput = document.querySelector(".schedule-date");
        this.addBtn = document.querySelector(".add-task-button");
        this.todosListBody = document.querySelector(".todos-list-body");
        this.alertMessage = document.querySelector(".alert-message");
        this.deleteAllBtn = document.querySelector(".delete-all-btn");
        this.searchInput = document.querySelector(".search-input");
        this.progressContainer = document.querySelector(".progress-container");
    }
    todoAdded() {
        this.updateProgressDisplay();
        this.refreshDisplay();
    }
    todoUpdated() {
        this.updateProgressDisplay();
        this.refreshDisplay();
    }
    todoDeleted() {
        this.updateProgressDisplay();
        this.refreshDisplay();
    }
    todoStatusChanged() {
        this.updateProgressDisplay();
        this.refreshDisplay();
    }
    todoExpansionChanged() { this.refreshDisplay(); }
    allTodosCleared() {
        this.updateProgressDisplay();
        this.refreshDisplay();
    }
    todosReordered() { this.refreshDisplay(); }

    setupEventListeners() {
        this.addBtn.addEventListener("click", () => { this.handleAddTodo(); });
        this.taskInput.addEventListener("keyup", (e) => { if (e.keyCode === 13 && this.taskInput.value.length > 0) { this.handleAddTodo(); } });
        if (this.searchInput) {
            this.searchInput.addEventListener("input", (e) => { this.handleSearch(e.target.value); });
            document.addEventListener("keydown", (e) => {
                if (e.ctrlKey && e.key === "f") {
                    e.preventDefault();
                    this.searchInput.focus();
                }
                if (e.key === "Escape" && this.searchInput === document.activeElement) {
                    this.searchInput.value = "";
                    this.handleSearch("");
                    this.searchInput.blur();
                }
            });
        }
        if (this.deleteAllBtn) { this.deleteAllBtn.addEventListener("click", () => { this.showDeleteAllConfirmation(); }); }
        const helpBtn = document.querySelector(".help-btn");
        const helpModal = document.getElementById("help-modal");
        const closeHelpModal = document.querySelector(".close-help-modal");
        if (helpBtn && helpModal) { helpBtn.addEventListener("click", () => { helpModal.classList.add("modal-open"); }); }
        if (closeHelpModal && helpModal) {
            closeHelpModal.addEventListener("click", () => { helpModal.classList.remove("modal-open"); });
            helpModal.addEventListener("click", (e) => { if (e.target === helpModal) { helpModal.classList.remove("modal-open"); } });
        }
        // New UI controls
        this.prioritySelect = document.querySelector(".priority-select");
        this.sortSelect = document.querySelector(".sort-select");
        this.darkModeToggle = document.querySelector(".dark-mode-toggle");
        this.clearCompletedBtn = document.querySelector(".clear-completed-btn");
        if (this.clearCompletedBtn) this.clearCompletedBtn.addEventListener("click", () => this.handleClearCompleted());
        if (this.sortSelect) this.sortSelect.addEventListener("change", () => { this.currentSort = this.sortSelect.value || "none";
            this.refreshDisplay(); });
        if (this.darkModeToggle) this.darkModeToggle.addEventListener("click", () => { const html = document.documentElement; const next = (html.getAttribute("data-theme") === "dark") ? "light" : "dark";
            html.setAttribute("data-theme", next); try { localStorage.setItem("theme", next); } catch (_) {} });

        const filterButtons = document.querySelectorAll(".quick-filters [data-filter], .search-filter-section [data-filter]");
        filterButtons.forEach((button) => {
            button.addEventListener("click", (e) => {
                e.preventDefault();
                const status = button.getAttribute("data-filter") || "all";
                this.handleFilterTodos(status);
            });
        });
        this.setupDragAndDrop();
    }
    setupDragAndDrop() {
        if (!this.todosListBody) return;
        this.todosListBody.addEventListener("dragstart", (e) => {
            if (e.target.closest(".todo-item")) {
                this.draggedElement = e.target.closest(".todo-item");
                e.dataTransfer.effectAllowed = "move";
                e.dataTransfer.setData("text/html", this.draggedElement.outerHTML);
                this.draggedElement.classList.add("dragging");
            }
        });
        this.todosListBody.addEventListener("dragover", (e) => {
            e.preventDefault();
            e.dataTransfer.dropEffect = "move";
            const after = this.getDragAfterElement(e.clientY);
            if (after == null) { this.todosListBody.appendChild(this.draggedElement); } else { this.todosListBody.insertBefore(this.draggedElement, after); }
        });
        this.todosListBody.addEventListener("dragend", () => {
            if (this.draggedElement) {
                this.draggedElement.classList.remove("dragging");
                this.updateTodoOrder();
                this.draggedElement = null;
            }
        });
    }
    getDragAfterElement(y) { const els = [...this.todosListBody.querySelectorAll(".todo-item:not(.dragging)")]; return els.reduce((closest, child) => { const box = child.getBoundingClientRect(); const offset = y - box.top - box.height / 2; if (offset < 0 && offset > closest.offset) { return { offset, element: child }; } else { return closest; } }, { offset: Number.NEGATIVE_INFINITY }).element; }
    updateTodoOrder() {
        const items = [...this.todosListBody.querySelectorAll(".todo-item")];
        const newOrder = items.map(i => i.getAttribute("data-id"));
        this.todoManager.reorderTodos(newOrder);
    }
    handleSearch(query) {
        this.currentSearchQuery = query;
        this.refreshDisplay();
        if (query.trim()) this.highlightSearchResults(query);
    }
    highlightSearchResults(query) {
        const todos = this.todosListBody.querySelectorAll(".todo-item");
        todos.forEach(el => {
            const taskCell = el.querySelector("td:first-child");
            if (taskCell) {
                const original = taskCell.getAttribute("data-original") || taskCell.textContent;
                if (!taskCell.getAttribute("data-original")) taskCell.setAttribute("data-original", original);
                const safe = query.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
                const regex = new RegExp('(' + safe + ')', 'gi');
                taskCell.innerHTML = original.replace(regex, '<mark class="bg-yellow-200 text-black">$1</mark>');
            }
        });
    }
    handleAddTodo() {
        const task = this.taskInput.value.trim();
        const dueDate = this.dateInput.value;
        const priority = this.prioritySelect ? parseInt(this.prioritySelect.value, 10) : 0;
        const parentId = this.taskInput.getAttribute("data-parent-id");
        if (task === "") { this.showAlertMessage("Please enter a task", "error"); return; }
        try {
            if (this.isEditing && this.editingId) {
                this.todoManager.editTodo(this.editingId, task);
                this.showAlertMessage("Task updated successfully", "success");
                this.resetEditMode();
            } else {
                this.todoManager.addTodo(task, dueDate, parentId, priority);
                this.showAlertMessage(parentId ? "Subtask added successfully" : "Task added successfully", "success");
            }
            this.clearInputs();
        } catch (e) {
            this.showAlertMessage("Error processing task", "error");
            console.error(e);
        }
    }
    clearInputs() {
        this.taskInput.value = "";
        this.dateInput.value = "";
        this.taskInput.removeAttribute("data-parent-id");
        this.taskInput.placeholder = "Add a todo . . .";
    }
    resetEditMode() {
        this.isEditing = false;
        this.editingId = null;
        this.addBtn.innerHTML = "<i class='bx bx-plus bx-sm'></i>";
        this.taskInput.placeholder = "Add a todo . . .";
    }
    showDeleteAllConfirmation() {
        if (this.todoManager.todos.length === 0) { this.showAlertMessage("No tasks to delete", "info"); return; }
        this.showCustomModal("Delete All Tasks", "Are you sure you want to delete all " + this.todoManager.todos.length + " tasks? This action cannot be undone.", [{ text: "Cancel", class: "btn-ghost", action: () => this.hideCustomModal() }, {
            text: "Delete All",
            class: "btn-error",
            action: () => {
                this.handleClearAllTodos();
                this.hideCustomModal();
            }
        }]);
    }
    showCustomModal(title, message, buttons) {
        const modal = document.createElement("div");
        modal.className = "modal modal-open";
        const buttonsHtml = buttons
            .map((btn, i) => '<button class="btn ' + btn.class + '" data-action="' + i + '">' + btn.text + '</button>')
            .join("");
        modal.innerHTML = '<div class="modal-box"><h3 class="font-bold text-lg">' + title + '</h3><p class="py-4">' + message + '</p><div class="modal-action">' + buttonsHtml + '</div></div>';
        document.body.appendChild(modal);
        buttons.forEach((btn, i) => {
            const b = modal.querySelector('[data-action="' + i + '"]');
            b.addEventListener("click", btn.action);
        });
        modal.addEventListener("click", (e) => { if (e.target === modal) { this.hideCustomModal(modal); } });
        this.currentModal = modal;
    }
    hideCustomModal(modal = this.currentModal) {
        if (modal && modal.parentNode) { modal.parentNode.removeChild(modal); }
        this.currentModal = null;
    }
    handleClearAllTodos() {
        try {
            this.todoManager.clearAllTodos();
            this.showAlertMessage("All tasks cleared successfully", "success");
        } catch (e) {
            this.showAlertMessage("Error clearing tasks", "error");
            console.error(e);
        }
    }
    showAllTodos() {
        this.currentFilter = "all";
        this.refreshDisplay();
    }
    refreshDisplay() {
        let todos = this.todoManager.filterTodos(this.currentFilter, this.currentSearchQuery);
        if (this.currentSort && this.currentSort !== "none") { todos = this.getSortedTodos(todos, this.currentSort); }
        this.displayTodos(todos);
        this.updateProgressDisplay();
    }
    getSortedTodos(todos, sort) { const arr = [...todos]; if (sort === "alpha") arr.sort((a, b) => a.originalTask.localeCompare(b.originalTask));
        else if (sort === "date") arr.sort((a, b) => { const da = (a.dueDate && a.dueDate !== "No due date") ? a.dueDate : "9999-12-31"; const db = (b.dueDate && b.dueDate !== "No due date") ? b.dueDate : "9999-12-31"; return da.localeCompare(db); });
        else if (sort === "priority") arr.sort((a, b) => (b.priority || 0) - (a.priority || 0)); return arr; }
    displayTodos(todos) {
        if (!this.todosListBody) return;
        this.todosListBody.innerHTML = "";
        if (todos.length === 0) {
            const message = this.currentSearchQuery ? ('No tasks found matching "' + this.currentSearchQuery + '"') : "No tasks found";
            this.todosListBody.innerHTML = '<tr><td colspan="4" class="text-center py-8">' + message + '</td></tr>';
            return;
        }
        const parents = todos.filter(t => !t.parent);
        parents.forEach(todo => { this.renderTodoItem(todo, 0); if (todo.isExpanded && todo.subtasks && todo.subtasks.length) { todo.subtasks.forEach(id => { const s = this.todoManager.todos.find(t => t.id === id); if (s && todos.includes(s)) this.renderTodoItem(s, 1); }); } });
    }
    renderTodoItem(todo, indentLevel = 0) {
        const hasSub = (todo.subtasks && todo.subtasks.length > 0);
        const isExpanded = todo.isExpanded;
        const indentClass = indentLevel > 0 ? ('ml-' + (indentLevel * 6)) : "";
        const taskDisplay = this.todoItemFormatter.formatTaskForDisplay(this.todoItemFormatter.formatTask(todo.originalTask, false));
        const row = document.createElement("tr");
        row.className = 'todo-item ' + (todo.completed ? "opacity-60" : "") + ' ' + (indentLevel > 0 ? "subtask" : "");
        row.setAttribute("data-id", todo.id);
        row.draggable = indentLevel === 0;

        const expandBtnHtml = hasSub ?
            ('<button class="btn btn-ghost btn-xs mr-2 expand-btn" data-id="' + todo.id + '"><i class="bx ' + (isExpanded ? 'bx-chevron-down' : 'bx-chevron-right') + '"></i></button>') :
            (indentLevel > 0 ? '<div class="w-6"></div>' : '');

        const subtasksBadgeHtml = hasSub ? ('<span class="badge badge-sm ml-2">' + todo.subtasks.length + '</span>') : '';
        const addSubtaskBtnHtml = indentLevel === 0 ?
            ('<button class="btn btn-info btn-xs add-subtask-btn" data-id="' + todo.id + '" title="Add Subtask"><i class="bx bx-plus"></i></button>') :
            '';

        var toggleTitle = todo.completed ? 'Mark Incomplete' : 'Mark Complete';
        var statusBadge = '<div class="badge ' + (todo.completed ? 'badge-success' : 'badge-warning') + '">' + this.todoItemFormatter.formatStatus(todo.completed) + '</div>';
        row.innerHTML = '' +
            '<td class="' + indentClass + '">' +
            '    <div class="flex items-center">' +
            expandBtnHtml +
            '        <span class="' + (todo.completed ? 'line-through' : '') + '" data-original="' + todo.originalTask + '">' + taskDisplay + '</span>' +
            subtasksBadgeHtml +
            '    </div>' +
            '</td>' +
            '<td>' + this.todoItemFormatter.formatDueDate(todo.dueDate) + '</td>' +
            '<td>' + statusBadge + '</td>' +
            '<td>' +
            '  <div class="flex gap-1">' +
            addSubtaskBtnHtml +
            '    <button class="btn btn-warning btn-xs edit-btn" data-id="' + todo.id + '" title="Edit">' +
            '        <i class="bx bx-edit-alt"></i>' +
            '    </button>' +
            '    <button class="btn btn-success btn-xs toggle-btn" data-id="' + todo.id + '" title="' + toggleTitle + '">' +
            '        <i class="bx ' + (todo.completed ? 'bx-x' : 'bx-check') + '"></i>' +
            '    </button>' +
            '    <button class="btn btn-error btn-xs delete-btn" data-id="' + todo.id + '" title="Delete">' +
            '        <i class="bx bx-trash"></i>' +
            '    </button>' +
            '  </div>' +
            '</td>';

        this.todosListBody.appendChild(row);
        this.addRowEventListeners(row, todo);
    }
    addRowEventListeners(row, todo) { const expandBtn = row.querySelector(".expand-btn"); const addSubtaskBtn = row.querySelector(".add-subtask-btn"); const editBtn = row.querySelector(".edit-btn"); const toggleBtn = row.querySelector(".toggle-btn"); const deleteBtn = row.querySelector(".delete-btn"); if (expandBtn) { expandBtn.addEventListener("click", () => this.handleToggleExpand(todo.id)); } if (addSubtaskBtn) { addSubtaskBtn.addEventListener("click", () => this.handleAddSubtask(todo.id)); } if (editBtn) { editBtn.addEventListener("click", () => this.handleEditTodo(todo.id)); } if (toggleBtn) { toggleBtn.addEventListener("click", () => this.handleToggleStatus(todo.id)); } if (deleteBtn) { deleteBtn.addEventListener("click", () => this.handleDeleteTodo(todo.id)); } }
    handleToggleExpand(id) { this.todoManager.toggleExpanded(id); }
    handleAddSubtask(parentId) {
        this.taskInput.setAttribute("data-parent-id", parentId);
        const p = this.todoManager.todos.find(t => t.id === parentId);
        this.taskInput.placeholder = 'Add subtask to: ' + (p ? p.originalTask : 'task');
        this.taskInput.focus();
    }
    handleEditTodo(id) {
        const t = this.todoManager.todos.find(x => x.id === id);
        if (t) {
            this.taskInput.value = t.originalTask;
            this.dateInput.value = t.dueDate !== "No due date" ? t.dueDate : "";
            this.isEditing = true;
            this.editingId = id;
            this.addBtn.innerHTML = "<i class='bx bx-check bx-sm'></i>";
            this.taskInput.placeholder = "Update task...";
            this.taskInput.focus();
        }
    }
    handleToggleStatus(id) { this.todoManager.toggleTodoStatus(id); }
    handleDeleteTodo(id) {
        const t = this.todoManager.todos.find(x => x.id === id);
        if (!t) return;
        const hasSub = (t.subtasks && t.subtasks.length > 0);
        const isSub = !!t.parent;
        let msg = 'Are you sure you want to delete this ' + (isSub ? 'subtask' : 'task') + '?';
        if (hasSub) { msg += ' This will also delete all ' + t.subtasks.length + ' subtask(s).'; }
        this.showCustomModal("Delete Task", msg, [{ text: "Cancel", class: "btn-ghost", action: () => this.hideCustomModal() }, {
            text: "Delete",
            class: "btn-error",
            action: () => {
                this.todoManager.deleteTodo(id);
                this.showAlertMessage((isSub ? 'Subtask' : 'Task') + ' deleted successfully', "success");
                this.hideCustomModal();
            }
        }]);
    }
    handleFilterTodos(status) {
        this.currentFilter = status;
        this.refreshDisplay();
        // Update active class in both filter menus if present
        document.querySelectorAll(".todos-filter li a, .search-filter-section [data-filter]").forEach(l => l.classList.remove("active"));
        const active1 = document.querySelector('.todos-filter li a[data-filter="' + status + '"]');
        const active2 = document.querySelector('.search-filter-section [data-filter="' + status + '"]');
        if (active1) active1.classList.add("active");
        if (active2) active2.classList.add("active");
    }
    updateProgressDisplay() {
        const s = this.todoManager.getStatistics();
        const bar = document.querySelector(".progress-bar");
        if (bar) {
            bar.style.width = s.completionPercentage + "%";
            bar.setAttribute("aria-valuenow", s.completionPercentage);
        }
        const total = document.querySelector(".total-counter");
        const completed = document.querySelector(".completed-counter");
        const pending = document.querySelector(".pending-counter");
        const percent = document.querySelector(".percentage-display");
        if (total) total.textContent = s.total;
        if (completed) completed.textContent = s.completed;
        if (pending) pending.textContent = s.pending;
        if (percent) percent.textContent = s.completionPercentage + "%";
    }
    showAlertMessage(message, type) {
        if (!this.alertMessage) return;
        const html = '<div class="alert alert-' + type + ' shadow-lg mb-5 w-full animate-pulse">' +
            '<div><i class="bx ' + this.getAlertIcon(type) + ' bx-sm"></i><span>' + message + '</span></div>' +
            '</div>';
        this.alertMessage.innerHTML = html;
        this.alertMessage.classList.remove("hide");
        this.alertMessage.classList.add("show");
        setTimeout(() => {
            this.alertMessage.classList.remove("show");
            this.alertMessage.classList.add("hide");
        }, 3000);
    }
    getAlertIcon(type) {
        switch (type) {
            case "success":
                return "bx-check-circle";
            case "error":
                return "bx-error-circle";
            case "warning":
                return "bx-error";
            case "info":
                return "bx-info-circle";
            default:
                return "bx-info-circle";
        }
    }
}

class ThemeSwitcher {
    constructor(themes, html) {
        this.themes = themes;
        this.html = html;
        this.init();
    }
    init() {
        const t = this.getThemeFromLocalStorage();
        if (t) { this.setTheme(t); }
        this.addThemeEventListeners();
    }
    addThemeEventListeners() {
        this.themes.forEach(theme => {
            theme.addEventListener("click", () => {
                const name = theme.getAttribute("theme");
                this.setTheme(name);
                this.saveThemeToLocalStorage(name);
            });
        });
    }
    setTheme(name) { this.html.setAttribute("data-theme", name); }
    saveThemeToLocalStorage(name) { localStorage.setItem("theme", name); }
    getThemeFromLocalStorage() { return localStorage.getItem("theme"); }
}

class TodoApp {
    constructor() {
        this.todoItemFormatter = new TodoItemFormatter();
        this.todoManager = new TodoManager(this.todoItemFormatter);
        this.uiManager = new UIManager(this.todoManager, this.todoItemFormatter);
        this.themeSwitcher = this.initializeThemeSwitcher();
        this.initialize();
    }
    initialize() {
        window.addEventListener("error", (e) => {
            console.error("Application Error:", e.error);
            this.uiManager.showAlertMessage("An unexpected error occurred", "error");
        });
        this.setupGlobalKeyboardShortcuts();
        this.loadApplicationState();
    }
    initializeThemeSwitcher() { const themes = document.querySelectorAll(".theme-item"); const html = document.querySelector("html"); return new ThemeSwitcher(themes, html); }
    setupGlobalKeyboardShortcuts() {
        document.addEventListener("keydown", (e) => {
            if ((e.ctrlKey || e.metaKey) && e.key === "n") {
                e.preventDefault();
                this.uiManager.taskInput.focus();
            }
            if ((e.ctrlKey || e.metaKey) && e.key === "a" && !e.target.matches("input, textarea")) {
                e.preventDefault();
                this.uiManager.handleFilterTodos("all");
            }
            if (e.key === "Escape") {
                this.uiManager.resetEditMode();
                this.uiManager.clearInputs();
            }
        });
    }
    loadApplicationState() {
        const lastFilter = localStorage.getItem("lastFilter") || "all";
        this.uiManager.handleFilterTodos(lastFilter);
    }
    saveApplicationState() { localStorage.setItem("lastFilter", this.uiManager.currentFilter); }
    exportTodos() { return { todos: this.todoManager.todos, statistics: this.todoManager.getStatistics(), exportDate: new Date().toISOString() }; }
    importTodos(data) {
        try {
            if (data.todos && Array.isArray(data.todos)) {
                this.todoManager.todos = data.todos;
                this.todoManager.saveToLocalStorage();
                this.uiManager.refreshDisplay();
                this.uiManager.showAlertMessage("Tasks imported successfully", "success");
            }
        } catch (e) {
            console.error("Import error:", e);
            this.uiManager.showAlertMessage("Import failed", "error");
        }
    }
    resetApplication() {
        if (confirm("This will delete all data. Are you sure?")) {
            localStorage.clear();
            location.reload();
        }
    }
    getApplicationInfo() { return { version: "2.0.0", todoCount: this.todoManager.todos.length, statistics: this.todoManager.getStatistics(), currentFilter: this.uiManager.currentFilter, theme: this.themeSwitcher.getThemeFromLocalStorage() }; }
}

let todoApp;
document.addEventListener("DOMContentLoaded", () => {
    try {
        todoApp = new TodoApp();
        if (typeof window !== "undefined") { window.todoApp = todoApp; }
        window.addEventListener("beforeunload", () => { todoApp.saveApplicationState(); });
    } catch (e) {
        console.error("Failed to initialize TodoApp:", e);
        const f = new TodoItemFormatter();
        const m = new TodoManager(f);
        window.uiManager = new UIManager(m, f);
        const themes = document.querySelectorAll(".theme-item");
        const html = document.querySelector("html");
        const themeSwitcher = new ThemeSwitcher(themes, html);
    }
});

window.filterTodos = function(status) { if (todoApp && todoApp.uiManager) { todoApp.uiManager.handleFilterTodos(status); } };