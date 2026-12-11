"use client";

import { useEffect, useState } from "react";
import { Marker, type Map as MapLibreMap, type MapMouseEvent } from "maplibre-gl";
import Link from "next/link";
import { Map } from "@/components/ui/map";
import { ActionForm } from "../_components/action-form";
import { submitContribution } from "./actions";

function LocationPin({ map, latitude, longitude, onSelect }: {
  map: MapLibreMap | null;
  latitude: string;
  longitude: string;
  onSelect: (event: MapMouseEvent) => void;
}) {
  useEffect(() => {
    if (!map) return;
    map.on("click", onSelect);
    return () => { map.off("click", onSelect); };
  }, [map, onSelect]);

  useEffect(() => {
    if (!map || !latitude || !longitude) return;
    const lat = Number(latitude);
    const lng = Number(longitude);
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) return;
    const marker = new Marker().setLngLat([lng, lat]).addTo(map);
    return () => { marker.remove(); };
  }, [map, latitude, longitude]);
  return null;
}

export function ContributionForm() {
  const [latitude, setLatitude] = useState("");
  const [longitude, setLongitude] = useState("");

  return (
    <ActionForm action={submitContribution} className="panel page-stack contribution-form">
      {(pending, error) => (
        <>
          <label className="field">Nama lokasi
            <input className="input-shell" name="name" required maxLength={200} />
          </label>
          <label className="field">Kategori
            <input className="input-shell" name="category" placeholder="Contoh: Rumah sakit" required maxLength={80} />
          </label>
          <label className="field">Alamat
            <input className="input-shell" name="address" required maxLength={300} />
          </label>
          <fieldset className="page-stack contribution-coordinates">
            <legend>Titik lokasi</legend>
            <p className="small muted">Klik peta atau isi koordinat lokasi di wilayah Jakarta.</p>
            <div className="home-map contribution-picker">
              <Map center={[106.8224, -6.194]} zoom={13} label="Pilih titik lokasi kontribusi">
                {(map) => <LocationPin map={map} latitude={latitude} longitude={longitude} onSelect={({ lngLat }) => {
                  setLatitude(lngLat.lat.toFixed(6));
                  setLongitude(lngLat.lng.toFixed(6));
                }} />}
              </Map>
            </div>
            <div className="contribution-coordinate-fields">
              <label className="field">Latitude
                <input className="input-shell" name="latitude" type="number" step="any" min={-6.4} max={-6.07}
                  value={latitude} onChange={(event) => setLatitude(event.target.value)} required />
              </label>
              <label className="field">Longitude
                <input className="input-shell" name="longitude" type="number" step="any" min={106.65} max={107}
                  value={longitude} onChange={(event) => setLongitude(event.target.value)} required />
              </label>
            </div>
          </fieldset>
          <label className="field">Catatan aksesibilitas
            <textarea className="input-shell" name="notes" rows={4} required maxLength={1000}
              placeholder="Contoh: Pintu masuk memiliki ramp dan tersedia toilet aksesibel." />
          </label>
          <label className="field">Foto lokasi
            <span className="small muted">Pilih 1–3 foto JPG, PNG, atau WebP. Maksimal 1 MB per foto.</span>
            <input className="input-shell" name="photos" type="file" multiple accept="image/jpeg,image/png,image/webp" required />
          </label>
          {error && <p className="error" role="alert">{error}</p>}
          <div className="notification-actions">
            <button type="submit" className="button primary" disabled={pending}>
              {pending ? "Mengirim kontribusi…" : "Kirim kontribusi"}
            </button>
            <Link className="button secondary" href="/beranda">Batal</Link>
          </div>
        </>
      )}
    </ActionForm>
  );
}
