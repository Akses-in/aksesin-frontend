"use client";

import type {
  GeoJSONSource,
  Map as MapLibreMap,
  MapLayerMouseEvent,
} from "maplibre-gl";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { Clock, Flag, Loader2, LocateFixed, Search, Trash2, X } from "lucide-react";
import { LoginPrompt } from "../_components/login-prompt";
import { Map } from "@/components/ui/map";
import {
  accessibilityAttributeKeys,
  accessibilityStatusMeta,
  attributeLabels,
  attributeValueLabel,
  osmUrl,
  type AccessibilityAttributes,
  type AccessibilityStatus,
} from "@/lib/accessibility";
import {
  EMPTY_SEARCH_CRITERIA,
  availableFacilityLabels,
  buildPlaceSearchParams,
  categoryDisplayLabel,
  criteriaSignature,
  featureDisplayLabel,
  formatDistanceMeters,
  hasActiveSearchCriteria,
  searchSortOptions,
  summarizeCriteriaLabels,
  type PlaceSearchResponseData,
  type PublicSearchPlace,
  type SavedSearchFilter,
  type SearchCriteria,
  type SearchFeature,
  type SearchHistoryEntry,
  type SearchSortOption,
} from "@/lib/place-search";
import { matchPlace, type PlacePreferences } from "@/lib/preferences";
import "./place-layer.css";
import { ActionForm } from "../_components/action-form";
import { addSavedPlace } from "../lokasi-tersimpan/place-actions";
import { PlaceReviewsView } from "./place-reviews-view";
import { PreferencesPanel } from "./preferences-panel";
import { ReportLocationModal } from "./report-location-modal";
import { SearchFilterPanel } from "./search-filter-panel";

type PublicPlace = {
  id: string;
  name: string;
  category: string;
  address: string;
  latitude: number | null;
  longitude: number | null;
  accessibilityStatus: AccessibilityStatus;
  accessibilityAttributes: AccessibilityAttributes;
  dataSource: "manual" | "osm";
  osmType: string | null;
  osmId: number | null;
  distanceMeters?: number | null;
};

const SOURCE_ID = "aksesin-places";
const LAYER_ID = "aksesin-places-icons";
const SELECTED_LAYER_ID = "aksesin-places-selected";
const LIST_LIMIT = 50;

// Bentuk ikon ikut membedakan status supaya informasi tidak bergantung pada warna saja.
const statusStyle: Record<
  AccessibilityStatus,
  { color: string; glyph: string; glyphColor: string }
> = {
  accessible: { color: "#087c53", glyph: "✓", glyphColor: "#ffffff" },
  partial: { color: "#f2c230", glyph: "!", glyphColor: "#3d2a00" },
  unknown: { color: "#6b7780", glyph: "?", glyphColor: "#ffffff" },
};
const statusOrder: AccessibilityStatus[] = ["accessible", "partial", "unknown"];

function statusIcon({
  color,
  glyph,
  glyphColor,
}: (typeof statusStyle)[AccessibilityStatus]) {
  const size = 56;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const context = canvas.getContext("2d");
  if (!context) return null;
  context.beginPath();
  context.arc(size / 2, size / 2, size / 2 - 4, 0, Math.PI * 2);
  context.fillStyle = color;
  context.fill();
  context.lineWidth = 6;
  context.strokeStyle = "#ffffff";
  context.stroke();
  context.fillStyle = glyphColor;
  context.font = "bold 30px system-ui, sans-serif";
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.fillText(glyph, size / 2, size / 2 + 2);
  return context.getImageData(0, 0, size, size);
}

function hasValidCoordinates<T extends Pick<PublicPlace, "latitude" | "longitude">>(
  place: T,
): place is T & { latitude: number; longitude: number } {
  return (
    typeof place.latitude === "number" &&
    Number.isFinite(place.latitude) &&
    typeof place.longitude === "number" &&
    Number.isFinite(place.longitude)
  );
}

type PlaceLayerProps = {
  signedIn: boolean;
  savedPlaceIds: string[];
  preferences: PlacePreferences;
  preferencesUnavailable: boolean;
};

