import { Request, Response, NextFunction } from "express";
import multer from "multer";

export const uploadErrorHandler = (
  error: unknown,
  _req: Request,
  res: Response,
  next: NextFunction,
) => {
  if (error instanceof multer.MulterError) {
    let message = error.message;

    if (error.code === "LIMIT_FILE_SIZE") {
      message = "File size cannot exceed 10 MB";
    } else if (error.code === "LIMIT_UNEXPECTED_FILE") {
      message = "Only one PDF file is allowed";
    }

    res.status(400).json({ success: false, message });
    return;
  }

  if (
    error instanceof Error &&
    error.message === "Only PDF files are allowed"
  ) {
    res.status(400).json({ success: false, message: error.message });
    return;
  }

  next(error);
};
