"use client";

import { useEffect, useRef, useState } from "react";
import type { AiChatMessage, AiChatSearchResult, AiChatSession } from "@/lib/ai-chat";
import {
  createSessionAction,
  deleteSessionAction,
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

  // 1. Buat Percakapan Baru
  const handleNewChat = async () => {
    setErrorMessage(null);
    setIsLoading(true);
    try {
      const res = await createSessionAction("Percakapan Baru");
      if (res.data) {
        setSessions((prev) => [res.data!, ...prev]);
        setActiveSessionId(res.data.id);
        setMessages([]);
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
    setErrorMessage(null);

    const trimmed = inputMessage.trim();
    if (!trimmed) {
      setErrorMessage("Pertanyaan tidak boleh kosong.");
      return;
    }

    let targetSessionId = activeSessionId;

    // Jika belum ada sesi yang aktif, buatkan sesi baru terlebih dahulu
    if (!targetSessionId) {
      setIsLoading(true);
      const newSessionRes = await createSessionAction(
        trimmed.slice(0, 30) + (trimmed.length > 30 ? "..." : ""),
      );
      if (!newSessionRes.data) {
        setErrorMessage(newSessionRes.error || "Gagal membuat sesi percakapan.");
        setIsLoading(false);
        return;
      }
      targetSessionId = newSessionRes.data.id;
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

    setMessages((prev) => [...prev, optimisticUserMsg]);
    setInputMessage("");
    setIsLoading(true);

    try {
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
        // Hapus optimistic message jika gagal
        setMessages((prev) => prev.filter((m) => m.id !== optimisticUserMsg.id));
      }
    } catch {
      setErrorMessage(
        "Layanan AI sedang tidak dapat dijangkau. Silakan coba beberapa saat lagi.",
      );
      setMessages((prev) => prev.filter((m) => m.id !== optimisticUserMsg.id));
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

  return (
    <div className="ai-chat-layout">
      {/* SIDEBAR: Daftar Riwayat Percakapan (Sub-task 1, 2, 3, 4) */}
      <aside className="ai-chat-sidebar" aria-label="Riwayat Percakapan AI">
        <div className="ai-sidebar-header">
          <h2 className="ai-sidebar-title">Riwayat Obrolan</h2>
        </div>

        {/* Kolom Pencarian Riwayat Percakapan (Sub-task 1) */}
        <div className="ai-search-wrapper">
          <span className="ai-search-icon" aria-hidden="true">🔍</span>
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
              ✕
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
                color: "#0d5f47",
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
          <span aria-hidden="true">+</span>
          <span>Percakapan Baru</span>
        </button>

        <div className="session-list" role="list">
          {displayedItems.length === 0 ? (
            isFiltering ? (
              /* Kondisi Tidak Ada Hasil Pencarian (Sub-task 4) */
              <div
                className="empty-search-state"
                style={{ textAlign: "center", padding: "28px 12px", color: "#637785" }}
              >
                <p
                  style={{
                    fontWeight: 600,
                    fontSize: "14px",
                    color: "#273842",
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
                  color: "#718491",
                  margin: "20px 0",
                  textAlign: "center",
                }}
              >
                Belum ada riwayat percakapan. Mulai percakapan baru untuk bertanya ke AI!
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
                  onClick={() => setActiveSessionId(session.id)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      setActiveSessionId(session.id);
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
                      ✏️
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
                      🗑️
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </aside>

      {/* AREA UTAMA: Pembacaan Obrolan & Form Tanya Jawab (Sub-task 1 & 2) */}
      <main className="ai-chat-main">
        {/* Header Chat */}
        <header className="ai-chat-header">
          <div className="ai-chat-title-group">
            <h1 className="ai-chat-header-title">
              {activeSession ? activeSession.title : "Tanya Asisten AI Aksesin"}
            </h1>
            <span className="ai-chat-model-badge">DeepSeek v3.2</span>
          </div>

          {activeSession && (
            <button
              type="button"
              className="action-icon-btn"
              title="Ganti judul sesi ini"
              onClick={() =>
                setRenameModal({
                  isOpen: true,
                  sessionId: activeSession.id,
                  newTitle: activeSession.title,
                })
              }
            >
              ✏️ Ganti Judul
            </button>
          )}
        </header>

        {/* Daftar Bubble Pesan */}
        <div className="messages-container" aria-live="polite">
          {errorMessage && (
            <div className="chat-error-alert" role="alert">
              <span>⚠️ {errorMessage}</span>
              <button
                type="button"
                onClick={() => setErrorMessage(null)}
                style={{ background: "none", border: "none", cursor: "pointer", fontWeight: 700 }}
              >
                ✕
              </button>
            </div>
          )}

          {isFetchingMessages ? (
            <p className="loading" role="status" style={{ margin: "auto" }}>
              Memuat isi percakapan…
            </p>
          ) : messages.length === 0 ? (
            <div className="empty-chat-state">
              <span style={{ fontSize: "42px" }}>🤖</span>
              <h2 className="empty-chat-title">Tanya Asisten Aksesin</h2>
              <p className="empty-chat-desc">
                Tanyakan apa saja seputar aksesibilitas fasilitas publik, panduan
                transportasi ramah disabilitas, dan fasilitas inklusif di Indonesia.
              </p>

              <div className="prompt-suggestions">
                <button
                  type="button"
                  className="prompt-chip"
                  onClick={() => {
                    setInputMessage(
                      "Bagaimana cara mengetahui halte atau stasiun yang memiliki jalur landai ramah kursi roda?",
                    );
                  }}
                >
                  💡 Bagaimana cara mengetahui halte yang memiliki jalur landai ramah kursi roda?
                </button>
                <button
                  type="button"
                  className="prompt-chip"
                  onClick={() => {
                    setInputMessage(
                      "Apa saja hak aksesibilitas pengguna disabilitas di tempat umum menurut regulasi?",
                    );
                  }}
                >
                  💡 Apa saja hak aksesibilitas pengguna disabilitas di tempat umum?
                </button>
              </div>
            </div>
          ) : (
            messages.map((msg) => {
              const isUser = msg.role === "user";
              return (
                <div
                  key={msg.id}
                  className={`message-bubble-row ${isUser ? "user" : "assistant"}`}
                >
                  {!isUser && (
                    <div className="message-avatar assistant" title="Asisten AI">
                      AI
                    </div>
                  )}

                  <div className="message-bubble">
                    {isUser ? msg.content : cleanPlainText(msg.content)}
                    <span className="message-time">
                      {new Date(msg.createdAt).toLocaleTimeString("id-ID", {
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </span>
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

          {/* Animasi Mengetik / Berpikir Saat AI Memproses */}
          {isLoading && (
            <div className="message-bubble-row assistant">
              <div className="message-avatar assistant">AI</div>
              <div className="message-bubble">
                <div className="typing-indicator" aria-label="AI sedang berpikir">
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
                className="chat-textarea"
                placeholder="Ketik pertanyaan Anda seputar fasilitas dan aksesibilitas… (Tekan Enter untuk kirim, Shift+Enter untuk baris baru)"
                value={inputMessage}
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
                aria-label="Input pertanyaan obrolan AI"
              />

              <button
                type="submit"
                className="chat-send-btn"
                disabled={isLoading || !inputMessage.trim()}
                title="Kirim pertanyaan"
              >
                {isLoading ? "Memproses…" : "Kirim"}
              </button>
            </div>
          </form>
        </div>
      </main>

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

