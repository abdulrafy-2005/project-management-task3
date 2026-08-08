# TaskBoard — Project Management Tool
CodeAlpha Full Stack Development Internship — Task 3

A Trello/Asana-style collaborative project management tool with group projects, task boards, assignments, comments, and **real-time updates via WebSockets (Socket.io)**.

- **Backend:** Node.js + Express.js + MongoDB (Mongoose) + JWT auth + Socket.io
- **Frontend:** Plain HTML, CSS, JavaScript (no framework)

---

## 1. Features

- **Auth:** Register / Login with hashed passwords (bcrypt) and JWT sessions
- **Projects:** Create group projects, invite teammates by email
- **Task boards:** Kanban-style board with 3 columns — To Do, In Progress, Done
- **Task cards:** Title, description, assignee, due date; drag-and-drop between columns
- **Comments:** Comment on any task to communicate with teammates
- **Real-time updates (Bonus):** Powered by Socket.io — when anyone creates/moves/deletes a task, adds a comment, or joins a project, every connected member's board updates instantly, no refresh needed
- **Notifications (Bonus):** Bell icon with live unread count — notified when assigned a task, added to a project, or someone comments on your task

---

## 2. Folder Structure

```
project-mgmt/
├── backend/
│   ├── models/        User.js, Project.js, Task.js, Comment.js, Notification.js
│   ├── routes/        auth.js, projects.js, tasks.js, notifications.js
│   ├── middleware/     auth.js (JWT check)
│   ├── server.js       Express + Socket.io server
│   ├── package.json
│   └── .env.example
└── frontend/
    ├── login.html
    ├── register.html
    ├── dashboard.html   (project list + create project)
    ├── board.html        (Kanban board, task detail, comments, members)
    ├── css/style.css
    └── js/ api.js, socket.js, navbar.js
```

---

## 3. Setup Instructions

### Step 1 — MongoDB
Make sure your local MongoDB service is running (same one used for Task 1 / Task 2).

### Step 2 — Backend setup
```bash
cd backend
npm install
cp .env.example .env
```
Open `.env` and set a real `JWT_SECRET` (any long random string).

> Note: This backend runs on **port 5001** (not 5000), so it won't conflict if Task 2's backend is also running at the same time.

Start the server:
```bash
npm run dev
```
You should see:
```
MongoDB connected
Server running on http://localhost:5001
```

### Step 3 — Frontend setup
Use VS Code's **Live Server** extension:
- Right-click `frontend/register.html` → **"Open with Live Server"**

### Step 4 — Try it out
1. Register an account, log in.
2. Create a project from the dashboard.
3. Add tasks to the board, drag them between columns.
4. Click a task to open details — assign it, set a due date, add comments.
5. Click **"👥 Members"** to invite a teammate by email (they must already have an account — register a second account in an Incognito window to test).
6. With both accounts open side by side, watch tasks and comments update live on both screens — that's the WebSocket real-time layer in action.

---

## 4. API Reference

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| POST | `/api/auth/register` | — | Create account |
| POST | `/api/auth/login` | — | Log in |
| GET | `/api/auth/users?q=` | — | Search users by email (for inviting) |
| GET | `/api/projects` | ✅ | List my projects |
| POST | `/api/projects` | ✅ | Create a project |
| GET | `/api/projects/:id` | ✅ | Get project + its tasks |
| POST | `/api/projects/:id/members` | ✅ | Add a member by email (owner only) |
| DELETE | `/api/projects/:id` | ✅ | Delete project (owner only) |
| POST | `/api/tasks` | ✅ | Create a task |
| PATCH | `/api/tasks/:id` | ✅ | Update task (status/assignee/title/etc.) |
| DELETE | `/api/tasks/:id` | ✅ | Delete a task |
| GET | `/api/tasks/:id/comments` | ✅ | List comments on a task |
| POST | `/api/tasks/:id/comments` | ✅ | Add a comment |
| GET | `/api/notifications` | ✅ | List my notifications |
| PATCH | `/api/notifications/:id/read` | ✅ | Mark one as read |
| PATCH | `/api/notifications/read-all` | ✅ | Mark all as read |

### WebSocket events (Socket.io)
- `project:join` / `project:leave` — join/leave a project's real-time room
- `task:created`, `task:updated`, `task:deleted` — broadcast to everyone viewing that project
- `comment:added` — broadcast when a comment is posted
- `notification:new` — pushed directly to the relevant user

---

## 5. Submission Notes (CodeAlpha)

- Push this `project-mgmt` folder to GitHub, same process as Task 1 and Task 2.
- Don't commit `node_modules` or your real `.env` — only `.env.example` is included here on purpose.
