# TaskFlow — Team Task Manager

A full-stack team task management application with role-based access control, built with Node.js, Express, and a clean dark-themed UI.

---

## 🚀 Live Demo

Deploy on Railway (see Deployment section below)

**Demo Credentials:**
- Admin: `admin@demo.com` / `password123`
- Member: `jane@demo.com` / `password123`

---

## ✨ Features

### Authentication
- JWT-based signup and login
- Secure password hashing with bcryptjs
- Persistent sessions via localStorage

### Project Management
- Create, edit, delete projects (Admin only)
- Color-coded project cards
- Project overview with member and task counts

### Team Management (Role-Based Access)
- **Admin**: Full control — create/delete projects, manage members, delete tasks
- **Member**: Can view projects, create tasks, update task status
- Invite members by email address
- Remove members from projects

### Task Management
- Create tasks with title, description, priority, status, due date, and assignee
- Kanban Board view (To Do / In Progress / Done columns)
- List view with status and priority filters
- Overdue task detection and highlighting
- Edit and delete tasks

### Dashboard
- Summary stats: Total Projects, Tasks, Completed, Overdue, In Progress, My Tasks
- Recent Tasks feed
- Visual status breakdown with progress bars

### My Tasks
- Filterable view of all tasks assigned to the logged-in user
- Cross-project task aggregation
- Overdue indicators

---

## 🛠️ Tech Stack

| Layer | Technology |
|-------|-----------|
| Backend | Node.js + Express.js |
| Database | NeDB (embedded NoSQL, no external DB needed) |
| Auth | JWT + bcryptjs |
| Frontend | Vanilla JS + Custom CSS (single HTML file) |
| Fonts | Syne + DM Sans (Google Fonts) |
| Deployment | Railway |

---

## 📁 Project Structure

```
taskflow/
├── server.js          # Express server + all REST APIs
├── public/
│   └── index.html     # Complete frontend (SPA)
├── data/              # NeDB database files (auto-created)
│   ├── users.db
│   ├── projects.db
│   ├── tasks.db
│   └── members.db
├── package.json
├── railway.toml
├── Procfile
└── .gitignore
```

---

## 🔌 REST API Reference

### Auth
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/signup` | Register new user |
| POST | `/api/login` | Login and get JWT token |

### Projects
| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/api/projects` | ✅ | Get all accessible projects |
| POST | `/api/projects` | ✅ | Create new project |
| PUT | `/api/projects/:id` | ✅ Admin | Update project |
| DELETE | `/api/projects/:id` | ✅ Admin | Delete project |

### Members
| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/api/projects/:id/members` | ✅ | List project members |
| POST | `/api/projects/:id/members` | ✅ Admin | Add member by email |
| DELETE | `/api/projects/:id/members/:userId` | ✅ Admin | Remove member |

### Tasks
| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/api/projects/:id/tasks` | ✅ | List project tasks |
| POST | `/api/projects/:id/tasks` | ✅ | Create task |
| PUT | `/api/tasks/:id` | ✅ | Update task |
| DELETE | `/api/tasks/:id` | ✅ Admin | Delete task |

### Dashboard
| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/api/dashboard` | ✅ | Get dashboard stats |

---

## 🚢 Deployment (Railway)

### Option 1: Deploy from GitHub (Recommended)

1. Push this repo to GitHub
2. Go to [railway.app](https://railway.app) and sign up/login
3. Click **"New Project"** → **"Deploy from GitHub repo"**
4. Select your repository
5. Railway auto-detects Node.js and deploys
6. Set environment variable: `JWT_SECRET=your-super-secret-key-here`
7. Your app is live! Copy the generated URL.

### Option 2: Railway CLI

```bash
npm install -g @railway/cli
railway login
railway init
railway up
railway open
```

### Environment Variables

| Variable | Required | Description |
|----------|----------|-------------|
| `PORT` | No | Auto-set by Railway |
| `JWT_SECRET` | Recommended | Secret key for JWT signing |

---

## 💻 Local Development

```bash
# Clone the repo
git clone <your-repo-url>
cd taskflow

# Install dependencies
npm install

# Start the server
npm start

# Open browser
open http://localhost:3000
```

---

## 🔐 Security Features

- Passwords hashed with bcrypt (10 salt rounds)
- JWT tokens expire after 7 days
- Route-level authorization checks
- Project access validated on every request
- Admin-only operations properly protected

---

## 📝 Validation Rules

- All required fields validated server-side
- Email uniqueness enforced at signup
- Duplicate member prevention
- Owner cannot be removed from their own project

---

## 🎨 UI Features

- Dark theme with purple accent colors
- Responsive design (mobile-friendly)
- Toast notifications for feedback
- Empty state illustrations
- Animated transitions
- Kanban board + list view toggle
- Color-coded priorities and statuses

---

Built with ❤️ for the Full-Stack Assignment
