import { Request, Response } from "express";
import fs from "fs/promises";
import { createDocument } from "../services/document.service";
import {
  getUserDocuments,
  getDocumentById,
  deleteDocument,
} from "../services/document.service";

import path from "path";
import { getDocumentForDownload } from "../services/document.service";

export const uploadDocument = async (req: Request, res: Response) => {
  const file = req.file;

  if (!file) {
    res.status(400).json({
      success: false,
      message: "Please upload a PDF file",
    });
    return;
  }

  try {
    const document = await createDocument({
      userId: req.userId!,
      originalName: file.originalname,
      mimeType: file.mimetype,
      sizeBytes: file.size,
      storageKey: file.filename,
      buffer: file.buffer ?? (await fs.readFile(file.path)),
    });

    res.status(201).json({
      success: true,
      message: "Document uploaded successfully",
      data: document,
    });
  } catch (error) {
    // Remove the uploaded file if processing or database saving fails.
    try {
      await fs.unlink(file.path);
    } catch {
      // Ignore cleanup errors.
    }

    console.error("Document upload error:", error);

    res.status(400).json({
      success: false,
      message:
        error instanceof Error ? error.message : "Failed to upload document",
    });
  }
};

export const listDocuments = async (req: Request, res: Response) => {
  try {
    const documents = await getUserDocuments(req.userId!);

    res.status(200).json({
      success: true,
      count: documents.length,
      data: documents,
    });
  } catch (error) {
    console.error("List documents error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to retrieve documents",
    });
  }
};

export const getDocumentDetails = async (req: Request, res: Response) => {
  try {
    const id = req.params.id;

    if (typeof id !== "string") {
      res.status(400).json({
        success: false,
        message: "Invalid document ID",
      });
      return;
    }

    const document = await getDocumentById(id, req.userId!);

    if (!document) {
      res.status(404).json({
        success: false,
        message: "Document not found",
      });
      return;
    }

    res.status(200).json({
      success: true,
      data: document,
    });
  } catch (error) {
    console.error("Get document details error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to retrieve document details",
    });
  }
};

export const downloadDocument = async (req: Request, res: Response) => {
  try {
    const id = req.params.id;

    if (typeof id !== "string") {
      res.status(400).json({
        success: false,
        message: "Invalid document ID",
      });
      return;
    }

    const document = await getDocumentForDownload(id, req.userId!);

    if (!document) {
      res.status(404).json({
        success: false,
        message: "Document not found",
      });
      return;
    }

    const filePath = path.join(process.cwd(), "uploads", document.storageKey);

    res.download(filePath, document.originalName, (error) => {
      if (error) {
        console.error("Document download error:", error);

        if (!res.headersSent) {
          res.status(500).json({
            success: false,
            message: "Failed to download document",
          });
        }
      }
    });
  } catch (error) {
    console.error("Download document error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to download document",
    });
  }
};

export const removeDocument = async (req: Request, res: Response) => {
  try {
    const id = req.params.id;

    if (typeof id !== "string") {
      res.status(400).json({
        success: false,
        message: "Invalid document ID",
      });
      return;
    }

    const result = await deleteDocument(id, req.userId!);

    if (!result) {
      res.status(404).json({
        success: false,
        message: "Document not found",
      });
      return;
    }

    // Delete associated PDF files from local storage.
    for (const storageKey of result.deletedFiles) {
      try {
        await fs.unlink(path.join(process.cwd(), "uploads", storageKey));
      } catch (error) {
        console.error(`Failed to delete stored file ${storageKey}:`, error);
      }
    }

    res.status(200).json({
      success: true,
      message: "Document deleted successfully",
    });
  } catch (error) {
    console.error("Delete document error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to delete document",
    });
  }
};
