"use client";

import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { useEffect, useRef, useState, FormEvent } from "react";

import ProtectedRoute from "../../components/ProtectedRoute";
import { useAuth } from "../../contexts/AuthContext";
import { documentService, DocumentItem } from "../../services/document.service";
import {
  conversationService,
  ConversationSource,
} from "../../services/conversation.service";

interface ChatMessage {
  role: "user" | "assistant";
  content: string;
  sources?: ConversationSource[];
}

interface ConversationItem {
  id: string;
  title: string | null;
  createdAt: string;
  updatedAt: string;
}

interface ConversationHistorySource {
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

interface ConversationHistoryMessage {
  role: "USER" | "ASSISTANT";
  content: string;
  sources: ConversationHistorySource[];
}

function DashboardContent() {
  const { user, logout } = useAuth();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [documents, setDocuments] = useState<DocumentItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [question, setQuestion] = useState("");
  const [sending, setSending] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [conversationId, setConversationId] = useState<string>();
  const [conversations, setConversations] = useState<ConversationItem[]>([]);

  const handleLogout = async () => {
    await logout();
    window.location.replace("/login");
  };

  const loadDocuments = async () => {
    try {
      const result = await documentService.getAll();
      setDocuments(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load documents");
    } finally {
      setLoading(false);
    }
  };

  const loadConversations = async () => {
    try {
      const result = await conversationService.getAll();
      setConversations(result.data);
    } catch (err) {
      console.error("Failed to load conversations:", err);
    }
  };

  useEffect(() => {
    let cancelled = false;

    const loadInitialData = async () => {
      try {
        const [documentsResult, conversationsResult] = await Promise.all([
          documentService.getAll(),
          conversationService.getAll(),
        ]);

        if (cancelled) return;

        setDocuments(documentsResult);
        setConversations(conversationsResult.data);
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : "Failed to load dashboard data",
          );
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    void loadInitialData();

    return () => {
      cancelled = true;
    };
  }, []);

  const handleFileChange = async (
    event: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setError("");
    setSuccess("");

    if (
      file.type !== "application/pdf" ||
      !file.name.toLowerCase().endsWith(".pdf")
    ) {
      setError("Please select a valid PDF file.");
      event.target.value = "";
      return;
    }

    if (file.size > 10 * 1024 * 1024) {
      setError("File size must not exceed 10 MB.");
      event.target.value = "";
      return;
    }

    try {
      setUploading(true);
      const result = await documentService.upload(file);

      setSuccess(
        `Document uploaded successfully! ${result.data.totalChunks} chunks processed.`,
      );

      await loadDocuments();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setUploading(false);
      event.target.value = "";
    }
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm("Are you sure you want to delete this document?")) {
      return;
    }

    try {
      await documentService.delete(id);

      setDocuments((previous) =>
        previous.filter((document) => document.id !== id),
      );

      setSuccess("Document deleted successfully.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Delete failed");
    }
  };

  const handleSendMessage = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const trimmedQuestion = question.trim();

    if (!trimmedQuestion || sending) return;

    setError("");

    setMessages((previous) => [
      ...previous,
      { role: "user", content: trimmedQuestion },
    ]);

    setQuestion("");
    setSending(true);

    try {
      const result = await conversationService.sendMessage(
        trimmedQuestion,
        conversationId,
      );

      setConversationId(result.conversationId);

      setMessages((previous) => [
        ...previous,
        {
          role: "assistant",
          content: result.answer,
          sources: result.sources,
        },
      ]);

      await loadConversations();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to send message");
    } finally {
      setSending(false);
    }
  };

  const startNewChat = () => {
    setConversationId(undefined);
    setMessages([]);
    setError("");
  };

  const openConversation = async (id: string) => {
    try {
      setError("");

      const result = await conversationService.getById(id);
      const conversation = result.data;

      setConversationId(conversation.id);

      setMessages(
        conversation.messages.map((message: ConversationHistoryMessage) => ({
          role:
            message.role === "USER"
              ? ("user" as const)
              : ("assistant" as const),
          content: message.content,
          sources: message.sources.map((source, index) => ({
            sourceNumber: index + 1,
            documentId: source.chunk.documentVersion.document.id,
            documentTitle: source.chunk.documentVersion.document.title,
            originalName: source.chunk.documentVersion.document.originalName,
            pageNumber: source.chunk.pageNumber,
            relevanceScore: source.relevanceScore,
            excerpt: source.chunk.content,
          })),
        })),
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load chat");
    }
  };

  return (
    <main className="min-h-screen bg-gray-50">
      <header className="border-b border-gray-200 bg-white px-8 py-5">
        <div className="mx-auto flex max-w-6xl items-center justify-between">
          <h1 className="text-2xl font-bold text-blue-600">ViralLens</h1>

          <div className="flex items-center gap-5">
            <span className="text-sm text-gray-600">{user?.name}</span>

            <button
              onClick={handleLogout}
              className="rounded-lg border border-gray-300 px-4 py-2 text-sm hover:bg-gray-50"
            >
              Logout
            </button>
          </div>
        </div>
      </header>

      <section className="mx-auto max-w-6xl px-8 py-12">
        <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-3xl font-bold text-gray-900">
              Welcome, {user?.name}!
            </h2>

            <p className="mt-2 text-gray-500">
              Your personal document workspace.
            </p>
          </div>

          <div>
            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf,application/pdf"
              className="hidden"
              onChange={handleFileChange}
            />

            <button
              onClick={() => fileInputRef.current?.click()}
              disabled={uploading}
              className="rounded-lg bg-blue-600 px-6 py-3 font-medium text-white hover:bg-blue-700 disabled:opacity-50"
            >
              {uploading ? "Uploading and processing..." : "Upload PDF"}
            </button>
          </div>
        </div>

        {error && (
          <div className="mt-6 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            {error}
          </div>
        )}

        {success && (
          <div className="mt-6 rounded-lg border border-green-200 bg-green-50 p-4 text-sm text-green-700">
            {success}
          </div>
        )}

        <div className="mt-10">
          <h3 className="mb-5 text-xl font-semibold text-gray-900">
            Your Documents ({documents.length})
          </h3>

          {loading ? (
            <p className="rounded-xl bg-white p-8 text-center text-gray-500">
              Loading documents...
            </p>
          ) : documents.length === 0 ? (
            <div className="rounded-xl border border-dashed bg-white p-10 text-center">
              No documents uploaded yet. Upload a PDF to get started.
            </div>
          ) : (
            <div className="grid gap-4">
              {documents.map((document) => (
                <div
                  key={document.id}
                  className="flex flex-col justify-between gap-4 rounded-xl border border-gray-200 bg-white p-5 sm:flex-row sm:items-center"
                >
                  <div>
                    <h4 className="font-semibold text-gray-900">
                      {document.originalName}
                    </h4>

                    <p className="mt-1 text-sm text-gray-500">
                      {document.latestVersion?.pageCount ?? "Unknown"} pages
                      {" · "}
                      Status: {document.latestVersion?.status ?? "Unknown"}
                    </p>
                  </div>

                  <button
                    onClick={() => handleDelete(document.id)}
                    className="rounded-lg border border-red-200 px-4 py-2 text-sm text-red-600 hover:bg-red-50"
                  >
                    Delete
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="mt-12 grid gap-6 lg:grid-cols-4">
          <aside className="rounded-xl border border-gray-200 bg-white p-5">
            <button
              onClick={startNewChat}
              className="w-full rounded-lg bg-blue-600 px-4 py-3 text-sm font-medium text-white hover:bg-blue-700"
            >
              + New Chat
            </button>

            <h3 className="mb-4 mt-6 font-semibold text-gray-900">
              Chat History
            </h3>

            <div className="space-y-2">
              {conversations.map((conversation) => (
                <button
                  key={conversation.id}
                  onClick={() => openConversation(conversation.id)}
                  className={`w-full rounded-lg p-3 text-left text-sm hover:bg-gray-100 ${
                    conversationId === conversation.id ? "bg-blue-50" : ""
                  }`}
                >
                  <span className="block truncate font-medium text-gray-800">
                    {conversation.title || "New conversation"}
                  </span>

                  <span className="text-xs text-gray-500">
                    {new Date(conversation.updatedAt).toLocaleDateString()}
                  </span>
                </button>
              ))}
            </div>
          </aside>

          <section className="flex min-h-[550px] flex-col rounded-xl border border-gray-200 bg-white lg:col-span-3">
            <div className="border-b border-gray-200 p-5">
              <h3 className="font-semibold text-gray-900">
                Chat with your documents
              </h3>

              <p className="mt-1 text-sm text-gray-500">
                Ask questions about your uploaded documents.
              </p>
            </div>

            <div className="flex-1 space-y-5 overflow-y-auto p-5">
              {messages.length === 0 && (
                <div className="py-16 text-center">
                  <h4 className="font-semibold text-gray-800">
                    How can I help you?
                  </h4>

                  <p className="mt-2 text-sm text-gray-500">
                    Ask a question based on your uploaded PDFs.
                  </p>
                </div>
              )}

              {messages.map((message, index) => (
                <div
                  key={index}
                  className={`flex ${
                    message.role === "user" ? "justify-end" : "justify-start"
                  }`}
                >
                  <div
                    className={`max-w-[85%] min-w-0 rounded-xl p-4 ${
                      message.role === "user"
                        ? "bg-blue-600 text-white"
                        : "bg-gray-100 text-gray-900"
                    }`}
                  >
                    <div
                      className={`max-w-none break-words text-sm leading-6 ${
                        message.role === "user" ? "text-white" : "text-gray-900"
                      }`}
                    >
                      <ReactMarkdown
                        remarkPlugins={[remarkGfm]}
                        components={{
                          h1: ({ children }) => (
                            <h1 className="mb-3 mt-4 text-xl font-bold">
                              {children}
                            </h1>
                          ),
                          h2: ({ children }) => (
                            <h2 className="mb-3 mt-4 text-lg font-bold">
                              {children}
                            </h2>
                          ),
                          h3: ({ children }) => (
                            <h3 className="mb-2 mt-3 text-base font-semibold">
                              {children}
                            </h3>
                          ),
                          p: ({ children }) => (
                            <p className="mb-3 leading-6 last:mb-0">
                              {children}
                            </p>
                          ),
                          ul: ({ children }) => (
                            <ul className="mb-3 ml-5 list-disc space-y-1">
                              {children}
                            </ul>
                          ),
                          ol: ({ children }) => (
                            <ol className="mb-3 ml-5 list-decimal space-y-1">
                              {children}
                            </ol>
                          ),
                          li: ({ children }) => (
                            <li className="pl-1">{children}</li>
                          ),
                          strong: ({ children }) => (
                            <strong className="font-bold">{children}</strong>
                          ),
                          blockquote: ({ children }) => (
                            <blockquote className="my-3 border-l-4 border-gray-400 pl-4 italic">
                              {children}
                            </blockquote>
                          ),
                          table: ({ children }) => (
                            <div className="my-4 w-full overflow-x-auto">
                              <table className="w-full min-w-[500px] border-collapse text-left text-sm">
                                {children}
                              </table>
                            </div>
                          ),
                          thead: ({ children }) => (
                            <thead className="bg-gray-200">{children}</thead>
                          ),
                          th: ({ children }) => (
                            <th className="border border-gray-300 p-2 font-semibold">
                              {children}
                            </th>
                          ),
                          td: ({ children }) => (
                            <td className="border border-gray-300 p-2 align-top">
                              {children}
                            </td>
                          ),
                          hr: () => <hr className="my-4 border-gray-300" />,
                          a: ({ children, href }) => (
                            <a
                              href={href}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-blue-600 underline"
                            >
                              {children}
                            </a>
                          ),
                        }}
                      >
                        {message.content.replace(/<br\s*\/?>/gi, "  \n")}
                      </ReactMarkdown>
                    </div>

                    {message.sources && message.sources.length > 0 && (
                      <div className="mt-4 border-t border-gray-300 pt-3">
                        <p className="mb-2 text-xs font-semibold">Sources</p>

                        {message.sources.map((source) => (
                          <div
                            key={`${source.sourceNumber}-${source.documentId}`}
                            className="mb-2 rounded-lg bg-white p-3 text-gray-800"
                          >
                            <p className="text-xs font-semibold">
                              [{source.sourceNumber}] {source.originalName}
                            </p>

                            <p className="mt-1 text-xs text-gray-500">
                              Page {source.pageNumber ?? "Unknown"}
                            </p>

                            <p className="mt-2 whitespace-pre-wrap break-words text-xs leading-5">
                              {source.excerpt}
                            </p>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              ))}

              {sending && (
                <p className="text-sm text-gray-500">
                  ViralLens is thinking...
                </p>
              )}
            </div>

            <form
              onSubmit={handleSendMessage}
              className="flex gap-3 border-t border-gray-200 p-4"
            >
              <input
                value={question}
                onChange={(event) => setQuestion(event.target.value)}
                placeholder="Ask something about your documents..."
                className="min-w-0 flex-1 rounded-lg border border-gray-300 px-4 py-3 text-sm text-gray-900 outline-none placeholder:text-gray-400 focus:border-blue-500"
              />

              <button
                type="submit"
                disabled={sending || !question.trim()}
                className="rounded-lg bg-blue-600 px-5 py-3 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
              >
                Send
              </button>
            </form>
          </section>
        </div>
      </section>
    </main>
  );
}

export default function DashboardPage() {
  return (
    <ProtectedRoute>
      <DashboardContent />
    </ProtectedRoute>
  );
}
