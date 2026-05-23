const Project = require("../models/Project");
const Task = require("../models/Task");
const Comment = require("../models/Comment");
const asyncHandler = require("../utils/asyncHandler");

function suggestKey(title) {
  const base = (title || "")
    .replace(/[^A-Za-z0-9 ]+/g, "")
    .trim()
    .split(/\s+/)
    .map((w) => w[0])
    .join("")
    .toUpperCase();
  if (base.length >= 2) return base.slice(0, 4);
  return (title || "TASK")
    .replace(/[^A-Za-z0-9]+/g, "")
    .toUpperCase()
    .slice(0, 4) || "TASK";
}

async function uniqueKeyForUser(userId, candidate) {
  const base = candidate.slice(0, 4);
  let key = base;
  let n = 2;
  while (await Project.exists({ createdBy: userId, key })) {
    const suffix = String(n);
    key = base.slice(0, Math.max(1, 4 - suffix.length)) + suffix;
    n++;
    if (n > 99) {
      key = base.slice(0, 2) + Math.random().toString(36).slice(2, 4).toUpperCase();
      break;
    }
  }
  return key;
}

const listProjects = asyncHandler(async (req, res) => {
  const projects = await Project.find({ createdBy: req.user._id }).sort({ createdAt: -1 });
  const ids = projects.map((p) => p._id);
  const counts = await Task.aggregate([
    { $match: { projectId: { $in: ids } } },
    { $group: { _id: { projectId: "$projectId", status: "$status" }, count: { $sum: 1 } } },
  ]);
  const countMap = {};
  for (const row of counts) {
    const pid = String(row._id.projectId);
    countMap[pid] = countMap[pid] || { todo: 0, in_progress: 0, done: 0, total: 0 };
    countMap[pid][row._id.status] = row.count;
    countMap[pid].total += row.count;
  }
  const result = projects.map((p) => ({
    ...p.toObject(),
    stats: countMap[String(p._id)] || { todo: 0, in_progress: 0, done: 0, total: 0 },
  }));
  res.json({ projects: result });
});

const getProject = asyncHandler(async (req, res) => {
  const project = await Project.findOne({ _id: req.params.id, createdBy: req.user._id });
  if (!project) return res.status(404).json({ message: "Project not found" });
  res.json({ project });
});

const createProject = asyncHandler(async (req, res) => {
  const { title, description, color, key } = req.body;
  if (!title || !title.trim()) {
    return res.status(400).json({ message: "Title is required" });
  }
  const trimmedTitle = title.trim();
  const wantedKey = (key && key.trim()) || suggestKey(trimmedTitle);
  const finalKey = await uniqueKeyForUser(req.user._id, wantedKey.toUpperCase());

  const project = await Project.create({
    title: trimmedTitle,
    key: finalKey,
    description: description?.trim() || "",
    color: color || "blue",
    createdBy: req.user._id,
  });
  res.status(201).json({ project });
});

const updateProject = asyncHandler(async (req, res) => {
  const { title, description, color } = req.body;
  const project = await Project.findOneAndUpdate(
    { _id: req.params.id, createdBy: req.user._id },
    {
      ...(title !== undefined && { title: title.trim() }),
      ...(description !== undefined && { description }),
      ...(color !== undefined && { color }),
    },
    { new: true }
  );
  if (!project) return res.status(404).json({ message: "Project not found" });
  res.json({ project });
});

const deleteProject = asyncHandler(async (req, res) => {
  const project = await Project.findOneAndDelete({
    _id: req.params.id,
    createdBy: req.user._id,
  });
  if (!project) return res.status(404).json({ message: "Project not found" });
  const tasks = await Task.find({ projectId: project._id }).select("_id");
  const taskIds = tasks.map((t) => t._id);
  await Promise.all([
    Task.deleteMany({ projectId: project._id }),
    Comment.deleteMany({ taskId: { $in: taskIds } }),
  ]);
  res.json({ ok: true });
});

module.exports = {
  listProjects,
  getProject,
  createProject,
  updateProject,
  deleteProject,
};
