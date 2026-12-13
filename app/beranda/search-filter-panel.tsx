"use client";

import { Bookmark, Filter, Pencil, Trash2, X } from "lucide-react";
import { useRef, useState } from "react";
import {
  accessibilityStatusMeta,
  type AccessibilityStatus,
} from "@/lib/accessibility";
import {
  EMPTY_SEARCH_CRITERIA,
  countActiveFilters,
  hasActiveSearchCriteria,
  searchCategoryOptions,
  searchFeatureOptions,
  searchSortOptions,
  summarizeCriteriaLabels,
  validateSavedFilterDraft,
  type SavedSearchFilter,
  type SearchCategory,
  type SearchCriteria,
  type SearchFeature,
  type SearchSortOption,
} from "@/lib/place-search";

const STATUS_OPTIONS: { value: AccessibilityStatus | ""; label: string; glyph?: string }[] = [
  { value: "", label: "Semua status" },
  { value: "accessible", label: accessibilityStatusMeta.accessible.label, glyph: "✓" },
  { value: "partial", label: accessibilityStatusMeta.partial.label, glyph: "!" },
  { value: "unknown", label: accessibilityStatusMeta.unknown.label, glyph: "?" },
];

type SearchFilterPanelProps = {
  signedIn: boolean;
  criteria: SearchCriteria;
  savedFilters: SavedSearchFilter[];
  savedFiltersState: "loading" | "ready" | "error";
  savedFiltersError: string;
  onApplyCriteria: (next: SearchCriteria) => void;
  onResetCriteria: () => void;
  onReloadFilters: () => void;
  onSavedFiltersChange: (
    updater: (prev: SavedSearchFilter[]) => SavedSearchFilter[],
  ) => void;
};

