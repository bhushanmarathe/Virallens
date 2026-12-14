import { PDFParse } from "pdf-parse";
import { prisma } from "../config/prisma";
import { DocumentStatus } from "@prisma/client";

import { chunkText } from "../utils/text-chunking";

import { storeDocumentEmbeddings } from "./embedding.service";

interface UploadDocumentInput {
  userId: string;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  storageKey: string;
  buffer: Buffer;
}

export const createDocument = async (input: UploadDocumentInput) => {
  const parser = new PDFParse({
    data: input.buffer,
  });

  try {
    const info = await parser.getInfo();
    const textResult = await parser.getText();

    const pageCount = info.total;
    const extractedText = textResult.text;

    if (!extractedText.trim()) {
      throw new Error("The PDF does not contain extractable text");
    }

    // Split extracted PDF text into smaller chunks.
    const chunks = chunkText(textResult.pages);

    if (chunks.length === 0) {
      throw new Error("No text chunks could be generated from the PDF");
    }

    // Create document, version, and chunks in one transaction.
    const document = await prisma.document.create({
      data: {
        userId: input.userId,
        title: input.originalName.replace(/\.pdf$/i, ""),
        originalName: input.originalName,
        mimeType: input.mimeType,
        sizeBytes: BigInt(input.sizeBytes),

        versions: {
          create: {
            version: 1,
            storageKey: input.storageKey,
            status: DocumentStatus.PROCESSING,
            pageCount,
            activatedAt: new Date(),

            chunks: {
              create: chunks.map((chunk) => ({
                chunkIndex: chunk.chunkIndex,
                content: chunk.content,
                pageNumber: chunk.pageNumber,
                tokenCount: chunk.tokenCount,
              })),
            },
          },
        },
      },
      include: {
        versions: {
          include: {
            chunks: true,
          },
        },
      },
    });

    //const createdVersion = document.versions[0];

    const createdVersion = document.versions[0];

    try {
      // Generate and store embeddings for all document chunks.
      const storedEmbeddings = await storeDocumentEmbeddings(createdVersion.id);

      // Mark the document as ready only after embeddings are stored.
      await prisma.documentVersion.update({
        where: {
          id: createdVersion.id,
        },
        data: {
          status: DocumentStatus.READY,
        },
      });

      return {
        id: document.id,
        title: document.title,
        originalName: document.originalName,
        mimeType: document.mimeType,
        sizeBytes: document.sizeBytes.toString(),
        createdAt: document.createdAt,
        version: createdVersion.version,
        pageCount,
        totalChunks: createdVersion.chunks.length,
        totalEmbeddings: storedEmbeddings,
        extractedText,
      };
    } catch (error) {
      // Remove the incomplete document if embedding generation fails.
      await prisma.document.delete({
        where: {
          id: document.id,
        },
      });

      throw error;
    }

    return {
      id: document.id,
      title: document.title,
      originalName: document.originalName,
      mimeType: document.mimeType,
      sizeBytes: document.sizeBytes.toString(),
      createdAt: document.createdAt,
      version: createdVersion.version,
      pageCount,
      totalChunks: createdVersion.chunks.length,
      extractedText,
    };
  } finally {
    await parser.destroy();
  }
};

export const getUserDocuments = async (userId: string) => {
  const documents = await prisma.document.findMany({
    where: {
      userId,
    },
    orderBy: {
      createdAt: "desc",
    },
    select: {
      id: true,
      title: true,
      originalName: true,
      mimeType: true,
      sizeBytes: true,
      createdAt: true,
      updatedAt: true,
      versions: {
        orderBy: {
          version: "desc",
        },
        take: 1,
        select: {
          id: true,
          version: true,
          status: true,
          pageCount: true,
          createdAt: true,
        },
      },
    },
  });

  return documents.map((document) => ({
    id: document.id,
    title: document.title,
    originalName: document.originalName,
    mimeType: document.mimeType,
    sizeBytes: document.sizeBytes.toString(),
    createdAt: document.createdAt,
    updatedAt: document.updatedAt,
    latestVersion: document.versions[0] ?? null,
  }));
};

export const getDocumentById = async (documentId: string, userId: string) => {
  const document = await prisma.document.findFirst({
    where: {
      id: documentId,
      userId,
    },
    include: {
      versions: {
        orderBy: {
          version: "desc",
        },
        select: {
          id: true,
          version: true,
          status: true,
          pageCount: true,
          createdAt: true,
          activatedAt: true,
        },
      },
    },
  });

  if (!document) {
    return null;
  }

  return {
    ...document,
    sizeBytes: document.sizeBytes.toString(),
  };
};

export const getDocumentForDownload = async (
  documentId: string,
  userId: string,
) => {
  const document = await prisma.document.findFirst({
    where: {
      id: documentId,
      userId,
    },
    include: {
      versions: {
        where: {
          status: DocumentStatus.READY,
        },
        orderBy: {
          version: "desc",
        },
        take: 1,
      },
    },
  });

  if (!document || document.versions.length === 0) {
    return null;
  }

  return {
    originalName: document.originalName,
    storageKey: document.versions[0].storageKey,
  };
};

export const deleteDocument = async (documentId: string, userId: string) => {
  const document = await prisma.document.findFirst({
    where: {
      id: documentId,
      userId,
    },
    include: {
      versions: {
        select: {
          storageKey: true,
        },
      },
    },
  });

  if (!document) {
    return null;
  }

  await prisma.document.delete({
    where: {
      id: documentId,
    },
  });

  return {
    deletedFiles: document.versions.map((version) => version.storageKey),
  };
};
