"use client";

import { useState } from "react";
import { Flag } from "lucide-react";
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

  if (!signedIn) return null;

  return (
    <>
      <button
        type="button"
        className="report-location-trigger"
        onClick={() => setOpen(true)}
      >
        <Flag size={14} aria-hidden="true" />
        Report Location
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