export function SearchFilterPanel({
  signedIn,
  criteria,
  savedFilters,
  savedFiltersState,
  savedFiltersError,
  onApplyCriteria,
  onResetCriteria,
  onReloadFilters,
  onSavedFiltersChange,
}: SearchFilterPanelProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);

  const [activeTab, setActiveTab] = useState<"filters" | "favorites">("filters");
  const [draft, setDraft] = useState<SearchCriteria>(criteria);

  // Create favorite states
  const [favoriteName, setFavoriteName] = useState("");
  const [favoriteError, setFavoriteError] = useState("");
  const [favoriteNotice, setFavoriteNotice] = useState("");
  const [savingFavorite, setSavingFavorite] = useState(false);

  // Edit favorite states
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [editCriteria, setEditCriteria] = useState<SearchCriteria>(EMPTY_SEARCH_CRITERIA);
  const [editError, setEditError] = useState("");
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const activeFilterCount = countActiveFilters(criteria);

  function openDialog(tab: "filters" | "favorites" = "filters") {
    setDraft(criteria);
    setActiveTab(tab);
    setFavoriteError("");
    setFavoriteNotice("");
    setEditError("");
    setEditingId(null);
    dialogRef.current?.showModal();
    headingRef.current?.focus();
  }

  function closeDialog() {
    dialogRef.current?.close();
  }

  function toggleFeature(
    list: SearchFeature[],
    feature: SearchFeature,
  ): SearchFeature[] {
    return list.includes(feature)
      ? list.filter((item) => item !== feature)
      : [...list, feature];
  }

  function handleApply(event: React.FormEvent) {
    event.preventDefault();
    onApplyCriteria(draft);
    closeDialog();
  }

  function handleReset() {
    setDraft(EMPTY_SEARCH_CRITERIA);
    onResetCriteria();
    closeDialog();
  }

  async function handleSaveFavorite(event: React.FormEvent) {
    event.preventDefault();
    setFavoriteError("");
    setFavoriteNotice("");

    const validation = validateSavedFilterDraft(favoriteName, draft);
    if (validation) {
      setFavoriteError(validation);
      return;
    }

    setSavingFavorite(true);
    try {
      const response = await fetch("/api/me/search-filters", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: favoriteName.trim(),
          query: draft.query.trim(),
          category: draft.category,
          features: draft.features,
          status: draft.status,
          sortBy: draft.sortBy,
        }),
      });
      const body = (await response.json().catch(() => null)) as {
        data?: SavedSearchFilter;
        error?: { message?: string };
      } | null;

      if (!response.ok || !body?.data) {
        setFavoriteError(body?.error?.message ?? "Filter favorit belum bisa disimpan.");
        return;
      }

      const saved = body.data;
      onSavedFiltersChange((prev) => [saved, ...prev.filter((item) => item.id !== saved.id)]);
      setFavoriteName("");
      setFavoriteNotice(`Filter favorit "${saved.name}" berhasil disimpan.`);
    } catch {
      setFavoriteError("Filter favorit belum bisa disimpan. Coba lagi.");
    } finally {
      setSavingFavorite(false);
    }
  }

  function startEditing(filter: SavedSearchFilter) {
    setEditingId(filter.id);
    setEditName(filter.name);
    setEditCriteria({
      query: filter.query,
      category: filter.category,
      features: [...filter.features],
      status: filter.status,
      sortBy: filter.sortBy,
    });
    setEditError("");
    setFavoriteNotice("");
  }

  async function handleUpdateFavorite(event: React.FormEvent, filterId: string) {
    event.preventDefault();
    setEditError("");
    setFavoriteNotice("");

    const validation = validateSavedFilterDraft(editName, editCriteria);
    if (validation) {
      setEditError(validation);
      return;
    }

    setUpdatingId(filterId);
    try {
      const response = await fetch(`/api/me/search-filters/${filterId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: editName.trim(),
          query: editCriteria.query.trim(),
          category: editCriteria.category,
          features: editCriteria.features,
          status: editCriteria.status,
          sortBy: editCriteria.sortBy,
        }),
      });
      const body = (await response.json().catch(() => null)) as {
        data?: SavedSearchFilter;
        error?: { message?: string };
      } | null;

      if (!response.ok || !body?.data) {
        setEditError(body?.error?.message ?? "Filter favorit belum bisa diperbarui.");
        return;
      }

      const updated = body.data;
      onSavedFiltersChange((prev) => [
        updated,
        ...prev.filter((item) => item.id !== updated.id),
      ]);
      setEditingId(null);
      setFavoriteNotice(`Filter favorit "${updated.name}" berhasil diperbarui.`);
    } catch {
      setEditError("Filter favorit belum bisa diperbarui. Coba lagi.");
    } finally {
      setUpdatingId(null);
    }
  }

  async function handleDeleteFavorite(filter: SavedSearchFilter) {
    setFavoriteError("");
    setFavoriteNotice("");
    setDeletingId(filter.id);
    try {
      const response = await fetch(`/api/me/search-filters/${filter.id}`, {
        method: "DELETE",
      });
      const body = (await response.json().catch(() => null)) as {
        error?: { message?: string };
      } | null;

      if (!response.ok) {
        setFavoriteError(body?.error?.message ?? "Filter favorit belum bisa dihapus.");
        return;
      }

      onSavedFiltersChange((prev) => prev.filter((item) => item.id !== filter.id));
      if (editingId === filter.id) setEditingId(null);
      setFavoriteNotice(`Filter favorit "${filter.name}" telah dihapus.`);
    } catch {
      setFavoriteError("Filter favorit belum bisa dihapus. Coba lagi.");
    } finally {
      setDeletingId(null);
    }
  }

  function applySavedFilter(filter: SavedSearchFilter) {
    const next: SearchCriteria = {
      query: filter.query,
      category: filter.category,
      features: [...filter.features],
      status: filter.status,
      sortBy: filter.sortBy,
    };
    setDraft(next);
    onApplyCriteria(next);
    closeDialog();
  }

  const draftSummaryPills = summarizeCriteriaLabels(draft);

  return (
    <>
      <button
        type="button"
        className="place-filter-trigger"
        ref={triggerRef}
        aria-haspopup="dialog"
        onClick={() => openDialog("filters")}
      >
        <Filter size={17} aria-hidden="true" />
        <span>Filter</span>
        {activeFilterCount > 0 && (
          <span className="place-preferences-count">
            <span className="places-visually-hidden">, jumlah filter aktif </span>
            {activeFilterCount}
          </span>
        )}
      </button>

      <dialog
        className="place-preferences-dialog place-filter-dialog"
        ref={dialogRef}
        aria-labelledby="place-filter-dialog-title"
        onClose={() => {
          triggerRef.current?.focus();
        }}
      >
        <div className="place-preferences-header">
          <div>
            <h2 id="place-filter-dialog-title" tabIndex={-1} ref={headingRef}>
              {signedIn ? "Filter dan favorit" : "Filter pencarian"}
            </h2>
            <p className="small muted">
              Gabungkan kategori, fasilitas aksesibilitas, dan status tempat.
            </p>
          </div>
          <button
            type="button"
            className="place-preferences-icon"
            aria-label="Tutup panel filter"
            onClick={closeDialog}
          >
            <X size={20} aria-hidden="true" />
          </button>
        </div>

        {signedIn && (
          <div className="place-filter-tabs" role="tablist" aria-label="Bagian filter pencarian">
            <button
              type="button"
              role="tab"
              id="tab-filter-criteria"
              aria-selected={activeTab === "filters"}
              aria-controls="panel-filter-criteria"
              className={activeTab === "filters" ? "place-filter-tab active" : "place-filter-tab"}
              onClick={() => setActiveTab("filters")}
            >
              Filter pencarian
              {countActiveFilters(draft) > 0 && (
                <span className="place-preferences-count">{countActiveFilters(draft)}</span>
              )}
            </button>
            <button
              type="button"
              role="tab"
              id="tab-filter-favorites"
              aria-selected={activeTab === "favorites"}
              aria-controls="panel-filter-favorites"
              className={activeTab === "favorites" ? "place-filter-tab active" : "place-filter-tab"}
              onClick={() => setActiveTab("favorites")}
            >
              <Bookmark size={15} aria-hidden="true" />
              Filter favorit ({savedFilters.length})
            </button>
          </div>
        )}

        {activeTab === "filters" ? (
          <form
            id="panel-filter-criteria"
            role={signedIn ? "tabpanel" : undefined}
            aria-labelledby={signedIn ? "tab-filter-criteria" : undefined}
            className="place-preferences-form"
            onSubmit={handleApply}
          >
            <div className="place-preferences-body">
              <div className="field">
                <label htmlFor="search-filter-keyword">Kata kunci (opsional)</label>
                <div className="input-shell">
                  <input
                    id="search-filter-keyword"
                    type="text"
                    maxLength={100}
                    placeholder="Nama tempat, jalan, atau area..."
                    value={draft.query}
                    onChange={(event) => setDraft({ ...draft, query: event.target.value })}
                  />
                </div>
              </div>

              <div className="field">
                <label htmlFor="search-filter-category">Kategori tempat</label>
                <div className="input-shell">
                  <select
                    id="search-filter-category"
                    value={draft.category ?? ""}
                    onChange={(event) =>
                      setDraft({
                        ...draft,
                        category: (event.target.value || null) as SearchCategory | null,
                      })
                    }
                  >
                    <option value="">Semua kategori</option>
                    {searchCategoryOptions.map(([value, label]) => (
                      <option key={value} value={value}>
                        {label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <fieldset>
                <legend>Fasilitas aksesibilitas</legend>
                <p className="small muted">
                  Menampilkan tempat yang memiliki semua fasilitas yang dipilih.
                </p>
                <div className="place-preference-options">
                  {searchFeatureOptions.map(([value, label]) => (
                    <label key={value}>
                      <input
                        type="checkbox"
                        checked={draft.features.includes(value)}
                        onChange={() =>
                          setDraft({
                            ...draft,
                            features: toggleFeature(draft.features, value),
                          })
                        }
                      />
                      <span>{label}</span>
                    </label>
                  ))}
                </div>
              </fieldset>

              <fieldset>
                <legend>Status aksesibilitas</legend>
                <div className="place-status-radio-grid">
                  {STATUS_OPTIONS.map((option) => (
                    <label
                      key={option.value || "all"}
                      className="place-status-radio-option"
                    >
                      <input
                        type="radio"
                        name="search-filter-status"
                        value={option.value}
                        checked={(draft.status ?? "") === option.value}
                        onChange={() =>
                          setDraft({
                            ...draft,
                            status: (option.value || null) as AccessibilityStatus | null,
                          })
                        }
                      />
                      {option.glyph && (
                        <span
                          className={`places-legend-icon ${option.value}`}
                          aria-hidden="true"
                        >
                          {option.glyph}
                        </span>
                      )}
                      <span>{option.label}</span>
                    </label>
                  ))}
                </div>
              </fieldset>

              <div className="field">
                <label htmlFor="search-filter-sort">Urutkan hasil</label>
                <div className="input-shell">
                  <select
                    id="search-filter-sort"
                    value={draft.sortBy}
                    onChange={(event) =>
                      setDraft({
                        ...draft,
                        sortBy: event.target.value as SearchSortOption,
                      })
                    }
                  >
                    {searchSortOptions.map(([value, label]) => (
                      <option key={value} value={value}>
                        {label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            <div className="place-preferences-footer">
              <div className="place-preferences-footer-actions">
                <button
                  type="button"
                  className="button secondary"
                  onClick={handleReset}
                >
                  Reset filter
                </button>
                {signedIn && (
                  <button
                    type="button"
                    className="button secondary"
                    onClick={() => setActiveTab("favorites")}
                  >
                    Simpan favorit
                  </button>
                )}
                <button type="submit" className="button primary">
                  Terapkan filter
                </button>
              </div>
            </div>
          </form>
        ) : (
          <div
            id="panel-filter-favorites"
            role="tabpanel"
            aria-labelledby="tab-filter-favorites"
            className="place-preferences-form"
          >
            <div className="place-preferences-body">
              <form className="place-favorite-create-box" onSubmit={handleSaveFavorite}>
                <h3 className="place-favorite-heading">Simpan filter saat ini</h3>
                {hasActiveSearchCriteria(draft) ? (
                  <div className="place-active-chips" aria-label="Ringkasan kriteria yang akan disimpan">
                    {draft.query.trim() && (
                      <span className="place-chip">Kata kunci: {draft.query.trim()}</span>
                    )}
                    {draftSummaryPills.map((label) => (
                      <span key={label} className="place-chip">
                        {label}
                      </span>
                    ))}
                  </div>
                ) : (
                  <p className="small muted">
                    Pilih minimal satu kata kunci atau filter di tab &quot;Filter pencarian&quot; terlebih dahulu.
                  </p>
                )}

                <div className="field">
                  <label htmlFor="favorite-filter-name">Nama filter favorit</label>
                  <div className="input-shell">
                    <input
                      id="favorite-filter-name"
                      type="text"
                      maxLength={80}
                      placeholder="Contoh: RS Ramah Kursi Roda"
                      value={favoriteName}
                      onChange={(event) => {
                        setFavoriteName(event.target.value);
                        setFavoriteError("");
                      }}
                    />
                  </div>
                </div>

                {favoriteError && (
                  <p className="error small" role="alert">
                    {favoriteError}
                  </p>
                )}
                {favoriteNotice && (
                  <p className="notice small" role="status">
                    {favoriteNotice}
                  </p>
                )}

                <button
                  type="submit"
                  className="button primary"
                  disabled={savingFavorite}
                >
                  {savingFavorite ? "Menyimpan…" : "Simpan filter favorit"}
                </button>
              </form>

              <section className="place-favorite-list-section" aria-label="Daftar filter favorit tersimpan">
                <h3 className="place-favorite-heading">Daftar filter favorit</h3>
                {savedFiltersState === "loading" ? (
                  <p className="small muted" role="status">
                    Memuat filter favorit…
                  </p>
                ) : savedFiltersState === "error" ? (
                  <div className="place-favorite-feedback">
                    <p className="error small" role="alert">
                      {savedFiltersError || "Filter favorit belum bisa dimuat."}
                    </p>
                    <button
                      type="button"
                      className="text-button"
                      onClick={onReloadFilters}
                    >
                      Muat ulang favorit
                    </button>
                  </div>
                ) : savedFilters.length === 0 ? (
                  <p className="place-preferences-empty" role="status">
                    Belum ada filter favorit tersimpan. Simpan kombinasi filter yang sering kamu pakai agar lebih cepat diakses.
                  </p>
                ) : (
                  <ul className="place-favorite-list">
                    {savedFilters.map((filter) => {
                      const isEditing = editingId === filter.id;
                      const pills = summarizeCriteriaLabels(filter);
                      return (
                        <li key={filter.id} className="place-favorite-item">
                          {isEditing ? (
                            <form
                              className="place-favorite-edit-form"
                              onSubmit={(event) => handleUpdateFavorite(event, filter.id)}
                            >
                              <div className="field">
                                <label htmlFor={`edit-filter-name-${filter.id}`}>
                                  Nama filter
                                </label>
                                <div className="input-shell">
                                  <input
                                    id={`edit-filter-name-${filter.id}`}
                                    type="text"
                                    maxLength={80}
                                    value={editName}
                                    onChange={(event) => {
                                      setEditName(event.target.value);
                                      setEditError("");
                                    }}
                                  />
                                </div>
                              </div>

                              <div className="field">
                                <label htmlFor={`edit-filter-query-${filter.id}`}>
                                  Kata kunci
                                </label>
                                <div className="input-shell">
                                  <input
                                    id={`edit-filter-query-${filter.id}`}
                                    type="text"
                                    maxLength={100}
                                    value={editCriteria.query}
                                    onChange={(event) =>
                                      setEditCriteria({
                                        ...editCriteria,
                                        query: event.target.value,
                                      })
                                    }
                                  />
                                </div>
                              </div>

                              <div className="place-favorite-edit-grid">
                                <div className="field">
                                  <label htmlFor={`edit-filter-cat-${filter.id}`}>
                                    Kategori
                                  </label>
                                  <div className="input-shell">
                                    <select
                                      id={`edit-filter-cat-${filter.id}`}
                                      value={editCriteria.category ?? ""}
                                      onChange={(event) =>
                                        setEditCriteria({
                                          ...editCriteria,
                                          category: (event.target.value || null) as SearchCategory | null,
                                        })
                                      }
                                    >
                                      <option value="">Semua kategori</option>
                                      {searchCategoryOptions.map(([value, label]) => (
                                        <option key={value} value={value}>
                                          {label}
                                        </option>
                                      ))}
                                    </select>
                                  </div>
                                </div>

                                <div className="field">
                                  <label htmlFor={`edit-filter-status-${filter.id}`}>
                                    Status
                                  </label>
                                  <div className="input-shell">
                                    <select
                                      id={`edit-filter-status-${filter.id}`}
                                      value={editCriteria.status ?? ""}
                                      onChange={(event) =>
                                        setEditCriteria({
                                          ...editCriteria,
                                          status: (event.target.value || null) as AccessibilityStatus | null,
                                        })
                                      }
                                    >
                                      {STATUS_OPTIONS.map((opt) => (
                                        <option key={opt.value || "all"} value={opt.value}>
                                          {opt.label}
                                        </option>
                                      ))}
                                    </select>
                                  </div>
                                </div>
                              </div>

                              <div className="place-preference-options">
                                {searchFeatureOptions.map(([value, label]) => (
                                  <label key={value}>
                                    <input
                                      type="checkbox"
                                      checked={editCriteria.features.includes(value)}
                                      onChange={() =>
                                        setEditCriteria({
                                          ...editCriteria,
                                          features: toggleFeature(editCriteria.features, value),
                                        })
                                      }
                                    />
                                    <span>{label}</span>
                                  </label>
                                ))}
                              </div>

                              {hasActiveSearchCriteria(draft) && (
                                <button
                                  type="button"
                                  className="text-button"
                                  onClick={() => setEditCriteria({ ...draft })}
                                >
                                  Salin dari filter aktif saat ini
                                </button>
                              )}

                              {editError && (
                                <p className="error small" role="alert">
                                  {editError}
                                </p>
                              )}

                              <div className="place-favorite-item-actions">
                                <button
                                  type="submit"
                                  className="button primary"
                                  disabled={updatingId === filter.id}
                                >
                                  {updatingId === filter.id ? "Menyimpan…" : "Simpan perubahan"}
                                </button>
                                <button
                                  type="button"
                                  className="button secondary"
                                  onClick={() => setEditingId(null)}
                                >
                                  Batal
                                </button>
                              </div>
                            </form>
                          ) : (
                            <>
                              <div className="place-favorite-item-main">
                                <strong className="place-favorite-item-name">
                                  {filter.name}
                                </strong>
                                <div className="place-active-chips">
                                  {filter.query && (
                                    <span className="place-chip">Kata kunci: {filter.query}</span>
                                  )}
                                  {pills.map((label) => (
                                    <span key={label} className="place-chip">
                                      {label}
                                    </span>
                                  ))}
                                </div>
                              </div>
                              <div className="place-favorite-item-actions">
                                <button
                                  type="button"
                                  className="button primary place-favorite-apply-btn"
                                  onClick={() => applySavedFilter(filter)}
                                >
                                  Terapkan
                                </button>
                                <button
                                  type="button"
                                  className="place-preferences-icon"
                                  aria-label={`Ubah filter favorit ${filter.name}`}
                                  onClick={() => startEditing(filter)}
                                >
                                  <Pencil size={16} aria-hidden="true" />
                                </button>
                                <button
                                  type="button"
                                  className="place-preferences-icon"
                                  aria-label={`Hapus filter favorit ${filter.name}`}
                                  disabled={deletingId === filter.id}
                                  onClick={() => handleDeleteFavorite(filter)}
                                >
                                  <Trash2 size={16} aria-hidden="true" />
                                </button>
                              </div>
                            </>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                )}
              </section>
            </div>

            <div className="place-preferences-footer">
              <div className="place-preferences-footer-actions">
                <button type="button" className="button secondary" onClick={closeDialog}>
                  Tutup
                </button>
              </div>
            </div>
          </div>
        )}
      </dialog>
    </>
  );
}
