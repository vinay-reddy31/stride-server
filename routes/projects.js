const express = require("express");
const {
  listProjects,
  getProject,
  createProject,
  updateProject,
  deleteProject,
} = require("../controllers/projectController");
const { protect } = require("../middleware/auth");

const router = express.Router();
router.use(protect);

router.route("/").get(listProjects).post(createProject);
router
  .route("/:id")
  .get(getProject)
  .patch(updateProject)
  .delete(deleteProject);

module.exports = router;
