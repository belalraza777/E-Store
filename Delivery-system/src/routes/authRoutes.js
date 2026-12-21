import express from "express";
import { adminLogin, boyLogin } from "../controllers/authController.js";

const router = express.Router();

router.post("/admin/login", adminLogin);
router.post("/login", boyLogin);

export default router;
