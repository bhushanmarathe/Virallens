export interface TextChunk {
  chunkIndex: number;
  content: string;
  pageNumber: number;
  tokenCount: number;
}

const CHUNK_SIZE = 500;
const CHUNK_OVERLAP = 50;

// Approximate token count: 1 token ≈ 4 characters.
const CHARS_PER_TOKEN = 4;

export const chunkText = (
  pages: { num: number; text: string }[],
): TextChunk[] => {
  const chunks: TextChunk[] = [];

  const chunkSize = CHUNK_SIZE * CHARS_PER_TOKEN;
  const overlap = CHUNK_OVERLAP * CHARS_PER_TOKEN;
  const step = chunkSize - overlap;

  for (const page of pages) {
    const text = page.text.replace(/\s+/g, " ").trim();

    if (!text) {
      continue;
    }

    let start = 0;

    while (start < text.length) {
      const content = text.slice(start, start + chunkSize).trim();

      if (content) {
        chunks.push({
          chunkIndex: chunks.length,
          content,
          pageNumber: page.num,
          tokenCount: Math.ceil(content.length / CHARS_PER_TOKEN),
        });
      }

      if (start + chunkSize >= text.length) {
        break;
      }

      start += step;
    }
  }

  return chunks;
};
