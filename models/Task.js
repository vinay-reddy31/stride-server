const mongoose = require("mongoose");

const TASK_STATUS = ["todo", "in_progress", "done"];
const TASK_PRIORITY = ["low", "medium", "high"];

const taskSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 200 },
    description: { type: String, trim: true, maxlength: 2000, default: "" },
    status: { type: String, enum: TASK_STATUS, default: "todo", index: true },
    priority: { type: String, enum: TASK_PRIORITY, default: "medium" },
    dueDate: { type: Date, default: null },
    order: { type: Number, default: 0 },
    taskNumber: { type: Number, default: 0 },
    labels: { type: [String], default: [] },
    points: { type: Number, default: null, min: 0, max: 999 },
    projectId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Project",
      required: true,
      index: true,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
  },
  { timestamps: true }
);

taskSchema.index({ projectId: 1, taskNumber: 1 }, { unique: true, partialFilterExpression: { taskNumber: { $gt: 0 } } });

module.exports = mongoose.model("Task", taskSchema);
module.exports.TASK_STATUS = TASK_STATUS;
module.exports.TASK_PRIORITY = TASK_PRIORITY;
