const Task = require("../models/Task");
const Project = require("../models/Project");
const Comment = require("../models/Comment");
const asyncHandler = require("../utils/asyncHandler");

async function ensureProjectOwned(projectId, userId) {
  const project = await Project.findOne({ _id: projectId, createdBy: userId });
  return project;
}

function decorate(task) {
  if (!task) return task;
  const obj = task.toObject ? task.toObject() : task;
  if (obj.projectId && typeof obj.projectId === "object" && obj.projectId.key) {
    obj.key = obj.taskNumber ? `${obj.projectId.key}-${obj.taskNumber}` : null;
  }
  return obj;
}

const listTasks = asyncHandler(async (req, res) => {
  const { projectId, status, limit } = req.query;
  const filter = { createdBy: req.user._id };
  if (projectId) filter.projectId = projectId;
  if (status) filter.status = status;
  let query = Task.find(filter).sort({ order: 1, createdAt: -1 });
  if (limit) query = query.limit(parseInt(limit, 10));
  const tasks = await query.populate("projectId", "title color key");
  res.json({ tasks: tasks.map(decorate) });
});

const statsForUser = asyncHandler(async (req, res) => {
  const userId = req.user._id;
  const [taskCounts, projectCount] = await Promise.all([
    Task.aggregate([
      { $match: { createdBy: userId } },
      { $group: { _id: "$status", count: { $sum: 1 } } },
    ]),
    Project.countDocuments({ createdBy: userId }),
  ]);
  const stats = { todo: 0, in_progress: 0, done: 0, total: 0, projects: projectCount };
  for (const row of taskCounts) {
    stats[row._id] = row.count;
    stats.total += row.count;
  }
  res.json({ stats });
});

const createTask = asyncHandler(async (req, res) => {
  const { title, description, status, priority, dueDate, projectId, labels, points } = req.body;
  if (!title || !title.trim()) {
    return res.status(400).json({ message: "Title is required" });
  }
  if (!projectId) {
    return res.status(400).json({ message: "projectId is required" });
  }
  const project = await ensureProjectOwned(projectId, req.user._id);
  if (!project) return res.status(404).json({ message: "Project not found" });

  const targetStatus = status || "todo";
  const last = await Task.findOne({ projectId, status: targetStatus })
    .sort({ order: -1 })
    .select("order");
  const order = last ? last.order + 1 : 0;

  const updated = await Project.findOneAndUpdate(
    { _id: project._id },
    { $inc: { nextTaskNumber: 1 } },
    { new: true }
  );
  const taskNumber = updated.nextTaskNumber - 1;

  const task = await Task.create({
    title: title.trim(),
    description: description?.trim() || "",
    status: targetStatus,
    priority: priority || "medium",
    dueDate: dueDate || null,
    order,
    taskNumber,
    labels: Array.isArray(labels) ? labels.slice(0, 12).map((l) => String(l).trim()).filter(Boolean) : [],
    points: typeof points === "number" && points >= 0 ? points : null,
    projectId,
    createdBy: req.user._id,
  });
  const populated = await task.populate("projectId", "title color key");
  res.status(201).json({ task: decorate(populated) });
});

const updateTask = asyncHandler(async (req, res) => {
  const { title, description, status, priority, dueDate, order, labels, points } = req.body;
  const update = {};
  if (title !== undefined) update.title = title.trim();
  if (description !== undefined) update.description = description;
  if (status !== undefined) update.status = status;
  if (priority !== undefined) update.priority = priority;
  if (dueDate !== undefined) update.dueDate = dueDate || null;
  if (order !== undefined) update.order = order;
  if (labels !== undefined) {
    update.labels = Array.isArray(labels)
      ? labels.slice(0, 12).map((l) => String(l).trim()).filter(Boolean)
      : [];
  }
  if (points !== undefined) {
    update.points = points === null || points === "" ? null : Number(points);
    if (Number.isNaN(update.points)) update.points = null;
  }

  const task = await Task.findOneAndUpdate(
    { _id: req.params.id, createdBy: req.user._id },
    update,
    { new: true }
  ).populate("projectId", "title color key");
  if (!task) return res.status(404).json({ message: "Task not found" });
  res.json({ task: decorate(task) });
});

const reorderTasks = asyncHandler(async (req, res) => {
  const { items } = req.body;
  if (!Array.isArray(items)) {
    return res.status(400).json({ message: "items array required" });
  }
  const ops = items.map((it) => ({
    updateOne: {
      filter: { _id: it.id, createdBy: req.user._id },
      update: { $set: { status: it.status, order: it.order } },
    },
  }));
  if (ops.length) await Task.bulkWrite(ops);
  res.json({ ok: true });
});

const deleteTask = asyncHandler(async (req, res) => {
  const task = await Task.findOneAndDelete({
    _id: req.params.id,
    createdBy: req.user._id,
  });
  if (!task) return res.status(404).json({ message: "Task not found" });
  await Comment.deleteMany({ taskId: task._id });
  res.json({ ok: true });
});

// --- Comments ---

const listComments = asyncHandler(async (req, res) => {
  const task = await Task.findOne({ _id: req.params.id, createdBy: req.user._id });
  if (!task) return res.status(404).json({ message: "Task not found" });
  const comments = await Comment.find({ taskId: task._id }).sort({ createdAt: 1 });
  res.json({ comments });
});

const createComment = asyncHandler(async (req, res) => {
  const { body } = req.body;
  if (!body || !body.trim()) {
    return res.status(400).json({ message: "Comment body is required" });
  }
  const task = await Task.findOne({ _id: req.params.id, createdBy: req.user._id });
  if (!task) return res.status(404).json({ message: "Task not found" });
  const comment = await Comment.create({
    body: body.trim(),
    taskId: task._id,
    createdBy: req.user._id,
    authorName: req.user.name,
  });
  res.status(201).json({ comment });
});

const deleteComment = asyncHandler(async (req, res) => {
  const comment = await Comment.findOneAndDelete({
    _id: req.params.commentId,
    createdBy: req.user._id,
  });
  if (!comment) return res.status(404).json({ message: "Comment not found" });
  res.json({ ok: true });
});

module.exports = {
  listTasks,
  statsForUser,
  createTask,
  updateTask,
  reorderTasks,
  deleteTask,
  listComments,
  createComment,
  deleteComment,
};
