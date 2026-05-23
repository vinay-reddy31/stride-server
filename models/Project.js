const mongoose = require("mongoose");

const projectSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 120 },
    key: {
      type: String,
      required: true,
      uppercase: true,
      trim: true,
      maxlength: 8,
    },
    description: { type: String, trim: true, maxlength: 1000, default: "" },
    color: { type: String, default: "blue" },
    nextTaskNumber: { type: Number, default: 1 },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
  },
  { timestamps: true }
);

projectSchema.index({ createdBy: 1, key: 1 }, { unique: true });

module.exports = mongoose.model("Project", projectSchema);
