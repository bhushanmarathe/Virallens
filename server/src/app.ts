import express from "express";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";
import cookieParser from "cookie-parser";

import authRoutes from "./routes/auth.routes";
import documentRoutes from "./routes/document.routes";
import { uploadErrorHandler } from "./middleware/upload-error.middleware";

import conversationRoutes from "./routes/conversation.routes";

const app = express();

app.use(helmet());

app.use(
  cors({
    origin: process.env.CLIENT_URL || "http://localhost:3000",
    credentials: true,
  }),
);

app.use(express.json({ limit: "1mb" }));
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());
app.use(morgan("dev"));

app.get("/api/health", (_req, res) => {
  res.status(200).json({
    success: true,
    message: "ViralLens API is running",
  });
});

app.use("/api/auth", authRoutes);

// Document routes must come AFTER cookieParser().
app.use("/api/documents", documentRoutes);
app.use("/api/conversations", conversationRoutes);

// Error handler must come after routes.
app.use(uploadErrorHandler);

export default app;
