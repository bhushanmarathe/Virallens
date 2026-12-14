import { MessageRole } from "@prisma/client";
import { prisma } from "../config/prisma";
import { searchRelevantChunks } from "./search.service";
import { generateAnswer } from "./llm.service";

interface SendMessageInput {
  userId: string;
  question: string;
  conversationId?: string;
}

export const sendMessage = async (input: SendMessageInput) => {
  const { userId, question, conversationId } = input;

  if (!question.trim()) {
    throw new Error("Question cannot be empty");
  }

  // Verify ownership of an existing conversation.
  if (conversationId) {
    const existingConversation = await prisma.conversation.findFirst({
      where: {
        id: conversationId,
        userId,
      },
    });

    if (!existingConversation) {
      throw new Error("Conversation not found");
    }
  }

  // Search only this user's ready documents.
  const retrievedChunks = await searchRelevantChunks(userId, question, 5);

  // Build context with document and page references.
  const context = retrievedChunks
    .map(
      (chunk, index) =>
        `[Source ${index + 1}: ${chunk.originalName}, Page ${chunk.pageNumber ?? "Unknown"}]\n${chunk.content}`,
    )
    .join("\n\n");

  console.log("\n========== CONTEXT SENT TO GROQ ==========");
  console.log(context);
  console.log("========== END OF CONTEXT ==========\n");

  const answer =
    retrievedChunks.length > 0
      ? await generateAnswer(question, context)
      : "I couldn't find relevant information in your uploaded documents to answer this question.";

  // Persist the conversation, messages, and citations.
  const result = await prisma.$transaction(async (tx) => {
    const conversation = conversationId
      ? await tx.conversation.update({
          where: { id: conversationId },
          data: { updatedAt: new Date() },
        })
      : await tx.conversation.create({
          data: {
            userId,
            title: question.trim().slice(0, 100),
          },
        });

    await tx.message.create({
      data: {
        conversationId: conversation.id,
        role: MessageRole.USER,
        content: question.trim(),
      },
    });

    const assistantMessage = await tx.message.create({
      data: {
        conversationId: conversation.id,
        role: MessageRole.ASSISTANT,
        content: answer,
      },
    });

    if (retrievedChunks.length > 0) {
      await tx.messageSource.createMany({
        data: retrievedChunks.map((chunk) => ({
          messageId: assistantMessage.id,
          chunkId: chunk.chunkId,
          relevanceScore: chunk.similarity,
        })),
      });
    }

    return {
      conversationId: conversation.id,
      messageId: assistantMessage.id,
    };
  });

  return {
    conversationId: result.conversationId,
    messageId: result.messageId,
    answer,
    sources: retrievedChunks.map((chunk, index) => ({
      sourceNumber: index + 1,
      documentId: chunk.documentId,
      documentTitle: chunk.documentTitle,
      originalName: chunk.originalName,
      pageNumber: chunk.pageNumber,
      relevanceScore: chunk.similarity,
      //excerpt: chunk.content.slice(0, 300),
      excerpt: chunk.content,
    })),
  };
};
