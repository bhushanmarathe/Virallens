import { Router } from "express";
import {
  uploadDocument,
  listDocuments,
  getDocumentDetails,
  downloadDocument,
  removeDocument,
} from "../controllers/document.controller";
import { authenticate } from "../middleware/auth.middleware";
import { upload } from "../config/upload";

const router = Router();

router.post("/upload", authenticate, upload.single("file"), uploadDocument);

router.get("/", authenticate, listDocuments);
router.get("/:id", authenticate, getDocumentDetails);
router.get("/:id/download", authenticate, downloadDocument);
router.delete("/:id", authenticate, removeDocument);

export default router;
