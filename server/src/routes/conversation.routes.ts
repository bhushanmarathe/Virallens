import { Router } from "express";
import {
  createMessage,
  listConversations,
  getConversation,
} from "../controllers/conversation.controller";
import { authenticate } from "../middleware/auth.middleware";

const router = Router();

router.use(authenticate);

router.post("/messages", createMessage);
router.get("/", listConversations);
router.get("/:id", getConversation);

export default router;
