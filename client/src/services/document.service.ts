const API_URL = process.env.NEXT_PUBLIC_API_URL;

if (!API_URL) {
  throw new Error("NEXT_PUBLIC_API_URL is not configured");
}

export interface DocumentItem {
  id: string;
  title: string;
  originalName: string;
  mimeType: string;
  sizeBytes: string;
  createdAt: string;
  updatedAt: string;
  latestVersion: {
    id: string;
    version: number;
    status: string;
    pageCount: number | null;
    createdAt: string;
  } | null;
}

interface ApiResponse<T> {
  success: boolean;
  message?: string;
  data: T;
}

async function handleResponse<T>(response: Response): Promise<T> {
  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.message || "Something went wrong");
  }

  return data as T;
}

export const documentService = {
  async upload(file: File) {
    const formData = new FormData();
    formData.append("file", file);

    const response = await fetch(`${API_URL}/documents/upload`, {
      method: "POST",
      credentials: "include",
      body: formData,
    });

    return handleResponse<
      ApiResponse<{
        id: string;
        title: string;
        totalChunks: number;
        totalEmbeddings: number;
      }>
    >(response);
  },

  async getAll() {
    const response = await fetch(`${API_URL}/documents`, {
      method: "GET",
      credentials: "include",
      cache: "no-store",
    });

    const result = await handleResponse<{
      success: boolean;
      count: number;
      data: DocumentItem[];
    }>(response);

    return result.data;
  },

  async delete(id: string) {
    const response = await fetch(`${API_URL}/documents/${id}`, {
      method: "DELETE",
      credentials: "include",
    });

    return handleResponse<{ success: boolean; message: string }>(response);
  },
};
