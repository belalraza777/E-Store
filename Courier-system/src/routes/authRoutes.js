import express from "express";
import { login } from "../controllers/authController.js";
import loginRateLimit from "../middleware/loginRateLimit.js";

const router = express.Router();

router.post("/login", loginRateLimit, login);

export default router;
