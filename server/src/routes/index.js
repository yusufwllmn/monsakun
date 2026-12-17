import { Router } from "express";
import { asyncHandler } from "../utils/asyncHandler.js";
import { adminLimiter, answerLimiter, loginLimiter, readLimiter, startLimiter, submitLimiter } from "../middleware/rateLimiters.js";
import { getHealth } from "../controllers/healthController.js";
import { getPackages, getPackageQuestions } from "../controllers/packageController.js";
import { answerQuestion, startSession, submitSession } from "../controllers/sessionController.js";
import { login, me } from "../controllers/authController.js";
import { requireTeacher } from "../middleware/auth.js";
import adminRoutes from "./admin.js";
import { getLeaderboard } from "../controllers/leaderboardController.js";

const router = Router();

router.get("/health", asyncHandler(getHealth));
router.get("/packages", readLimiter, asyncHandler(getPackages));
router.get("/packages/:packageId/questions", readLimiter, asyncHandler(getPackageQuestions));
router.post("/sessions/start", startLimiter, asyncHandler(startSession));
router.post("/sessions/:sessionId/answer", answerLimiter, asyncHandler(answerQuestion));
router.post("/sessions/:sessionId/submit", submitLimiter, asyncHandler(submitSession));
router.get("/leaderboard", readLimiter, asyncHandler(getLeaderboard));

// ---- Guru ----
router.post("/auth/login", loginLimiter, asyncHandler(login));
router.get("/auth/me", adminLimiter, requireTeacher, asyncHandler(me));
router.use("/admin", adminRoutes);

export default router;
