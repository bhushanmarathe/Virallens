const API_URL = process.env.NEXT_PUBLIC_API_URL;

if (!API_URL) {
  throw new Error("NEXT_PUBLIC_API_URL is not configured");
}

export interface ConversationSource {
  sourceNumber: number;
  documentId: string;
  documentTitle: string;
  originalName: string;
  pageNumber: number | null;
  relevanceScore: number | null;
  excerpt: string;
}

export interface ChatMessageResponse {
  conversationId: string;
  messageId: string;
  answer: string;
  sources: ConversationSource[];
}

export interface ConversationHistorySource {
  relevanceScore: number | null;
  chunk: {
    content: string;
    pageNumber: number | null;
    documentVersion: {
      document: {
        id: string;
        title: string;
        originalName: string;
      };
    };
  };
}

export interface ConversationHistoryMessage {
  role: "USER" | "ASSISTANT";
  content: string;
  sources: ConversationHistorySource[];
}

export interface ConversationDetails {
  id: string;
  messages: ConversationHistoryMessage[];
}
async function handleResponse<T>(response: Response): Promise<T> {
  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.message || "Something went wrong");
  }

  return data;
}

export const conversationService = {
  async sendMessage(question: string, conversationId?: string) {
    const response = await fetch(`${API_URL}/conversations/messages`, {
      method: "POST",
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        question,
        ...(conversationId ? { conversationId } : {}),
      }),
    });

    const result = await handleResponse<{
      success: boolean;
      data: ChatMessageResponse;
    }>(response);

    return result.data;
  },

  async getAll() {
    const response = await fetch(`${API_URL}/conversations`, {
      credentials: "include",
      cache: "no-store",
    });

    return handleResponse<{
      success: boolean;
      count: number;
      data: {
        id: string;
        title: string | null;
        createdAt: string;
        updatedAt: string;
      }[];
    }>(response);
  },

  async getById(id: string) {
    const response = await fetch(`${API_URL}/conversations/${id}`, {
      credentials: "include",
      cache: "no-store",
    });

    return handleResponse<{
      success: boolean;
      data: ConversationDetails;
    }>(response);
  },
};
