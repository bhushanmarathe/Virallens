import multer from "multer";
import path from "path";
import fs from "fs";
import { randomUUID } from "crypto";

// Store uploaded PDFs in the server/uploads directory.
const uploadDirectory = path.join(process.cwd(), "uploads");

// Create the directory automatically if it doesn't exist.
if (!fs.existsSync(uploadDirectory)) {
  fs.mkdirSync(uploadDirectory, { recursive: true });
}

// Configure where and how files are stored.
const storage = multer.diskStorage({
  destination: (_req, _file, callback) => {
    callback(null, uploadDirectory);
  },

  filename: (_req, file, callback) => {
    const uniqueName = `${randomUUID()}${path.extname(file.originalname).toLowerCase()}`;
    callback(null, uniqueName);
  },
});

// Allow PDF files only.
const fileFilter: multer.Options["fileFilter"] = (_req, file, callback) => {
  const isPdf =
    file.mimetype === "application/pdf" &&
    path.extname(file.originalname).toLowerCase() === ".pdf";

  if (isPdf) {
    callback(null, true);
  } else {
    callback(new Error("Only PDF files are allowed"));
  }
};

// Configure Multer.
export const upload = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: 10 * 1024 * 1024, // 10 MB
    files: 1, // One PDF per request
  },
});
