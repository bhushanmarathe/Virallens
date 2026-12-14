import { Router } from "express";
import {
  register,
  login,
  getProfile,
  logout,
} from "../controllers/auth.controller";
import { authenticate } from "../middleware/auth.middleware";

const router = Router();

router.post("/register", register);
router.post("/login", login);
router.get("/me", authenticate, getProfile);
router.post("/logout", logout);

export default router;
