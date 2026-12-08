import { Router } from "express";
import { asyncHandler } from "../utils/asyncHandler.js";
import { answerLimiter, readLimiter, startLimiter, submitLimiter } from "../middleware/rateLimiters.js";
import { getHealth } from "../controllers/healthController.js";
import { getQuestions } from "../controllers/questionController.js";
import { answerQuestion, startSession, submitSession } from "../controllers/sessionController.js";
import { getLeaderboard } from "../controllers/leaderboardController.js";

const router = Router();

router.get("/health", asyncHandler(getHealth));
router.get("/questions", readLimiter, asyncHandler(getQuestions));
router.post("/sessions/start", startLimiter, asyncHandler(startSession));
router.post("/sessions/:sessionId/answer", answerLimiter, asyncHandler(answerQuestion));
router.post("/sessions/:sessionId/submit", submitLimiter, asyncHandler(submitSession));
router.get("/leaderboard", readLimiter, asyncHandler(getLeaderboard));

export default router;