function PlaceLayer({
  map,
  signedIn,
  savedPlaceIds,
  preferences,
  preferencesUnavailable,
}: PlaceLayerProps & { map: MapLibreMap | null }) {
  const [places, setPlaces] = useState<PublicPlace[]>([]);
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");
  const [truncated, setTruncated] = useState(false);
  const [selected, setSelected] = useState<PublicPlace | null>(null);
  const [isReportModalOpen, setIsReportModalOpen] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  // PBI-07 & PBI-08: Search, combination filters, sorting, geolocation, favorites & history
  const [criteria, setCriteria] = useState<SearchCriteria>(EMPTY_SEARCH_CRITERIA);
  const [searchResults, setSearchResults] = useState<PublicSearchPlace[]>([]);
  const [searchTotal, setSearchTotal] = useState(0);
  const [distanceFallback, setDistanceFallback] = useState(false);
  const [searchNotice, setSearchNotice] = useState<string | null>(null);
  const [isSearching, setIsSearching] = useState(false);
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [dropdownMode, setDropdownMode] = useState<"results" | "history">("results");
  const [hasSearched, setHasSearched] = useState(false);
  const [searchError, setSearchError] = useState("");
  const [searchAttempt, setSearchAttempt] = useState(0);
  const [sortByMatch, setSortByMatch] = useState(false);

  // Geolocation (hanya diminta atas aksi pengguna - PRD §10)
  const [userLocation, setUserLocation] = useState<{ lat: number; lng: number } | null>(null);
  const [isLocating, setIsLocating] = useState(false);
  const [locationNotice, setLocationNotice] = useState("");

  // Saved filters (PBI-07)
  const [savedFilters, setSavedFilters] = useState<SavedSearchFilter[]>([]);
  const [savedFiltersState, setSavedFiltersState] = useState<"loading" | "ready" | "error">("loading");
  const [savedFiltersError, setSavedFiltersError] = useState("");
  const [filtersReloadKey, setFiltersReloadKey] = useState(0);

  // Search history (PBI-08)
  const [searchHistory, setSearchHistory] = useState<SearchHistoryEntry[]>([]);
  const [historyState, setHistoryState] = useState<"loading" | "ready" | "error">("loading");
  const [historyError, setHistoryError] = useState("");
  const [historyReloadKey, setHistoryReloadKey] = useState(0);

  const cardHeadingRef = useRef<HTMLHeadingElement>(null);
  const returnFocusRef = useRef<HTMLElement | null>(null);
  const viewportPlacesRef = useRef<PublicPlace[]>([]);
  const loadedPlacesRef = useRef<PublicPlace[]>([]);
  const selectedRef = useRef<PublicPlace | null>(null);
  const filterModeActiveRef = useRef(false);
  const searchContainerRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const lastRecordedHistorySigRef = useRef<string>("");

  const isFilterMode = hasActiveSearchCriteria(criteria);

  useEffect(() => {
    selectedRef.current = selected;
  }, [selected]);

  useEffect(() => {
    filterModeActiveRef.current = isFilterMode;
  }, [isFilterMode]);

  // Sinkronisasi data GeoJSON source pada peta
  const updateMapSource = useCallback(
    (items: PublicPlace[]) => {
      const source = map?.getSource(SOURCE_ID) as GeoJSONSource | undefined;
      source?.setData({
        type: "FeatureCollection",
        features: items.filter(hasValidCoordinates).map((place) => ({
          type: "Feature",
          geometry: {
            type: "Point",
            coordinates: [place.longitude, place.latitude],
          },
          properties: { id: place.id, status: place.accessibilityStatus },
        })),
      });
    },
    [map],
  );

  // Muat filter favorit milik pengguna (PBI-07)
  useEffect(() => {
    if (!signedIn) return;
    const controller = new AbortController();
    let active = true;

    fetch("/api/me/search-filters", { signal: controller.signal })
      .then(async (response) => {
        const body = (await response.json().catch(() => null)) as {
          data?: { items?: SavedSearchFilter[] };
          error?: { message?: string };
        } | null;
        if (!response.ok || !Array.isArray(body?.data?.items)) {
          throw new Error(body?.error?.message ?? "Filter favorit belum bisa dimuat.");
        }
        if (!active) return;
        setSavedFilters(body.data.items);
        setSavedFiltersState("ready");
      })
      .catch((error: unknown) => {
        if (!active || (error as Error)?.name === "AbortError") return;
        setSavedFiltersError(
          error instanceof Error ? error.message : "Filter favorit belum bisa dimuat.",
        );
        setSavedFiltersState("error");
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [filtersReloadKey, signedIn]);

  // Muat riwayat pencarian terakhir milik pengguna (PBI-08)
  useEffect(() => {
    if (!signedIn) return;
    const controller = new AbortController();
    let active = true;

    fetch("/api/me/search-history?limit=10", { signal: controller.signal })
      .then(async (response) => {
        const body = (await response.json().catch(() => null)) as {
          data?: { items?: SearchHistoryEntry[] };
          error?: { message?: string };
        } | null;
        if (!response.ok || !Array.isArray(body?.data?.items)) {
          throw new Error(body?.error?.message ?? "Riwayat pencarian belum bisa dimuat.");
        }
        if (!active) return;
        setSearchHistory(body.data.items);
        setHistoryState("ready");
      })
      .catch((error: unknown) => {
        if (!active || (error as Error)?.name === "AbortError") return;
        setHistoryError(
          error instanceof Error ? error.message : "Riwayat pencarian belum bisa dimuat.",
        );
        setHistoryState("error");
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [historyReloadKey, signedIn]);

  useEffect(() => {
    if (!map) return;
    for (const status of statusOrder) {
      const id = `aksesin-status-${status}`;
      const image = statusIcon(statusStyle[status]);
      if (image && !map.hasImage(id))
        map.addImage(id, image, { pixelRatio: 2 });
    }
    if (!map.getSource(SOURCE_ID)) {
      map.addSource(SOURCE_ID, {
        type: "geojson",
        data: { type: "FeatureCollection", features: [] },
      });
    }
    if (!map.getLayer(SELECTED_LAYER_ID)) {
      map.addLayer({
        id: SELECTED_LAYER_ID,
        type: "circle",
        source: SOURCE_ID,
        filter: ["==", ["get", "id"], ""],
        paint: {
          "circle-radius": 20,
          "circle-color": "rgba(23, 103, 210, 0.2)",
          "circle-stroke-color": "#1767d2",
          "circle-stroke-width": 2,
        },
      });
    }
    if (!map.getLayer(LAYER_ID)) {
      map.addLayer({
        id: LAYER_ID,
        type: "symbol",
        source: SOURCE_ID,
        layout: {
          "icon-image": ["concat", "aksesin-status-", ["get", "status"]],
          "icon-allow-overlap": true,
          "icon-size": ["interpolate", ["linear"], ["zoom"], 11, 0.6, 15, 1],
        },
      });
    }

    let controller: AbortController | null = null;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const load = async () => {
      controller?.abort();
      controller = new AbortController();
      const bounds = map.getBounds();
      const bbox = [
        bounds.getWest(),
        bounds.getSouth(),
        bounds.getEast(),
        bounds.getNorth(),
      ]
        .map((value) => value.toFixed(5))
        .join(",");
      try {
        const response = await fetch(`/api/places?bbox=${bbox}`, {
          signal: controller.signal,
        });
        const body = await response.json();
        if (!response.ok || !body?.data) throw new Error("PLACES_UNAVAILABLE");
        let loaded = body.data.items as PublicPlace[];

        // Pertahankan tempat yang sedang dipilih agar markernya tidak hilang saat kamera bergeser
        const curSelected = selectedRef.current;
        if (curSelected && !loaded.some((item) => item.id === curSelected.id)) {
          loaded = [curSelected, ...loaded];
        }

        viewportPlacesRef.current = loaded;
        // Saat mode filter aktif, pertahankan marker hasil filter agar peta & list tetap sinkron.
        if (!filterModeActiveRef.current) {
          loadedPlacesRef.current = loaded;
          updateMapSource(loaded);
          setPlaces(loaded);
          setTruncated(Boolean(body.data.truncated));
        }
        setState("ready");
      } catch (error) {
        if ((error as Error).name !== "AbortError") setState("error");
      }
    };

    function scheduleLoad() {
      clearTimeout(timer);
      if (!filterModeActiveRef.current) setState("loading");
      timer = setTimeout(load, 300);
    }

    function select(event: MapLayerMouseEvent) {
      const id = event.features?.[0]?.properties?.id;
      const place = loadedPlacesRef.current.find((item) => item.id === id);
      if (!place) return;
      returnFocusRef.current = null;
      setSelected(place);
    }
    const pointer = () => {
      map.getCanvas().style.cursor = "pointer";
    };
    const resetPointer = () => {
      map.getCanvas().style.cursor = "";
    };

    map.on("moveend", scheduleLoad);
    map.on("click", LAYER_ID, select);
    map.on("mouseenter", LAYER_ID, pointer);
    map.on("mouseleave", LAYER_ID, resetPointer);
    void load();

    return () => {
      clearTimeout(timer);
      controller?.abort();
      map.off("moveend", scheduleLoad);
      map.off("click", LAYER_ID, select);
      map.off("mouseenter", LAYER_ID, pointer);
      map.off("mouseleave", LAYER_ID, resetPointer);
      try {
        if (map.getLayer(LAYER_ID)) map.removeLayer(LAYER_ID);
        if (map.getLayer(SELECTED_LAYER_ID)) map.removeLayer(SELECTED_LAYER_ID);
        if (map.getSource(SOURCE_ID)) map.removeSource(SOURCE_ID);
      } catch {
        // Abaikan jika sudah dibersihkan
      }
    };
  }, [map, reloadKey, updateMapSource]);

  useEffect(() => {
    if (map?.getLayer(SELECTED_LAYER_ID)) {
      map.setFilter(SELECTED_LAYER_ID, [
        "==",
        ["get", "id"],
        selected?.id ?? "",
      ]);
    }
    if (selected) {
      cardHeadingRef.current?.focus();
    } else if (returnFocusRef.current) {
      returnFocusRef.current.focus();
      returnFocusRef.current = null;
    }
  }, [map, selected]);

  // Handle click outside dropdown pencarian
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (
        searchContainerRef.current &&
        !searchContainerRef.current.contains(event.target as Node)
      ) {
        setIsDropdownOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const requestUserLocation = useCallback(() => {
    if (typeof navigator === "undefined" || !("geolocation" in navigator)) {
      setLocationNotice(
        "Perangkat atau browser belum mendukung geolokasi. Hasil diurutkan berdasarkan status aksesibilitas.",
      );
      return;
    }
    setIsLocating(true);
    setLocationNotice("");
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setIsLocating(false);
        setLocationNotice("");
        setUserLocation({
          lat: position.coords.latitude,
          lng: position.coords.longitude,
        });
      },
      () => {
        setIsLocating(false);
        setLocationNotice(
          "Izin lokasi tidak tersedia. Hasil diurutkan berdasarkan status aksesibilitas.",
        );
      },
      { enableHighAccuracy: false, timeout: 8000, maximumAge: 60_000 },
    );
  }, []);

  const recordSearchHistory = useCallback(
    (entryCriteria: SearchCriteria, resultCount: number) => {
      if (!signedIn) return;
      const sig = `${criteriaSignature(entryCriteria)}:${resultCount}`;
      if (lastRecordedHistorySigRef.current === sig) return;
      lastRecordedHistorySigRef.current = sig;

      void fetch("/api/me/search-history", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          query: entryCriteria.query.trim(),
          category: entryCriteria.category,
          features: entryCriteria.features,
          status: entryCriteria.status,
          sortBy: entryCriteria.sortBy,
          resultCount,
        }),
      })
        .then(async (response) => {
          const body = (await response.json().catch(() => null)) as {
            data?: SearchHistoryEntry;
          } | null;
          if (!response.ok || !body?.data) return;
          const saved = body.data;
          setSearchHistory((prev) => [
            saved,
            ...prev.filter((item) => item.id !== saved.id),
          ].slice(0, 10));
          setHistoryState("ready");
        })
        .catch(() => {
          // Kegagalan simpan riwayat tidak mengganggu hasil pencarian utama.
        });
    },
    [signedIn],
  );

  // Eksekusi pencarian & filter kombinasi (PBI-07 & PBI-08)
  useEffect(() => {
    if (!hasActiveSearchCriteria(criteria)) {
      // Kembalikan marker peta ke data area viewport saat semua filter di-reset
      const restored = viewportPlacesRef.current;
      loadedPlacesRef.current = restored;
      updateMapSource(restored);
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setIsSearching(true);
      setHasSearched(true);
      setSearchError("");
      try {
        const params = buildPlaceSearchParams(criteria, userLocation, 25);
        const response = await fetch(`/api/places/search?${params.toString()}`, {
          signal: controller.signal,
        });
        const body = (await response.json().catch(() => null)) as {
          data?: PlaceSearchResponseData;
          error?: { message?: string };
        } | null;
        if (!response.ok || !Array.isArray(body?.data?.items)) {
          throw new Error(
            body?.error?.message ?? "Hasil pencarian belum bisa dimuat.",
          );
        }
        if (controller.signal.aborted) return;

        const items = body.data.items;
        setSearchResults(items);
        setSearchTotal(body.data.total ?? items.length);
        setDistanceFallback(Boolean(body.data.distanceFallback));
        setSearchNotice(body.data.notice ?? null);
        setSearchError("");

        // Sinkronisasi marker peta dengan daftar hasil pencarian (FR-04)
        const mapped: PublicPlace[] = [...items];
        const curSelected = selectedRef.current;
        if (curSelected && !mapped.some((item) => item.id === curSelected.id)) {
          mapped.push(curSelected);
        }
        loadedPlacesRef.current = mapped;
        setPlaces(items);
        setTruncated((body.data.total ?? items.length) > items.length);
        updateMapSource(mapped);

        // Simpan riwayat pencarian otomatis (PBI-08)
        recordSearchHistory(criteria, body.data.total ?? items.length);
      } catch (error) {
        if (controller.signal.aborted) return;
        setSearchResults([]);
        setSearchTotal(0);
        setDistanceFallback(false);
        setSearchNotice(null);
        setSearchError(
          error instanceof Error
            ? error.message
            : "Hasil pencarian belum bisa dimuat.",
        );
      } finally {
        if (!controller.signal.aborted) setIsSearching(false);
      }
    }, 280);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [criteria, userLocation, searchAttempt, updateMapSource, recordSearchHistory]);

  function clearSearchResultsState() {
    setSearchResults([]);
    setSearchTotal(0);
    setDistanceFallback(false);
    setSearchNotice(null);
    setSearchError("");
    setHasSearched(false);
    setIsSearching(false);
    const restored = viewportPlacesRef.current;
    loadedPlacesRef.current = restored;
    setPlaces(restored);
    updateMapSource(restored);
  }

  function applyNextCriteria(next: SearchCriteria) {
    setCriteria(next);
    if (!hasActiveSearchCriteria(next)) {
      clearSearchResultsState();
    }
  }

  function handleSearchChange(value: string) {
    const next: SearchCriteria = { ...criteria, query: value };
    applyNextCriteria(next);
    setIsDropdownOpen(true);
    setDropdownMode(hasActiveSearchCriteria(next) ? "results" : "history");
    setSearchError("");
  }

  function handleApplyCriteria(next: SearchCriteria) {
    applyNextCriteria(next);
    setSortByMatch(false);
    if (next.sortBy === "distance" && !userLocation) {
      requestUserLocation();
    }
    if (hasActiveSearchCriteria(next)) {
      setDropdownMode("results");
      setIsDropdownOpen(true);
    } else {
      setIsDropdownOpen(false);
    }
  }

  function handleResetAll() {
    setCriteria(EMPTY_SEARCH_CRITERIA);
    clearSearchResultsState();
    setSortByMatch(false);
    setLocationNotice("");
    setIsDropdownOpen(false);
    lastRecordedHistorySigRef.current = "";
    searchInputRef.current?.focus();
  }

  function handleSortChange(value: string) {
    if (value === "match") {
      setSortByMatch(true);
      return;
    }
    setSortByMatch(false);
    const nextSort = value as SearchSortOption;
    setCriteria((prev) => ({ ...prev, sortBy: nextSort }));
    if (nextSort === "distance" && !userLocation) {
      requestUserLocation();
    }
  }

  function handleRemoveFeatureChip(feature: SearchFeature) {
    applyNextCriteria({
      ...criteria,
      features: criteria.features.filter((item) => item !== feature),
    });
  }

  function handleApplyHistory(entry: SearchHistoryEntry) {
    const next: SearchCriteria = {
      query: entry.query,
      category: entry.category,
      features: [...entry.features],
      status: entry.status,
      sortBy: entry.sortBy,
    };
    handleApplyCriteria(next);
  }

  async function handleDeleteHistoryItem(id: string) {
    try {
      const response = await fetch(`/api/me/search-history/${id}`, {
        method: "DELETE",
      });
      if (!response.ok) return;
      setSearchHistory((prev) => prev.filter((item) => item.id !== id));
    } catch {
      // Abaikan kegagalan jaringan sementara
    }
  }

  async function handleClearAllHistory() {
    try {
      const response = await fetch("/api/me/search-history", {
        method: "DELETE",
      });
      if (!response.ok) return;
      setSearchHistory([]);
      lastRecordedHistorySigRef.current = "";
    } catch {
      // Abaikan kegagalan jaringan sementara
    }
  }

  function handleSelectPlace(place: PublicPlace) {
    returnFocusRef.current = searchInputRef.current;
    setIsDropdownOpen(false);

    if (!loadedPlacesRef.current.some((item) => item.id === place.id)) {
      const merged = [place, ...loadedPlacesRef.current];
      loadedPlacesRef.current = merged;
      setPlaces(merged);
      updateMapSource(merged);
    }

    setSelected(place);

    if (hasValidCoordinates(place)) {
      map?.flyTo({
        center: [place.longitude, place.latitude],
        zoom: Math.max(map.getZoom(), 16),
        duration: 800,
      });
    }
  }

  function openFromList(place: PublicPlace, trigger: HTMLElement) {
    returnFocusRef.current = trigger;
    setSelected(place);
    if (hasValidCoordinates(place)) {
      map?.easeTo({
        center: [place.longitude, place.latitude],
        zoom: Math.max(map.getZoom(), 16),
        duration: 600,
      });
    }
  }

  function closeCard() {
    setSelected(null);
  }

  const counts = statusOrder.map((status) => ({
    status,
    total: places.filter((place) => place.accessibilityStatus === status).length,
  }));
  const link = selected ? osmUrl(selected) : null;
  const attributes = selected
    ? accessibilityAttributeKeys.filter(
        (key) => selected.accessibilityAttributes[key],
      )
    : [];
  const selectedMatch = selected && matchPlace(preferences, selected);
  const hasPreferences =
    preferences.needs.length + preferences.place_categories.length > 0;
  const matches = searchResults.map((place) => ({
    place,
    ...matchPlace(preferences, place),
  }));
  if (sortByMatch && hasPreferences) {
    matches.sort(
      (a, b) =>
        (b.score ?? -1) - (a.score ?? -1) ||
        Number(b.categoryMatches) - Number(a.categoryMatches),
    );
  }

  const activeFallbackMessage =
    locationNotice || (distanceFallback ? searchNotice ?? "" : "");
  const showResultsView = isFilterMode && dropdownMode === "results";

  return (
    <>
      <div className="place-search-toolbar">
        <div
          className="place-search-container"
          ref={searchContainerRef}
          onKeyDown={(event) => {
            if (event.key === "Escape" && isDropdownOpen) {
              event.preventDefault();
              searchInputRef.current?.focus();
              setIsDropdownOpen(false);
            }
          }}
        >
          <div className="place-search-input-box">
            <Search
              size={18}
              className="place-search-icon"
              aria-hidden="true"
            />
            <input
              ref={searchInputRef}
              id="place-search-input"
              type="search"
              className="place-search-input"
              value={criteria.query}
              onChange={(e) => handleSearchChange(e.target.value)}
              onFocus={() => {
                setDropdownMode(isFilterMode ? "results" : "history");
                setIsDropdownOpen(true);
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter" && matches.length > 0 && showResultsView) {
                  handleSelectPlace(matches[0]!.place);
                }
              }}
              placeholder="Cari tempat"
              aria-label="Cari tempat di peta"
              aria-controls={isDropdownOpen ? "place-search-results" : undefined}
            />
            {isSearching ? (
              <Loader2
                size={16}
                className="place-search-spinner"
                aria-label="Mencari tempat..."
              />
            ) : isFilterMode ? (
              <button
                type="button"
                className="place-search-clear-btn"
                onClick={handleResetAll}
                aria-label="Bersihkan pencarian dan filter"
                title="Bersihkan pencarian dan filter"
              >
                <X size={16} aria-hidden="true" />
              </button>
            ) : null}
            {signedIn && (
              <button
                type="button"
                className={`place-search-history-btn${isDropdownOpen && dropdownMode === "history" ? " active" : ""}`}
                onClick={() => {
                  if (isDropdownOpen && dropdownMode === "history") {
                    setIsDropdownOpen(false);
                  } else {
                    setDropdownMode("history");
                    setIsDropdownOpen(true);
                  }
                }}
                aria-label="Tampilkan riwayat pencarian"
                title="Riwayat pencarian"
              >
                <Clock size={16} aria-hidden="true" />
              </button>
            )}
          </div>

          {isDropdownOpen && (
            <div
              id="place-search-results"
              className="place-search-dropdown"
              role="region"
              aria-label={
                showResultsView
                  ? "Daftar hasil pencarian tempat"
                  : "Riwayat pencarian terakhir"
              }
            >
              {isFilterMode && (
                <div className="place-dropdown-mode-bar">
                  <button
                    type="button"
                    className={
                      dropdownMode === "results"
                        ? "place-dropdown-mode-btn active"
                        : "place-dropdown-mode-btn"
                    }
                    onClick={() => setDropdownMode("results")}
                  >
                    Hasil pencarian ({searchTotal})
                  </button>
                  <button
                    type="button"
                    className={
                      dropdownMode === "history"
                        ? "place-dropdown-mode-btn active"
                        : "place-dropdown-mode-btn"
                    }
                    onClick={() => setDropdownMode("history")}
                  >
                    Riwayat ({searchHistory.length})
                  </button>
                </div>
              )}

              {showResultsView ? (
                <>
                  {/* Active filter chips */}
                  {(criteria.category ||
                    criteria.features.length > 0 ||
                    criteria.status) && (
                    <div
                      className="place-active-filter-bar"
                      aria-label="Filter aktif"
                    >
                      {criteria.category && (
                        <button
                          type="button"
                          className="place-chip place-chip-removable"
                          onClick={() =>
                            applyNextCriteria({ ...criteria, category: null })
                          }
                        >
                          <span>{categoryDisplayLabel(criteria.category)}</span>
                          <X size={13} aria-hidden="true" />
                        </button>
                      )}
                      {criteria.features.map((feature) => (
                        <button
                          key={feature}
                          type="button"
                          className="place-chip place-chip-removable"
                          onClick={() => handleRemoveFeatureChip(feature)}
                        >
                          <span>{featureDisplayLabel(feature)}</span>
                          <X size={13} aria-hidden="true" />
                        </button>
                      ))}
                      {criteria.status && (
                        <button
                          type="button"
                          className="place-chip place-chip-removable"
                          onClick={() =>
                            applyNextCriteria({ ...criteria, status: null })
                          }
                        >
                          <span>
                            {accessibilityStatusMeta[criteria.status].label}
                          </span>
                          <X size={13} aria-hidden="true" />
                        </button>
                      )}
                      <button
                        type="button"
                        className="text-button small"
                        onClick={handleResetAll}
                      >
                        Reset filter
                      </button>
                    </div>
                  )}

                  {/* Sort & location toolbar */}
                  <div className="place-search-controls">
                    <label className="place-search-sort small">
                      <span>Urutkan</span>
                      <select
                        aria-label="Urutkan hasil pencarian"
                        value={sortByMatch ? "match" : criteria.sortBy}
                        onChange={(event) => handleSortChange(event.target.value)}
                      >
                        {searchSortOptions.map(([value, label]) => (
                          <option key={value} value={value}>
                            {label}
                          </option>
                        ))}
                        {hasPreferences && (
                          <option value="match">Kecocokan preferensi</option>
                        )}
                      </select>
                    </label>
                    <button
                      type="button"
                      className="place-locate-btn small"
                      onClick={requestUserLocation}
                      disabled={isLocating}
                    >
                      <LocateFixed size={15} aria-hidden="true" />
                      <span>
                        {isLocating
                          ? "Mencari lokasi…"
                          : userLocation
                            ? "Lokasi aktif"
                            : "Gunakan lokasi saya"}
                      </span>
                    </button>
                  </div>

                  {activeFallbackMessage && (
                    <p className="place-search-notice small" role="status">
                      {activeFallbackMessage}
                    </p>
                  )}

                  {isSearching ? (
                    <div className="place-search-loading" role="status">
                      <Loader2 size={18} className="place-search-spinner" />
                      <span>Mencari tempat sesuai filter…</span>
                    </div>
                  ) : searchError ? (
                    <div className="place-search-empty">
                      <p className="error" role="alert">
                        {searchError}
                      </p>
                      <button
                        type="button"
                        className="text-button"
                        onClick={() => {
                          searchInputRef.current?.focus();
                          setIsSearching(true);
                          setSearchAttempt((attempt) => attempt + 1);
                        }}
                      >
                        Coba lagi
                      </button>
                    </div>
                  ) : searchResults.length === 0 && hasSearched ? (
                    <div className="place-search-empty" role="status">
                      <p className="place-search-empty-title">
                        Tidak ada tempat yang cocok
                      </p>
                      <p className="small muted">
                        Coba ubah kata kunci, kurangi filter fasilitas, atau atur ulang pencarian.
                      </p>
                      <button
                        type="button"
                        className="button secondary place-empty-reset-btn"
                        onClick={handleResetAll}
                      >
                        Reset filter
                      </button>
                    </div>
                  ) : (
                    matches.length > 0 && (
                      <>
                        <p className="place-search-summary small muted" role="status">
                          Menampilkan {matches.length} dari {searchTotal} tempat
                        </p>
                        <ul className="place-search-list">
                          {matches.map(({ place, score, categoryMatches }) => {
                            const facilityChips = availableFacilityLabels(
                              place.accessibilityAttributes,
                            );
                            const distanceLabel = formatDistanceMeters(
                              place.distanceMeters,
                            );
                            return (
                              <li key={place.id} className="place-search-list-row">
                                <button
                                  type="button"
                                  className="place-search-item-btn"
                                  onClick={() => handleSelectPlace(place)}
                                >
                                  <div className="place-search-item-info">
                                    <div className="place-search-item-header">
                                      <span className="place-search-item-name">
                                        {place.name}
                                      </span>
                                      <span
                                        className={`place-search-badge ${place.dataSource}`}
                                      >
                                        {place.dataSource === "manual"
                                          ? "Manual"
                                          : "OSM"}
                                      </span>
                                      {distanceLabel && (
                                        <span className="place-distance-badge">
                                          {distanceLabel}
                                        </span>
                                      )}
                                    </div>
                                    <p className="place-search-item-sub small muted">
                                      {[
                                        categoryDisplayLabel(place.category),
                                        place.address,
                                      ]
                                        .filter(Boolean)
                                        .join(" · ")}
                                    </p>
                                    {facilityChips.length > 0 && (
                                      <div className="place-result-facilities">
                                        {facilityChips.slice(0, 4).map((label) => (
                                          <span
                                            key={label}
                                            className="place-facility-chip"
                                          >
                                            {label}
                                          </span>
                                        ))}
                                        {facilityChips.length > 4 && (
                                          <span className="place-facility-chip">
                                            +{facilityChips.length - 4}
                                          </span>
                                        )}
                                      </div>
                                    )}
                                    {(preferences.needs.length > 0 ||
                                      categoryMatches) && (
                                      <p className="place-search-match small">
                                        {preferences.needs.length > 0 &&
                                          (score === null ? (
                                            <span className="muted">
                                              Data fasilitas belum cukup
                                            </span>
                                          ) : (
                                            <span className="place-match-score">
                                              <strong>{score}%</strong> kecocokan
                                              fasilitas
                                            </span>
                                          ))}
                                        {categoryMatches && (
                                          <span>Jenis pilihanmu</span>
                                        )}
                                      </p>
                                    )}
                                  </div>
                                  <div className="place-search-item-status-wrapper">
                                    <span
                                      className={`places-legend-icon ${place.accessibilityStatus}`}
                                      aria-hidden="true"
                                      title={
                                        accessibilityStatusMeta[
                                          place.accessibilityStatus
                                        ].label
                                      }
                                    >
                                      {statusStyle[place.accessibilityStatus].glyph}
                                    </span>
                                    <span className="place-search-status-text small">
                                      {
                                        accessibilityStatusMeta[
                                          place.accessibilityStatus
                                        ].label
                                      }
                                    </span>
                                  </div>
                                </button>
                                <div className="place-search-item-footer">
                                  <Link
                                    className="place-result-detail-link small"
                                    href={`/tempat/${place.id}`}
                                  >
                                    Lihat detail tempat
                                  </Link>
                                </div>
                              </li>
                            );
                          })}
                        </ul>
                      </>
                    )
                  )}
                </>
              ) : (
                /* PBI-08: Tampilan Riwayat Pencarian Terakhir */
                <div className="place-history-section">
                  <div className="place-history-header">
                    <span className="small muted">Riwayat pencarian terakhir</span>
                    {searchHistory.length > 0 && (
                      <button
                        type="button"
                        className="text-button small"
                        onClick={handleClearAllHistory}
                      >
                        Hapus semua
                      </button>
                    )}
                  </div>

                  {historyState === "loading" ? (
                    <div className="place-search-loading" role="status">
                      <Loader2 size={16} className="place-search-spinner" />
                      <span>Memuat riwayat pencarian…</span>
                    </div>
                  ) : historyState === "error" ? (
                    <div className="place-search-empty">
                      <p className="error small" role="alert">
                        {historyError || "Riwayat pencarian belum bisa dimuat."}
                      </p>
                      <button
                        type="button"
                        className="text-button"
                        onClick={() => {
                          setHistoryState("loading");
                          setHistoryError("");
                          setHistoryReloadKey((key) => key + 1);
                        }}
                      >
                        Coba lagi
                      </button>
                    </div>
                  ) : searchHistory.length === 0 ? (
                    <div className="place-search-empty" role="status">
                      <p className="place-search-empty-title">
                        Belum ada riwayat pencarian
                      </p>
                      <p className="small muted">
                        Pencarian dan kombinasi filter yang kamu jalankan akan muncul di sini agar mudah dipakai ulang.
                      </p>
                    </div>
                  ) : (
                    <ul className="place-history-list">
                      {searchHistory.map((entry) => {
                        const pills = summarizeCriteriaLabels(entry);
                        const title = entry.query || "Filter tempat";
                        return (
                          <li key={entry.id} className="place-history-item">
                            <button
                              type="button"
                              className="place-history-apply-btn"
                              onClick={() => handleApplyHistory(entry)}
                            >
                              <Clock
                                size={15}
                                className="place-history-icon"
                                aria-hidden="true"
                              />
                              <div className="place-history-info">
                                <span className="place-history-title">
                                  {title}
                                </span>
                                {pills.length > 0 && (
                                  <div className="place-active-chips">
                                    {pills.map((label) => (
                                      <span key={label} className="place-chip">
                                        {label}
                                      </span>
                                    ))}
                                  </div>
                                )}
                              </div>
                              <span className="small muted place-history-count">
                                {entry.resultCount} hasil
                              </span>
                            </button>
                            <button
                              type="button"
                              className="place-history-delete-btn"
                              aria-label={`Hapus riwayat ${title}`}
                              onClick={() => handleDeleteHistoryItem(entry.id)}
                            >
                              <Trash2 size={15} aria-hidden="true" />
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        <SearchFilterPanel
          signedIn={signedIn}
          criteria={criteria}
          savedFilters={savedFilters}
          savedFiltersState={savedFiltersState}
          savedFiltersError={savedFiltersError}
          onApplyCriteria={handleApplyCriteria}
          onResetCriteria={handleResetAll}
          onReloadFilters={() => {
            setSavedFiltersState("loading");
            setSavedFiltersError("");
            setFiltersReloadKey((key) => key + 1);
          }}
          onSavedFiltersChange={setSavedFilters}
        />

        {signedIn && (
          <PreferencesPanel preferences={preferences} unavailable={preferencesUnavailable} />
        )}
      </div>

      {map && (
        <section
          className="places-panel"
          aria-label="Legenda dan daftar tempat"
        >
          <h2 className="places-panel-title">Legenda peta</h2>
          <ul className="places-legend">
            {counts.map(({ status, total }) => (
              <li key={status}>
                <span
                  className={`places-legend-icon ${status}`}
                  aria-hidden="true"
                >
                  {statusStyle[status].glyph}
                </span>
                <span>{accessibilityStatusMeta[status].label}</span>
                <span className="places-legend-count">{total}</span>
              </li>
            ))}
          </ul>
          <p className="places-panel-status small" role="status">
            {isFilterMode ? (
              isSearching ? (
                "Menyaring tempat…"
              ) : places.length ? (
                `${places.length} hasil`
              ) : (
                "Tidak ada tempat yang cocok dengan filter aktif."
              )
            ) : (
              <>
                {state === "loading" && "Memuat tempat…"}
                {state === "ready" &&
                  (places.length
                    ? `${places.length} tempat di area ini.${truncated ? " Perbesar peta untuk melihat semua tempat." : ""}`
                    : "Belum ada data tempat di area ini.")}
              </>
            )}
          </p>
          {isFilterMode && (
            <button
              type="button"
              className="text-button small"
              onClick={handleResetAll}
            >
              Reset filter peta
            </button>
          )}
          {state === "error" && !isFilterMode && (
            <div className="places-panel-error">
              <p className="error small" role="alert">
                Data tempat belum bisa dimuat.
              </p>
              <button
                type="button"
                className="text-button"
                onClick={() => {
                  setState("loading");
                  setReloadKey((key) => key + 1);
                }}
              >
                Muat ulang tempat
              </button>
            </div>
          )}
          {places.length > 0 && (
            <details className="places-list">
              <summary className="text-button">
                {isFilterMode
                  ? "Daftar hasil pencarian"
                  : "Daftar tempat"}
              </summary>
              <ul>
                {places.slice(0, LIST_LIMIT).map((place) => (
                  <li key={place.id}>
                    <button
                      type="button"
                      onClick={(event) =>
                        openFromList(place, event.currentTarget)
                      }
                    >
                      <span className="places-list-name">{place.name}</span>
                      <span className="small muted">
                        {
                          accessibilityStatusMeta[place.accessibilityStatus]
                            .label
                        }
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
              {places.length > LIST_LIMIT && (
                <p className="small muted">
                  Menampilkan {LIST_LIMIT} tempat pertama.
                </p>
              )}
            </details>
          )}
          <p className="places-attribution small muted">
            Data tempat ©{" "}
            <a
              href="https://www.openstreetmap.org/copyright"
              target="_blank"
              rel="noopener noreferrer"
            >
              kontributor OpenStreetMap
            </a>
          </p>
        </section>
      )}

      {/* Preview Card Tempat yang Dipilih */}
      {selected && (
        <section
          className="place-card"
          aria-labelledby="place-card-title"
          onKeyDown={(event) => {
            if (event.key === "Escape") closeCard();
          }}
        >
          <div className="place-card-head">
            <div className="place-card-title-group">
              <h2 id="place-card-title" ref={cardHeadingRef} tabIndex={-1}>
                {selected.name}
              </h2>
              <span className={`place-search-badge ${selected.dataSource}`}>
                {selected.dataSource === "manual" ? "Manual" : "OSM"}
              </span>
            </div>
            <button type="button" className="text-button" onClick={closeCard}>
              Tutup
              <span className="places-visually-hidden">
                {" "}
                detail {selected.name}
              </span>
            </button>
          </div>

          <div className="place-card-actions-bar">
            {!signedIn ? (
              <LoginPrompt className="button secondary" description="Masuk ke akun Aksesin untuk menyimpan lokasi ini.">
                Simpan lokasi
              </LoginPrompt>
            ) : savedPlaceIds.includes(selected.id) ? (
              <div className="place-card-save">
                <p className="small" role="status">
                  Lokasi tersimpan.
                </p>
                <Link className="place-card-link small" href="/lokasi-tersimpan">
                  Kelola lokasi tersimpan
                </Link>
              </div>
            ) : (
              <ActionForm
                key={selected.id}
                className="place-card-save"
                action={() => addSavedPlace(selected.id)}
              >
                {(pending, error) => (
                  <>
                    <button
                      type="submit"
                      className="button primary"
                      disabled={pending}
                    >
                      {pending ? "Menyimpan…" : "Simpan lokasi"}
                    </button>
                    {error && (
                      <p className="error small" role="alert">
                        {error}
                      </p>
                    )}
                  </>
                )}
              </ActionForm>
            )}

            {signedIn ? (
              <button
                type="button"
                className="report-location-trigger"
                onClick={() => setIsReportModalOpen(true)}
              >
                <Flag size={14} aria-hidden="true" />
                Laporkan lokasi
              </button>
            ) : (
              <LoginPrompt className="report-location-trigger" description="Masuk ke akun Aksesin untuk melaporkan lokasi ini.">
                <Flag size={14} aria-hidden="true" />
                Laporkan lokasi
              </LoginPrompt>
            )}
          </div>

          <div className="place-card-meta-list small">
            {selected.category && (
              <p>
                <span className="muted">Kategori: </span>
                <strong>{categoryDisplayLabel(selected.category)}</strong>
              </p>
            )}
            {selected.address && (
              <p>
                <span className="muted">Alamat: </span>
                <span>{selected.address}</span>
              </p>
            )}
            {formatDistanceMeters(selected.distanceMeters) && (
              <p>
                <span className="muted">Jarak: </span>
                <strong>{formatDistanceMeters(selected.distanceMeters)}</strong>
              </p>
            )}
          </div>

          <div className="place-card-status-row">
            <span
              className={`places-legend-icon ${selected.accessibilityStatus}`}
              aria-hidden="true"
            >
              {statusStyle[selected.accessibilityStatus].glyph}
            </span>{" "}
            <strong>
              {accessibilityStatusMeta[selected.accessibilityStatus].label}
            </strong>
          </div>

          {selectedMatch && hasPreferences && (
            <section className="place-match-details">
              <h3>Kecocokan preferensi</h3>
              {selectedMatch.categoryMatches && (
                <p className="small">Termasuk jenis tempat pilihanmu.</p>
              )}
              {selectedMatch.facilities.length > 0 && (
                <>
                  <p className="small">
                    {selectedMatch.score === null ? (
                      "Data fasilitas belum cukup untuk dihitung."
                    ) : (
                      <span className="place-match-overview">
                        <strong>{selectedMatch.score}%</strong> kecocokan
                        fasilitas
                      </span>
                    )}
                  </p>
                  <dl>
                    {selectedMatch.facilities.map(({ need, label, status }) => (
                      <div key={need}>
                        <dt>{label}</dt>
                        <dd>{status}</dd>
                      </div>
                    ))}
                  </dl>
                  {selectedMatch.score !== null && (
                    <p className="small muted">
                      Skor menghitung fasilitas yang tercatat tersedia sesuai
                      urutan prioritasmu.
                    </p>
                  )}
                </>
              )}
              {!selectedMatch.facilities.length &&
                !selectedMatch.categoryMatches && (
                  <p className="small">Di luar jenis tempat pilihanmu.</p>
                )}
            </section>
          )}

          <div className="place-card-facilities">
            <h3 className="place-card-facilities-title small">
              Fasilitas Aksesibilitas
            </h3>
            {attributes.length ? (
              <dl className="place-card-attributes">
                {attributes.map((key) => (
                  <div key={key}>
                    <dt>{attributeLabels[key]}</dt>
                    <dd>
                      {attributeValueLabel(
                        selected.accessibilityAttributes[key]!,
                      )}
                    </dd>
                  </div>
                ))}
              </dl>
            ) : (
              <p className="small muted">
                Belum ada informasi fasilitas aksesibilitas spesifik.
              </p>
            )}
          </div>

          {/* Fitur Review & Rating Aksesibilitas */}
          <PlaceReviewsView placeId={selected.id} placeName={selected.name} />

          <p className="small muted">
            Sumber:{" "}
            {selected.dataSource === "manual"
              ? "Manual (Admin Aksesin)"
              : "OpenStreetMap"}
            . Kondisi tempat bisa berubah, pastikan kembali sebelum berkunjung.
          </p>

          <Link className="place-card-link small" href={`/tempat/${selected.id}`}>
            Lihat detail tempat
          </Link>

          {link && (
            <a
              className="place-card-link small"
              href={link}
              target="_blank"
              rel="noopener noreferrer"
            >
              Lihat di OpenStreetMap
              <span className="places-visually-hidden">
                {" "}
                (membuka tab baru)
              </span>
            </a>
          )}
        </section>
      )}

      {signedIn && selected && (
        <ReportLocationModal
          key={`report-${selected.id}`}
          placeId={selected.id}
          placeName={selected.name}
          placeAddress={selected.address}
          isOpen={isReportModalOpen}
          onClose={() => setIsReportModalOpen(false)}
        />
      )}
    </>
  );
}

export function AccessibilityMap({
  center,
  zoom,
  label,
  ...props
}: PlaceLayerProps & {
  center: [number, number];
  zoom: number;
  label: string;
}) {
  return (
    <Map center={center} zoom={zoom} label={label}>
      {(map) => <PlaceLayer map={map} {...props} />}
    </Map>
  );
}
