

# Ultimate Todo List (Clean Build)

A clean, modern Todo app UI with priority, due dates, sorting, filtering, search highlighting, drag-and-drop reordering, and dark mode. Data persists in your browser via localStorage.

## 🌐 Live Demo

**👉 [View Live Demo](https://trackify-todolist.netlify.app/)**

Experience the full functionality of the Ultimate Todo List with all features working in your browser!

## Quick start

- Open `clean/index.html` in any modern browser. No build step required.
- All styles use CDN links to Tailwind CSS, DaisyUI, and Boxicons.

## Features

- Add tasks with priority (Low/Medium/High) and optional due date
- Edit, complete/incomplete, delete tasks
- Subtasks under parent tasks with expand/collapse
- Clear Completed button to remove completed tasks in one click
- Search with live highlighting
- Filters: All, Active, Completed
- Sorting: None, A → Z, By Due Date, By Priority
- Drag & drop to reorder top‑level tasks (order persists)
- Dark Mode toggle (persists)
- Fully client‑side with localStorage persistence

## Usage

1. Enter a task, choose priority, optionally set a due date, then click “Add Task”.
2. Use the pill filters (All / Active / Completed) to focus your list.
3. Use the Sort dropdown to change the list ordering.
4. Use the search box to find tasks; matches are highlighted.
5. Toggle the Dark Mode button to switch themes (remembered automatically).
6. Click a task’s edit/complete/delete buttons to manage it.
7. Drag top‑level tasks to reorder; refresh to confirm persistence.
8. Click “Clear Completed” to delete all completed tasks.

## Keyboard shortcuts

- Ctrl + N: focus the new task input
- Ctrl + F: focus search
- Ctrl + A: show all tasks
- Enter: add task (when typing in the input)
- Escape: cancel edit and clear inputs

## Project structure

- `clean/index.html` — App UI
- `clean/css/style.css` — Minimal custom styles on top of DaisyUI/Tailwind
- `clean/js/main.js` — App logic (CRUD, subtasks, filters, sort, search, DnD, theme)

## Tech stack

- Tailwind CSS + DaisyUI (via CDN)
- Boxicons (icons)
- Vanilla JavaScript

## Persistence

Stored in localStorage:
- `todos` — task data (including subtasks, priority, status)
- `todoOrder` — saved order of tasks
- `theme` — current theme (light/dark)
- `lastFilter` — last selected filter

## License and credit

MIT License. Made by [Ashish Kumar](https://github.com/ashish07kumar).
