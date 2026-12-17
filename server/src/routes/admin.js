import { Router } from "express";
import { asyncHandler } from "../utils/asyncHandler.js";
import { requireTeacher } from "../middleware/auth.js";
import { adminLimiter } from "../middleware/rateLimiters.js";
import {
  addQuestions,
  createPackage,
  deletePackage,
  getPackage,
  listPackages,
  updatePackage,
} from "../controllers/adminPackageController.js";
import { deleteQuestion, listQuestions, updateQuestion } from "../controllers/adminQuestionController.js";

const router = Router();

// Semua endpoint di sini wajib login guru.
router.use(adminLimiter, requireTeacher);

router.get("/packages", asyncHandler(listPackages));
router.post("/packages", asyncHandler(createPackage));
router.get("/packages/:packageId", asyncHandler(getPackage));
router.put("/packages/:packageId", asyncHandler(updatePackage));
router.delete("/packages/:packageId", asyncHandler(deletePackage));
router.post("/packages/:packageId/questions", asyncHandler(addQuestions));

router.get("/questions", asyncHandler(listQuestions));
router.put("/questions/:questionId", asyncHandler(updateQuestion));
router.delete("/questions/:questionId", asyncHandler(deleteQuestion));

export default router;
