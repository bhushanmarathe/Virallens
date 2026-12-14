import { prisma } from "../config/prisma";
import { generateEmbedding } from "./embedding.service";

export interface RetrievedChunk {
  chunkId: string;
  content: string;
  pageNumber: number | null;
  documentId: string;
  documentTitle: string;
  originalName: string;
  similarity: number;
}

export const searchRelevantChunks = async (
  userId: string,
  question: string,
  limit = 10,
): Promise<RetrievedChunk[]> => {
  if (!question.trim()) {
    throw new Error("Search question cannot be empty");
  }

  // Generate an embedding for the user's question.
  const embedding = await generateEmbedding(question);
  const vector = `[${embedding.join(",")}]`;

  // Retrieve the most relevant chunks belonging to this user.
  const results = await prisma.$queryRaw<RetrievedChunk[]>`
    SELECT
      dc.id AS "chunkId",
      dc.content AS "content",
      dc."pageNumber" AS "pageNumber",
      d.id AS "documentId",
      d.title AS "documentTitle",
      d."originalName" AS "originalName",
      1 - (dc.embedding <=> ${vector}::vector) AS "similarity"
    FROM "DocumentChunk" dc
    INNER JOIN "DocumentVersion" dv
      ON dv.id = dc."documentVersionId"
    INNER JOIN "Document" d
      ON d.id = dv."documentId"
    WHERE
      d."userId" = ${userId}::uuid
      AND dv.status = 'READY'
      AND dc.embedding IS NOT NULL
    ORDER BY dc.embedding <=> ${vector}::vector
    LIMIT ${limit}
  `;
  console.log(
    "Retrieved chunks:",
    results.map((result) => ({
      page: result.pageNumber,
      similarity: Number(result.similarity).toFixed(4),
    })),
  );
  return results;
};
