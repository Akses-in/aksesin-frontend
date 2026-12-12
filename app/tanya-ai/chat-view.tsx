"use client";

import {
  AlertCircle,
  ArrowUpRight,
  Check,
  Compass,
  Pencil,
  Plus,
  Search,
  SendHorizontal,
  Trash2,
  X,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { AiChatMessage, AiChatSearchResult, AiChatSession } from "@/lib/ai-chat";
import {
  createSessionAction,
  deleteSessionAction,
  editMessageAction,
  getSessionDetailAction,
  renameSessionAction,
  searchSessionsAction,
  sendMessageAction,
} from "./actions";

interface ChatViewProps {
  initialSessions: AiChatSession[];
  userName: string;
}

function cleanPlainText(text: string): string {
  return text
    .replace(/^#+\s*/gm, "")
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/\*([^*]+)\*/g, "$1")
    .replace(/_{1,2}([^_]+)_{1,2}/g, "$1")
    .replace(/`([^`]+)`/g, "$1")
    .trim();
}

export function ChatView({ initialSessions, userName }: ChatViewProps) {
  const [sessions, setSessions] = useState<AiChatSession[]>(initialSessions);
  const [activeSessionId, setActiveSessionId] = useState<string | null>(
    initialSessions[0]?.id ?? null,
  );
  const [messages, setMessages] = useState<AiChatMessage[]>([]);
  const [inputMessage, setInputMessage] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [isFetchingMessages, setIsFetchingMessages] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Search State (PBI Pencarian Riwayat)
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<AiChatSearchResult[] | null>(null);
  const [isSearching, setIsSearching] = useState(false);

  // Edit Pesan Terbaru State
  const [editingMessageId, setEditingMessageId] = useState<string | null>(null);
  const [editingText, setEditingText] = useState("");

  // Modal States
  const [renameModal, setRenameModal] = useState<{
    isOpen: boolean;
    sessionId: string;
    newTitle: string;
    error?: string;
  }>({
    isOpen: false,
    sessionId: "",
    newTitle: "",
  });

  const [deleteModal, setDeleteModal] = useState<{
    isOpen: boolean;
    sessionId: string;
    title: string;
  }>({
    isOpen: false,
    sessionId: "",
    title: "",
  });

  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLTextAreaElement | null>(null);
  const skipFetchSessionIdRef = useRef<string | null>(null);

  // Auto-scroll ke pesan terbaru
  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, isLoading]);

  // Muat pesan saat activeSessionId berubah
  useEffect(() => {
    if (!activeSessionId) {
      return;
    }

    if (skipFetchSessionIdRef.current === activeSessionId) {
      skipFetchSessionIdRef.current = null;
      return;
    }

    let isMounted = true;

    Promise.resolve()
      .then(() => {
        if (isMounted) {
          setIsFetchingMessages(true);
          setErrorMessage(null);
        }
        return getSessionDetailAction(activeSessionId);
      })
      .then((res) => {
        if (!isMounted) return;
        if (res.data) {
          setMessages(res.data.messages);
        } else if (res.error) {
          setErrorMessage(res.error);
        }
      })
      .catch(() => {
        if (isMounted) setErrorMessage("Gagal memuat isi percakapan.");
      })
      .finally(() => {
        if (isMounted) setIsFetchingMessages(false);
      });

    return () => {
      isMounted = false;
    };
  }, [activeSessionId]);

  const handleSearchChange = (value: string) => {
    setSearchQuery(value);
    if (!value.trim()) {
      setSearchResults(null);
      setIsSearching(false);
    } else {
      setIsSearching(true);
    }
  };

  // Efek Pencarian Riwayat Percakapan (Sub-task 2)
  useEffect(() => {
    const q = searchQuery.trim();
    if (!q) {
      return;
    }

    let isMounted = true;

    const timer = setTimeout(async () => {
      try {
        const res = await searchSessionsAction(q);
        if (!isMounted) return;
        if (res.data) {
          setSearchResults(res.data);
        }
      } catch {
        // Abaikan error jaringan saat mengetik
      } finally {
        if (isMounted) setIsSearching(false);
      }
    }, 250);

    return () => {
      isMounted = false;
      clearTimeout(timer);
    };
  }, [searchQuery]);

  const selectSession = (sessionId: string) => {
    setEditingMessageId(null);
    setEditingText("");
    setActiveSessionId(sessionId);
  };

  // 1. Buat Percakapan Baru
  const handleNewChat = async () => {
    setErrorMessage(null);
    setEditingMessageId(null);
    setEditingText("");
    setIsLoading(true);
    try {
      const res = await createSessionAction("Percakapan Baru");
      if (res.data) {
        skipFetchSessionIdRef.current = res.data.id;
        setSessions((prev) => [res.data!, ...prev]);
        setActiveSessionId(res.data.id);
        setMessages([]);
        inputRef.current?.focus();
      } else if (res.error) {
        setErrorMessage(res.error);
      }
    } catch {
      setErrorMessage("Gagal membuat percakapan baru.");
    } finally {
      setIsLoading(false);
    }
  };

  // 2. Kirim Pertanyaan ke AI
  const handleSendMessage = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (isLoading) return;
    setErrorMessage(null);

    const trimmed = inputMessage.trim();
    if (!trimmed) {
      setErrorMessage("Pertanyaan tidak boleh kosong.");
      return;
    }

    let targetSessionId = activeSessionId;
    let optimisticId: string | null = null;
    setIsLoading(true);

    try {
      // Jika belum ada sesi yang aktif, buatkan sesi baru terlebih dahulu
      if (!targetSessionId) {
        const newSessionRes = await createSessionAction(
          trimmed.slice(0, 30) + (trimmed.length > 30 ? "..." : ""),
        );
        if (!newSessionRes.data) {
          setErrorMessage(newSessionRes.error || "Gagal membuat sesi percakapan.");
          return;
        }
        targetSessionId = newSessionRes.data.id;
        skipFetchSessionIdRef.current = targetSessionId;
        setSessions((prev) => [newSessionRes.data!, ...prev]);
        setActiveSessionId(targetSessionId);
      }

      const optimisticUserMsg: AiChatMessage = {
        id: "temp-" + Date.now(),
        sessionId: targetSessionId,
        role: "user",
        content: trimmed,
        createdAt: new Date().toISOString(),
      };
      optimisticId = optimisticUserMsg.id;

      setMessages((prev) => [...prev, optimisticUserMsg]);
      setInputMessage("");

      const res = await sendMessageAction(targetSessionId, trimmed);
      if (res.data) {
        setMessages((prev) => [
          ...prev.filter((m) => m.id !== optimisticUserMsg.id),
          res.data!.userMessage,
          res.data!.assistantMessage,
        ]);

        // Perbarui tanggal updated dan judul jika sesi pertama kali diisi
        setSessions((prev) =>
          prev.map((s) => {
            if (s.id === targetSessionId) {
              const updatedTitle =
                s.title === "Percakapan Baru"
                  ? trimmed.slice(0, 35) + (trimmed.length > 35 ? "..." : "")
                  : s.title;
              return {
                ...s,
                title: updatedTitle,
                updatedAt: new Date().toISOString(),
              };
            }
            return s;
          }),
        );
      } else {
        setErrorMessage(
          res.error ||
          "Layanan AI sedang tidak dapat dijangkau. Silakan coba sesaat lagi.",
        );
        // Hapus optimistic message jika gagal dan kembalikan teks agar mudah dikirim ulang
        setMessages((prev) => prev.filter((m) => m.id !== optimisticUserMsg.id));
        setInputMessage(trimmed);
      }
    } catch {
      setErrorMessage(
        "Layanan AI sedang tidak dapat dijangkau. Silakan coba beberapa saat lagi.",
      );
      if (optimisticId) {
        setMessages((prev) => prev.filter((m) => m.id !== optimisticId));
      }
      setInputMessage(trimmed);
    } finally {
      setIsLoading(false);
    }
  };

  // 2b. Edit & Kirim Ulang Pesan Terbaru
  const handleStartEdit = (msg: AiChatMessage) => {
    setErrorMessage(null);
    setEditingMessageId(msg.id);
    setEditingText(msg.content);
  };

  const handleCancelEdit = () => {
    setEditingMessageId(null);
    setEditingText("");
  };

  const handleEditAndResend = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!activeSessionId || !editingMessageId) return;

    const trimmed = editingText.trim();
    if (!trimmed) {
      setErrorMessage("Pertanyaan tidak boleh kosong.");
      return;
    }

    const targetMessageId = editingMessageId;
    setErrorMessage(null);
    setIsLoading(true);

    try {
      const res = await editMessageAction(activeSessionId, targetMessageId, trimmed);
      if (res.data) {
        const { userMessage, assistantMessage } = res.data;
        setMessages((prev) => {
          const idx = prev.findIndex((m) => m.id === targetMessageId);
          if (idx === -1) return prev;

          const next = [...prev];
          next[idx] = userMessage;

          const trailingAssistantIdx = next.findIndex(
            (m, i) => i > idx && m.role === "assistant",
          );
          if (trailingAssistantIdx !== -1) {
            next[trailingAssistantIdx] = assistantMessage;
          } else {
            next.push(assistantMessage);
          }
          return next;
        });

        setSessions((prev) =>
          prev.map((s) =>
            s.id === activeSessionId
              ? { ...s, updatedAt: new Date().toISOString() }
              : s,
          ),
        );
        setEditingMessageId(null);
        setEditingText("");
      } else {
        setErrorMessage(
          res.error || "Gagal memperbarui pertanyaan. Silakan coba sesaat lagi.",
        );
      }
    } catch {
      setErrorMessage(
        "Layanan sedang tidak dapat dijangkau. Silakan coba beberapa saat lagi.",
      );
    } finally {
      setIsLoading(false);
    }
  };

  // 3. Ubah Judul Percakapan
  const handleSaveRename = async () => {
    const trimmed = renameModal.newTitle.trim();
    if (!trimmed) {
      setRenameModal((prev) => ({
        ...prev,
        error: "Judul percakapan tidak boleh kosong.",
      }));
      return;
    }

    try {
      const res = await renameSessionAction(renameModal.sessionId, trimmed);
      if (res.data) {
        setSessions((prev) =>
          prev.map((s) => (s.id === renameModal.sessionId ? res.data! : s)),
        );
        setSearchResults((prev) =>
          prev
            ? prev.map((s) =>
              s.id === renameModal.sessionId ? { ...s, title: res.data!.title } : s,
            )
            : null,
        );
        setRenameModal({ isOpen: false, sessionId: "", newTitle: "" });
      } else {
        setRenameModal((prev) => ({
          ...prev,
          error: res.error || "Gagal mengubah judul.",
        }));
      }
    } catch {
      setRenameModal((prev) => ({
        ...prev,
        error: "Terjadi kesalahan saat menyimpan judul.",
      }));
    }
  };

  // 4. Hapus Percakapan
  const handleConfirmDelete = async () => {
    const sessionIdToDelete = deleteModal.sessionId;
    try {
      const res = await deleteSessionAction(sessionIdToDelete);
      if (res.success) {
        setSessions((prev) => prev.filter((s) => s.id !== sessionIdToDelete));
        setSearchResults((prev) =>
          prev ? prev.filter((s) => s.id !== sessionIdToDelete) : null,
        );
        if (activeSessionId === sessionIdToDelete) {
          const remaining = sessions.filter((s) => s.id !== sessionIdToDelete);
          const nextId = remaining[0]?.id ?? null;
          setActiveSessionId(nextId);
          setEditingMessageId(null);
          setEditingText("");
          if (!nextId) {
            setMessages([]);
          }
        }
        setDeleteModal({ isOpen: false, sessionId: "", title: "" });
      } else {
        setErrorMessage(res.error || "Gagal menghapus percakapan.");
      }
    } catch {
      setErrorMessage("Terjadi kesalahan saat menghapus percakapan.");
    }
  };

  const activeSession = sessions.find((s) => s.id === activeSessionId);
  const isFiltering = searchResults !== null;
  const displayedItems = isFiltering ? searchResults : sessions;
  const lastUserMessageId =
    [...messages].reverse().find((m) => m.role === "user")?.id ?? null;

  return (
    <div className="ai-chat-layout">
      {/* SIDEBAR: Daftar Riwayat Percakapan (Sub-task 1, 2, 3, 4) */}
      <aside className="ai-chat-sidebar" aria-label="Riwayat Percakapan">
        <div className="ai-sidebar-header">
          <h2 className="ai-sidebar-title">Riwayat Obrolan</h2>
        </div>

        {/* Kolom Pencarian Riwayat Percakapan (Sub-task 1) */}
        <div className="ai-search-wrapper">
          <span className="ai-search-icon" aria-hidden="true">
            <Search size={15} strokeWidth={1.8} />
          </span>
          <input
            type="text"
            className="ai-search-input"
            placeholder="Cari judul atau isi obrolan…"
            value={searchQuery}
            onChange={(e) => handleSearchChange(e.target.value)}
            aria-label="Kolom pencarian riwayat percakapan"
          />
          {searchQuery && (
            <button
              type="button"
              className="ai-search-clear-btn"
              onClick={() => handleSearchChange("")}
              title="Hapus pencarian"
              aria-label="Hapus kata kunci pencarian"
            >
              <X size={14} strokeWidth={2} />
            </button>
          )}
        </div>

        {isFiltering && (
          <div className="search-status-bar">
            <span>
              {isSearching ? "Mencari…" : `Hasil pencarian (${displayedItems.length})`}
            </span>
            <button
              type="button"
              onClick={() => handleSearchChange("")}
              style={{
                background: "none",
                border: "none",
                color: "#087c53",
                cursor: "pointer",
                fontSize: "12px",
                fontWeight: 600,
                padding: 0,
              }}
            >
              Tampilkan semua
            </button>
          </div>
        )}

        <button
          type="button"
          className="new-chat-btn"
          onClick={handleNewChat}
          disabled={isLoading}
        >
          <Plus size={16} strokeWidth={2} aria-hidden="true" />
          <span>Percakapan Baru</span>
        </button>

        <div className="session-list" role="list">
          {displayedItems.length === 0 ? (
            isFiltering ? (
              /* Kondisi Tidak Ada Hasil Pencarian (Sub-task 4) */
              <div
                className="empty-search-state"
                style={{ textAlign: "center", padding: "28px 12px", color: "#5e6b75" }}
              >
                <p
                  style={{
                    fontWeight: 600,
                    fontSize: "14px",
                    color: "#15202e",
                    marginBottom: "6px",
                  }}
                >
                  Tidak ada riwayat obrolan yang cocok
                </p>
                <p style={{ fontSize: "12px", margin: 0, lineHeight: 1.4 }}>
                  Tidak ditemukan percakapan dengan kata kunci &quot;{searchQuery}&quot;. Coba gunakan kata kunci atau topik lain.
                </p>
                <button
                  type="button"
                  className="btn-secondary"
                  style={{ marginTop: "12px", fontSize: "12px", padding: "6px 14px" }}
                  onClick={() => handleSearchChange("")}
                >
                  Tampilkan semua riwayat
                </button>
              </div>
            ) : (
              /* Kondisi Data Riwayat Kosong */
              <p
                className="empty-activity-title"
                style={{
                  fontSize: "13px",
                  color: "#5e6b75",
                  margin: "20px 0",
                  textAlign: "center",
                }}
              >
                Belum ada riwayat percakapan. Mulai percakapan baru untuk bertanya seputar Aksesin.
              </p>
            )
          ) : (
            displayedItems.map((session) => {
              const isActive = session.id === activeSessionId;
              const hasSnippet = "matchedSnippet" in session && session.matchedSnippet;
              return (
                <div
                  key={session.id}
                  className={`session-item ${isActive ? "active" : ""}`}
                  onClick={() => selectSession(session.id)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      selectSession(session.id);
                    }
                  }}
                >
                  <div className="session-info">
                    <span className="session-title-text" title={session.title}>
                      {session.title}
                    </span>
                    {hasSnippet && (
                      <div
                        className="session-matched-snippet"
                        title="Cuplikan kata kunci obrolan"
                      >
                        {session.matchedSnippet}
                      </div>
                    )}
                    <span className="session-date">
                      {new Date(session.updatedAt).toLocaleDateString("id-ID", {
                        day: "numeric",
                        month: "short",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </span>
                  </div>

                  <div className="session-actions" onClick={(e) => e.stopPropagation()}>
                    {/* Tombol Ubah Judul */}
                    <button
                      type="button"
                      className="action-icon-btn"
                      title="Ubah judul percakapan"
                      aria-label={`Ubah judul percakapan ${session.title}`}
                      onClick={() =>
                        setRenameModal({
                          isOpen: true,
                          sessionId: session.id,
                          newTitle: session.title,
                        })
                      }
                    >
                      <Pencil size={14} strokeWidth={1.8} />
                    </button>

                    {/* Tombol Hapus Percakapan */}
                    <button
                      type="button"
                      className="action-icon-btn delete"
                      title="Hapus percakapan secara permanen"
                      aria-label={`Hapus percakapan ${session.title}`}
                      onClick={() =>
                        setDeleteModal({
                          isOpen: true,
                          sessionId: session.id,
                          title: session.title,
                        })
                      }
                    >
                      <Trash2 size={14} strokeWidth={1.8} />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </aside>

      {/* AREA UTAMA: Pembacaan Obrolan & Form Tanya Jawab (Sub-task 1 & 2) */}
      <section className="ai-chat-main" aria-label="Area Percakapan">
        {/* Header Chat */}
        <header className="ai-chat-header">
          <div className="ai-chat-title-group">
            <h1 className="ai-chat-header-title">
              {activeSession ? activeSession.title : "Tanya Aksesin"}
            </h1>
          </div>

          {activeSession && (
            <button
              type="button"
              className="header-rename-btn"
              title="Ubah judul percakapan"
              onClick={() =>
                setRenameModal({
                  isOpen: true,
                  sessionId: activeSession.id,
                  newTitle: activeSession.title,
                })
              }
            >
              <Pencil size={13} strokeWidth={1.8} aria-hidden="true" />
              <span>Ubah judul</span>
            </button>
          )}
        </header>

        {/* Daftar Bubble Pesan */}
        <div className="messages-container" aria-live="polite">
          {errorMessage && (
            <div className="chat-error-alert" role="alert">
              <div className="chat-error-content">
                <AlertCircle size={16} strokeWidth={1.8} aria-hidden="true" />
                <span>{errorMessage}</span>
              </div>
              <button
                type="button"
                className="chat-error-close"
                onClick={() => setErrorMessage(null)}
                aria-label="Tutup pesan kesalahan"
              >
                <X size={14} strokeWidth={2} />
              </button>
            </div>
          )}

          {isFetchingMessages ? (
            <p className="loading" role="status" style={{ margin: "auto" }}>
              Memuat isi percakapan…
            </p>
          ) : messages.length === 0 ? (
            <div className="empty-chat-state">
              <div className="empty-chat-emblem" aria-hidden="true">
                <Compass size={22} strokeWidth={1.7} />
              </div>
              <h2 className="empty-chat-title">Tanya Aksesin</h2>
              <p className="empty-chat-desc">
                Tanyakan hal seputar fitur platform Aksesin dan informasi lokasi
                aksesibilitas pada peta (maps) Aksesin. Pertanyaan di luar topik
                Aksesin tidak akan dijawab.
              </p>

              <div className="prompt-suggestions">
                <button
                  type="button"
                  className="prompt-chip"
                  onClick={() => {
                    setInputMessage(
                      "Lokasi mana saja di peta Aksesin yang memiliki status Accessible untuk kursi roda?",
                    );
                    inputRef.current?.focus();
                  }}
                >
                  <span>
                    Lokasi mana saja di peta Aksesin yang berstatus Accessible untuk kursi roda?
                  </span>
                  <ArrowUpRight size={15} strokeWidth={1.8} className="prompt-chip-icon" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  className="prompt-chip"
                  onClick={() => {
                    setInputMessage(
                      "Bagaimana cara menggunakan fitur Lokasi Tersimpan, Tambah Kontribusi, dan Kartu Aksesibilitas Digital di Aksesin?",
                    );
                    inputRef.current?.focus();
                  }}
                >
                  <span>
                    Bagaimana cara menggunakan fitur Lokasi Tersimpan dan Kartu Aksesibilitas di Aksesin?
                  </span>
                  <ArrowUpRight size={15} strokeWidth={1.8} className="prompt-chip-icon" aria-hidden="true" />
                </button>
              </div>
            </div>
          ) : (
            messages.map((msg) => {
              const isUser = msg.role === "user";
              const isLatestUserMessage = isUser && msg.id === lastUserMessageId;
              const isEditingThis = editingMessageId === msg.id;

              return (
                <div
                  key={msg.id}
                  className={`message-bubble-row ${isUser ? "user" : "assistant"}`}
                >
                  {!isUser && (
                    <div className="message-avatar assistant" title="Aksesin">
                      A
                    </div>
                  )}

                  <div className={`message-bubble ${isEditingThis ? "editing" : ""}`}>
                    {isEditingThis ? (
                      <form className="edit-message-form" onSubmit={handleEditAndResend}>
                        <textarea
                          className="edit-message-textarea"
                          value={editingText}
                          onChange={(e) => setEditingText(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter" && !e.shiftKey) {
                              e.preventDefault();
                              handleEditAndResend();
                            } else if (e.key === "Escape") {
                              handleCancelEdit();
                            }
                          }}
                          disabled={isLoading}
                          aria-label="Edit pertanyaan terbaru"
                          autoFocus
                        />
                        <div className="edit-message-actions">
                          <button
                            type="button"
                            className="edit-cancel-btn"
                            onClick={handleCancelEdit}
                            disabled={isLoading}
                          >
                            Batal
                          </button>
                          <button
                            type="submit"
                            className="edit-save-btn"
                            disabled={isLoading || !editingText.trim()}
                          >
                            <Check size={13} strokeWidth={2.2} aria-hidden="true" />
                            <span>{isLoading ? "Mengirim…" : "Kirim ulang"}</span>
                          </button>
                        </div>
                      </form>
                    ) : (
                      <>
                        {isUser ? msg.content : cleanPlainText(msg.content)}
                        <div className="message-meta">
                          <span className="message-time">
                            {new Date(msg.createdAt).toLocaleTimeString("id-ID", {
                              hour: "2-digit",
                              minute: "2-digit",
                            })}
                          </span>
                          {isLatestUserMessage && !isLoading && !isFetchingMessages && (
                            <button
                              type="button"
                              className="message-edit-btn"
                              onClick={() => handleStartEdit(msg)}
                              title="Edit dan kirim ulang pertanyaan ini"
                              aria-label="Edit dan kirim ulang pertanyaan"
                            >
                              <Pencil size={11} strokeWidth={2} aria-hidden="true" />
                              <span>Edit</span>
                            </button>
                          )}
                        </div>
                      </>
                    )}
                  </div>

                  {isUser && (
                    <div className="message-avatar user" title={userName || "Pengguna"}>
                      {userName ? userName.charAt(0).toUpperCase() : "U"}
                    </div>
                  )}
                </div>
              );
            })
          )}

          {/* Animasi Mengetik Saat Memproses Jawaban */}
          {isLoading && (
            <div className="message-bubble-row assistant">
              <div className="message-avatar assistant">A</div>
              <div className="message-bubble">
                <div className="typing-indicator" aria-label="Sedang memproses jawaban">
                  <div className="typing-dot" />
                  <div className="typing-dot" />
                  <div className="typing-dot" />
                </div>
              </div>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>

        {/* Input Form Pertanyaan (Sub-task 1) */}
        <div className="chat-input-wrapper">
          <form className="chat-input-form" onSubmit={handleSendMessage}>
            <div className="chat-input-row">
              <textarea
                ref={inputRef}
                id="ai-chat-input"
                className="chat-textarea"
                placeholder="Tanyakan seputar fitur Aksesin atau lokasi peta Aksesin… (Enter untuk kirim, Shift+Enter untuk baris baru)"
                value={inputMessage}
                onFocus={() => {
                  if (editingMessageId) {
                    handleCancelEdit();
                  }
                }}
                onChange={(e) => {
                  setInputMessage(e.target.value);
                  if (errorMessage) setErrorMessage(null);
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    handleSendMessage();
                  }
                }}
                rows={1}
                disabled={isLoading}
                aria-label="Input pertanyaan"
              />

              <button
                type="submit"
                className="chat-send-btn"
                disabled={isLoading || !inputMessage.trim()}
                title="Kirim pertanyaan"
              >
                <span>{isLoading ? "Memproses…" : "Kirim"}</span>
                {!isLoading && <SendHorizontal size={15} strokeWidth={2} aria-hidden="true" />}
              </button>
            </div>
          </form>
        </div>
      </section>

      {/* MODAL 1: Ganti Judul Percakapan (Sub-task 4) */}
      {renameModal.isOpen && (
        <div className="modal-overlay" role="dialog" aria-modal="true">
          <div className="modal-dialog">
            <h3 className="modal-title">Ganti Judul Percakapan</h3>
            <p className="modal-body-text">
              Beri nama yang mudah Anda ingat untuk sesi percakapan ini.
            </p>

            {renameModal.error && (
              <p className="error" role="alert" style={{ fontSize: "13px", margin: 0 }}>
                {renameModal.error}
              </p>
            )}

            <input
              type="text"
              className="modal-input"
              value={renameModal.newTitle}
              onChange={(e) =>
                setRenameModal((prev) => ({
                  ...prev,
                  newTitle: e.target.value,
                  error: undefined,
                }))
              }
              placeholder="Masukkan judul baru…"
              maxLength={100}
              autoFocus
            />

            <div className="modal-actions">
              <button
                type="button"
                className="btn-secondary"
                onClick={() =>
                  setRenameModal({ isOpen: false, sessionId: "", newTitle: "" })
                }
              >
                Batal
              </button>
              <button
                type="button"
                className="btn-primary"
                onClick={handleSaveRename}
              >
                Simpan Judul
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 2: Konfirmasi Hapus Percakapan Permanen (Sub-task 4) */}
      {deleteModal.isOpen && (
        <div className="modal-overlay" role="dialog" aria-modal="true">
          <div className="modal-dialog">
            <h3 className="modal-title">Hapus Percakapan?</h3>
            <p className="modal-body-text">
              Apakah Anda yakin ingin menghapus percakapan <strong>&quot;{deleteModal.title}&quot;</strong> secara permanen? Riwayat obrolan ini tidak dapat dipulihkan kembali.
            </p>

            <div className="modal-actions">
              <button
                type="button"
                className="btn-secondary"
                onClick={() =>
                  setDeleteModal({ isOpen: false, sessionId: "", title: "" })
                }
              >
                Batal
              </button>
              <button
                type="button"
                className="btn-danger"
                onClick={handleConfirmDelete}
              >
                Hapus Permanen
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

