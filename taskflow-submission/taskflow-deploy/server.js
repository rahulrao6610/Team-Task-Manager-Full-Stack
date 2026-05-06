const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const cors = require('cors');
const { v4: uuidv4 } = require('uuid');
const path = require('path');
const Datastore = require('nedb-promises');

const app = express();
const PORT = process.env.PORT || 3000;
const JWT_SECRET = process.env.JWT_SECRET || 'taskflow-secret-key-2024';

// DB setup
const db = {
  users: Datastore.create({ filename: './data/users.db', autoload: true }),
  projects: Datastore.create({ filename: './data/projects.db', autoload: true }),
  tasks: Datastore.create({ filename: './data/tasks.db', autoload: true }),
  members: Datastore.create({ filename: './data/members.db', autoload: true }),
};

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// ─── Auth Middleware ───────────────────────────────────────────────────────────
const auth = async (req, res, next) => {
  const token = req.headers.authorization?.split(' ')[1];
  if (!token) return res.status(401).json({ error: 'No token' });
  try {
    req.user = jwt.verify(token, JWT_SECRET);
    next();
  } catch {
    res.status(401).json({ error: 'Invalid token' });
  }
};

// ─── Auth Routes ───────────────────────────────────────────────────────────────
app.post('/api/signup', async (req, res) => {
  try {
    const { name, email, password } = req.body;
    if (!name || !email || !password) return res.status(400).json({ error: 'All fields required' });
    const existing = await db.users.findOne({ email });
    if (existing) return res.status(400).json({ error: 'Email already registered' });
    const hashed = await bcrypt.hash(password, 10);
    const user = await db.users.insert({ id: uuidv4(), name, email, password: hashed, createdAt: new Date() });
    const token = jwt.sign({ id: user.id, name: user.name, email: user.email }, JWT_SECRET, { expiresIn: '7d' });
    res.json({ token, user: { id: user.id, name: user.name, email: user.email } });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.post('/api/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) return res.status(400).json({ error: 'All fields required' });
    const user = await db.users.findOne({ email });
    if (!user) return res.status(400).json({ error: 'Invalid credentials' });
    const valid = await bcrypt.compare(password, user.password);
    if (!valid) return res.status(400).json({ error: 'Invalid credentials' });
    const token = jwt.sign({ id: user.id, name: user.name, email: user.email }, JWT_SECRET, { expiresIn: '7d' });
    res.json({ token, user: { id: user.id, name: user.name, email: user.email } });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// ─── Users ─────────────────────────────────────────────────────────────────────
app.get('/api/users', auth, async (req, res) => {
  const users = await db.users.find({});
  res.json(users.map(u => ({ id: u.id, name: u.name, email: u.email })));
});

// ─── Projects ──────────────────────────────────────────────────────────────────
app.get('/api/projects', auth, async (req, res) => {
  try {
    const owned = await db.projects.find({ ownerId: req.user.id });
    const memberships = await db.members.find({ userId: req.user.id });
    const memberProjectIds = memberships.map(m => m.projectId);
    const memberProjects = memberProjectIds.length
      ? await db.projects.find({ id: { $in: memberProjectIds } })
      : [];
    const all = [...owned, ...memberProjects.filter(p => p.ownerId !== req.user.id)];
    // Enrich with member count and task count
    const enriched = await Promise.all(all.map(async p => {
      const members = await db.members.find({ projectId: p.id });
      const tasks = await db.tasks.find({ projectId: p.id });
      const owner = await db.users.findOne({ id: p.ownerId });
      return { ...p, memberCount: members.length + 1, taskCount: tasks.length, ownerName: owner?.name };
    }));
    res.json(enriched);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.post('/api/projects', auth, async (req, res) => {
  try {
    const { name, description, color } = req.body;
    if (!name) return res.status(400).json({ error: 'Name required' });
    const project = await db.projects.insert({
      id: uuidv4(), name, description: description || '', color: color || '#6366f1',
      ownerId: req.user.id, createdAt: new Date()
    });
    res.json(project);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.put('/api/projects/:id', auth, async (req, res) => {
  try {
    const project = await db.projects.findOne({ id: req.params.id });
    if (!project) return res.status(404).json({ error: 'Not found' });
    if (project.ownerId !== req.user.id) return res.status(403).json({ error: 'Forbidden' });
    await db.projects.update({ id: req.params.id }, { $set: req.body });
    res.json({ ...project, ...req.body });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.delete('/api/projects/:id', auth, async (req, res) => {
  try {
    const project = await db.projects.findOne({ id: req.params.id });
    if (!project) return res.status(404).json({ error: 'Not found' });
    if (project.ownerId !== req.user.id) return res.status(403).json({ error: 'Forbidden' });
    await db.projects.remove({ id: req.params.id });
    await db.tasks.remove({ projectId: req.params.id }, { multi: true });
    await db.members.remove({ projectId: req.params.id }, { multi: true });
    res.json({ success: true });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// ─── Project Members ───────────────────────────────────────────────────────────
app.get('/api/projects/:id/members', auth, async (req, res) => {
  try {
    const project = await db.projects.findOne({ id: req.params.id });
    if (!project) return res.status(404).json({ error: 'Not found' });
    const members = await db.members.find({ projectId: req.params.id });
    const enriched = await Promise.all(members.map(async m => {
      const user = await db.users.findOne({ id: m.userId });
      return { ...m, name: user?.name, email: user?.email };
    }));
    const owner = await db.users.findOne({ id: project.ownerId });
    res.json([{ userId: owner.id, name: owner.name, email: owner.email, role: 'admin' }, ...enriched]);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.post('/api/projects/:id/members', auth, async (req, res) => {
  try {
    const project = await db.projects.findOne({ id: req.params.id });
    if (!project) return res.status(404).json({ error: 'Not found' });
    if (project.ownerId !== req.user.id) return res.status(403).json({ error: 'Only admin can add members' });
    const { email, role } = req.body;
    const user = await db.users.findOne({ email });
    if (!user) return res.status(404).json({ error: 'User not found' });
    if (user.id === project.ownerId) return res.status(400).json({ error: 'Owner is already admin' });
    const existing = await db.members.findOne({ projectId: req.params.id, userId: user.id });
    if (existing) return res.status(400).json({ error: 'Already a member' });
    const member = await db.members.insert({ id: uuidv4(), projectId: req.params.id, userId: user.id, role: role || 'member', joinedAt: new Date() });
    res.json({ ...member, name: user.name, email: user.email });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.delete('/api/projects/:id/members/:userId', auth, async (req, res) => {
  try {
    const project = await db.projects.findOne({ id: req.params.id });
    if (!project) return res.status(404).json({ error: 'Not found' });
    if (project.ownerId !== req.user.id) return res.status(403).json({ error: 'Forbidden' });
    await db.members.remove({ projectId: req.params.id, userId: req.params.userId });
    res.json({ success: true });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// ─── Tasks ─────────────────────────────────────────────────────────────────────
const canAccessProject = async (userId, projectId) => {
  const project = await db.projects.findOne({ id: projectId });
  if (!project) return null;
  if (project.ownerId === userId) return { project, role: 'admin' };
  const member = await db.members.findOne({ projectId, userId });
  if (member) return { project, role: member.role };
  return null;
};

app.get('/api/projects/:id/tasks', auth, async (req, res) => {
  try {
    const access = await canAccessProject(req.user.id, req.params.id);
    if (!access) return res.status(403).json({ error: 'No access' });
    const tasks = await db.tasks.find({ projectId: req.params.id });
    const enriched = await Promise.all(tasks.map(async t => {
      const assignee = t.assigneeId ? await db.users.findOne({ id: t.assigneeId }) : null;
      return { ...t, assigneeName: assignee?.name };
    }));
    res.json(enriched);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.post('/api/projects/:id/tasks', auth, async (req, res) => {
  try {
    const access = await canAccessProject(req.user.id, req.params.id);
    if (!access) return res.status(403).json({ error: 'No access' });
    const { title, description, assigneeId, priority, dueDate, status } = req.body;
    if (!title) return res.status(400).json({ error: 'Title required' });
    const task = await db.tasks.insert({
      id: uuidv4(), projectId: req.params.id, title,
      description: description || '', assigneeId: assigneeId || null,
      priority: priority || 'medium', dueDate: dueDate || null,
      status: status || 'todo', createdBy: req.user.id, createdAt: new Date()
    });
    const assignee = task.assigneeId ? await db.users.findOne({ id: task.assigneeId }) : null;
    res.json({ ...task, assigneeName: assignee?.name });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.put('/api/tasks/:id', auth, async (req, res) => {
  try {
    const task = await db.tasks.findOne({ id: req.params.id });
    if (!task) return res.status(404).json({ error: 'Not found' });
    const access = await canAccessProject(req.user.id, task.projectId);
    if (!access) return res.status(403).json({ error: 'No access' });
    await db.tasks.update({ id: req.params.id }, { $set: req.body });
    const updated = { ...task, ...req.body };
    const assignee = updated.assigneeId ? await db.users.findOne({ id: updated.assigneeId }) : null;
    res.json({ ...updated, assigneeName: assignee?.name });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.delete('/api/tasks/:id', auth, async (req, res) => {
  try {
    const task = await db.tasks.findOne({ id: req.params.id });
    if (!task) return res.status(404).json({ error: 'Not found' });
    const access = await canAccessProject(req.user.id, task.projectId);
    if (!access || access.role !== 'admin') return res.status(403).json({ error: 'Admins only' });
    await db.tasks.remove({ id: req.params.id });
    res.json({ success: true });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// ─── Dashboard ─────────────────────────────────────────────────────────────────
app.get('/api/dashboard', auth, async (req, res) => {
  try {
    const owned = await db.projects.find({ ownerId: req.user.id });
    const memberships = await db.members.find({ userId: req.user.id });
    const memberProjectIds = memberships.map(m => m.projectId);
    const memberProjects = memberProjectIds.length ? await db.projects.find({ id: { $in: memberProjectIds } }) : [];
    const allProjects = [...owned, ...memberProjects.filter(p => p.ownerId !== req.user.id)];
    const projectIds = allProjects.map(p => p.id);
    const allTasks = projectIds.length ? await db.tasks.find({ projectId: { $in: projectIds } }) : [];
    const now = new Date();
    const overdue = allTasks.filter(t => t.dueDate && new Date(t.dueDate) < now && t.status !== 'done');
    const myTasks = allTasks.filter(t => t.assigneeId === req.user.id);
    res.json({
      totalProjects: allProjects.length,
      totalTasks: allTasks.length,
      todo: allTasks.filter(t => t.status === 'todo').length,
      inProgress: allTasks.filter(t => t.status === 'in-progress').length,
      done: allTasks.filter(t => t.status === 'done').length,
      overdue: overdue.length,
      myTasks: myTasks.length,
      recentTasks: allTasks.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)).slice(0, 5),
    });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// ─── Catch-all ─────────────────────────────────────────────────────────────────
app.get('/{*path}', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

const fs = require('fs');
if (!fs.existsSync('./data')) fs.mkdirSync('./data');

app.listen(PORT, () => console.log(`TaskFlow running on port ${PORT}`));
