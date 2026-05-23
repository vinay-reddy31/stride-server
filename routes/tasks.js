const express = require("express");
const {
  listTasks,
  statsForUser,
  createTask,
  updateTask,
  reorderTasks,
  deleteTask,
  listComments,
  createComment,
  deleteComment,
} = require("../controllers/taskController");
const { protect } = require("../middleware/auth");

const router = express.Router();
router.use(protect);

router.get("/stats", statsForUser);
router.post("/reorder", reorderTasks);

router.route("/").get(listTasks).post(createTask);
router.route("/:id").patch(updateTask).delete(deleteTask);

router.route("/:id/comments").get(listComments).post(createComment);
router.delete("/comments/:commentId", deleteComment);

module.exports = router;
