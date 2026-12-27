import express from "express";
import { adminLogin, boyLogin } from "../controllers/authController.js";
import loginRateLimit from "../middleware/loginRateLimit.js";

const router = express.Router();

router.post("/admin/login", loginRateLimit, adminLogin);
router.post("/login", loginRateLimit, boyLogin);

export default router;
