import { prisma } from "../config/prisma";

const MODEL_NAME = "Xenova/all-MiniLM-L6-v2";
const EMBEDDING_DIMENSIONS = 384;
const BATCH_SIZE = 20;

// Dynamically load the ESM package.
const createExtractor = async () => {
  const { pipeline } = await import("@huggingface/transformers");
  return await pipeline("feature-extraction", MODEL_NAME);
};

type Extractor = Awaited<ReturnType<typeof createExtractor>>;

let extractor: Extractor | null = null;

// Load the model once and reuse it.
const getExtractor = async (): Promise<Extractor> => {
  if (!extractor) {
    console.log("Loading local embedding model...");
    extractor = await createExtractor();
    console.log("Local embedding model loaded.");
  }

  return extractor;
};

// Generate embeddings for multiple texts.
export const generateEmbeddings = async (
  texts: string[],
): Promise<number[][]> => {
  if (texts.length === 0) {
    return [];
  }

  if (texts.some((text) => !text.trim())) {
    throw new Error("Embedding input cannot contain empty text");
  }

  const model = await getExtractor();

  const output = await model(texts, {
    pooling: "mean",
    normalize: true,
  });

  const embeddings = output.tolist() as number[][];

  if (
    embeddings.length !== texts.length ||
    embeddings.some((embedding) => embedding.length !== EMBEDDING_DIMENSIONS)
  ) {
    throw new Error("Generated embeddings have an unexpected shape");
  }

  return embeddings;
};

// Generate an embedding for a single question.
export const generateEmbedding = async (text: string): Promise<number[]> => {
  const embeddings = await generateEmbeddings([text]);
  return embeddings[0];
};

// Generate and store embeddings for a document version.
export const storeDocumentEmbeddings = async (
  documentVersionId: string,
): Promise<number> => {
  const chunks = await prisma.documentChunk.findMany({
    where: {
      documentVersionId,
    },
    select: {
      id: true,
      content: true,
    },
    orderBy: {
      chunkIndex: "asc",
    },
  });

  if (chunks.length === 0) {
    throw new Error("No document chunks found");
  }

  let storedCount = 0;

  for (let i = 0; i < chunks.length; i += BATCH_SIZE) {
    const batch = chunks.slice(i, i + BATCH_SIZE);

    const embeddings = await generateEmbeddings(
      batch.map((chunk) => chunk.content),
    );

    await prisma.$transaction(async (tx) => {
      for (let j = 0; j < batch.length; j++) {
        const vector = `[${embeddings[j].join(",")}]`;

        await tx.$executeRaw`
          UPDATE "DocumentChunk"
          SET "embedding" = ${vector}::vector
          WHERE "id" = ${batch[j].id}::uuid
        `;
      }
    });

    storedCount += batch.length;
  }

  return storedCount;
};
