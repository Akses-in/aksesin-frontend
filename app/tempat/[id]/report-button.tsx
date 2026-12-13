"use client";

import { useState } from "react";
import { Flag } from "lucide-react";
import { LoginPrompt } from "../../_components/login-prompt";
import { ReportLocationModal } from "../../beranda/report-location-modal";

export function PlaceDetailReportButton({
  placeId,
  placeName,
  placeAddress,
  signedIn,
}: {
  placeId: string;
  placeName: string;
  placeAddress?: string;
  signedIn: boolean;
}) {
  const [open, setOpen] = useState(false);

  if (!signedIn) {
    return (
      <LoginPrompt className="report-location-trigger" description="Masuk ke akun Aksesin untuk melaporkan lokasi ini.">
        <Flag size={14} aria-hidden="true" />
        Laporkan lokasi
      </LoginPrompt>
    );
  }

  return (
    <>
      <button
        type="button"
        className="report-location-trigger"
        onClick={() => setOpen(true)}
      >
        <Flag size={14} aria-hidden="true" />
        Laporkan lokasi
      </button>
      <ReportLocationModal
        placeId={placeId}
        placeName={placeName}
        placeAddress={placeAddress}
        isOpen={open}
        onClose={() => setOpen(false)}
      />
    </>
  );
}
