import { Request, Response } from "express";
import { sendMessage } from "../services/conversation.service";
import { prisma } from "../config/prisma";

export const createMessage = async (req: Request, res: Response) => {
  try {
    const { question, conversationId } = req.body;

    if (typeof question !== "string" || !question.trim()) {
      res.status(400).json({
        success: false,
        message: "A valid question is required",
      });
      return;
    }

    if (conversationId !== undefined && typeof conversationId !== "string") {
      res.status(400).json({
        success: false,
        message: "Invalid conversation ID",
      });
      return;
    }

    const result = await sendMessage({
      userId: req.userId!,
      question,
      conversationId,
    });

    res.status(200).json({
      success: true,
      data: result,
    });
  } catch (error) {
    console.error("Create message error:", error);

    const message =
      error instanceof Error ? error.message : "Failed to process message";

    const status = message === "Conversation not found" ? 404 : 500;

    res.status(status).json({
      success: false,
      message,
    });
  }
};

export const listConversations = async (req: Request, res: Response) => {
  try {
    const conversations = await prisma.conversation.findMany({
      where: {
        userId: req.userId!,
      },
      orderBy: {
        updatedAt: "desc",
      },
      select: {
        id: true,
        title: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    res.status(200).json({
      success: true,
      count: conversations.length,
      data: conversations,
    });
  } catch (error) {
    console.error("List conversations error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to retrieve conversations",
    });
  }
};

export const getConversation = async (req: Request, res: Response) => {
  try {
    const id = req.params.id;

    if (typeof id !== "string") {
      res.status(400).json({
        success: false,
        message: "Invalid conversation ID",
      });
      return;
    }

    const conversation = await prisma.conversation.findFirst({
      where: {
        id,
        userId: req.userId!,
      },
      include: {
        messages: {
          orderBy: {
            createdAt: "asc",
          },
          include: {
            sources: {
              include: {
                chunk: {
                  include: {
                    documentVersion: {
                      include: {
                        document: {
                          select: {
                            id: true,
                            title: true,
                            originalName: true,
                          },
                        },
                      },
                    },
                  },
                },
              },
            },
          },
        },
      },
    });

    if (!conversation) {
      res.status(404).json({
        success: false,
        message: "Conversation not found",
      });
      return;
    }

    res.status(200).json({
      success: true,
      data: conversation,
    });
  } catch (error) {
    console.error("Get conversation error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to retrieve conversation",
    });
  }
};
