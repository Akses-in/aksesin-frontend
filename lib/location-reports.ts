export const reportCategories = [
  "scam",
  "inaccurate_info",
  "closed",
  "mismatch_facilities",
  "poor_service",
  "suspicious",
  "other",
] as const;

export type ReportCategory = (typeof reportCategories)[number];

export const reportCategoryLabels: Record<ReportCategory, string> = {
  scam: "Scam / Penipuan",
  inaccurate_info: "Informasi Lokasi Tidak Akurat",
  closed: "Lokasi Sudah Tutup",
  mismatch_facilities: "Fasilitas Tidak Sesuai",
  poor_service: "Pelayanan Buruk",
  suspicious: "Lokasi Mencurigakan",
  other: "Lainnya",
};

export const reportStatuses = [
  "pending",
  "approved",
  "rejected",
  "revision_required",
] as const;

export type ReportStatus = (typeof reportStatuses)[number];

export const reportStatusMeta: Record<
  ReportStatus,
  { label: string; badgeClass: string; description: string }
> = {
  pending: {
    label: "Pending",
    badgeClass: "badge report-status-pending",
    description: "Laporan sedang menunggu pemeriksaan admin.",
  },
  approved: {
    label: "Approved",
    badgeClass: "badge report-status-approved",
    description: "Laporan diterima dan diverifikasi oleh admin.",
  },
  rejected: {
    label: "Rejected",
    badgeClass: "badge report-status-rejected",
    description: "Laporan ditolak oleh admin.",
  },
  revision_required: {
    label: "Revision Required",
    badgeClass: "badge report-status-revision",
    description: "Admin meminta Anda memperbaiki dan melengkapi laporan.",
  },
};

export const REPORT_BASE_POINTS = 50;
export const REPORT_PHOTO_BONUS_POINTS = 10;
export const MAX_REPORT_IMAGE_BYTES = 2 * 1024 * 1024;
export const MAX_REPORT_IMAGES = 5;

export type ReportImage = {
  id: string;
  reportId: string;
  userId: string;
  fileName: string;
  mimeType: "image/jpeg" | "image/png";
  fileSize: number;
  imageData: string;
  createdAt: string;
};

export type ReportHistory = {
  id: string;
  reportId: string;
  actorId: string | null;
  actorName: string;
  actorRole: "user" | "admin" | "system";
  previousStatus: ReportStatus | null;
  newStatus: ReportStatus;
  note: string;
  createdAt: string;
};

export type LocationReport = {
  id: string;
  userId: string;
  userName: string;
  userAvatarUrl: string | null;
  placeId: string;
  placeName: string;
  placeCategory: string;
  placeAddress: string;
  latitude: number | null;
  longitude: number | null;
  category: ReportCategory;
  categoryLabel: string;
  reason: string;
  status: ReportStatus;
  statusLabel: string;
  adminId: string | null;
  adminName: string | null;
  adminNote: string;
  pointsAwarded: number;
  reviewedAt: string | null;
  createdAt: string;
  updatedAt: string;
  images: ReportImage[];
  history: ReportHistory[];
};

export type AdminReportSummary = {
  id: string;
  userId: string;
  userName: string;
  userAvatarUrl: string | null;
  placeId: string;
  placeName: string;
  placeCategory: string;
  placeAddress: string;
  category: ReportCategory;
  categoryLabel: string;
  status: ReportStatus;
  statusLabel: string;
  pointsAwarded: number;
  photoCount: number;
  createdAt: string;
  updatedAt: string;
};

export type AdminReportListResult = {
  items: AdminReportSummary[];
  total: number;
  page: number;
  pageSize: number;
  statusCounts: Record<ReportStatus, number>;
};

export type PointTransaction = {
  id: string;
  userId: string;
  reportId: string;
  placeName: string;
  basePoints: number;
  bonusPoints: number;
  totalPoints: number;
  description: string;
  createdAt: string;
};

export type LeaderboardEntry = {
  rank: number;
  userId: string;
  displayName: string;
  totalPoints: number;
  approvedReports: number;
  isCurrentUser: boolean;
};

export type UserPointsSummary = {
  totalPoints: number;
  totalReports: number;
  approvedReports: number;
  rejectedReports: number;
  pendingReports: number;
  revisionRequiredReports: number;
  transactions: PointTransaction[];
  leaderboard: LeaderboardEntry[];
};

export type ReportNotificationType =
  | "report_submitted"
  | "report_approved"
  | "report_rejected"
  | "report_revision_required"
  | "points_awarded";

export type ReportNotification = {
  id: string;
  userId: string;
  type: ReportNotificationType;
  title: string;
  message: string;
  reportId: string | null;
  deepLink: string;
  isRead: boolean;
  createdAt: string;
  readAt: string | null;
};

export function validateAndReadReportImage(
  file: File,
): Promise<{ fileName: string; dataUrl: string }> {
  return new Promise((resolve, reject) => {
    const allowedTypes = new Set(["image/jpeg", "image/png"]);
    if (!allowedTypes.has(file.type)) {
      reject(new Error(`File "${file.name}" harus berformat JPG, JPEG, atau PNG.`));
      return;
    }
    if (file.size > MAX_REPORT_IMAGE_BYTES) {
      reject(new Error(`Ukuran "${file.name}" melebihi batas maksimal 2 MB.`));
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== "string") {
        reject(new Error(`Gagal membaca "${file.name}".`));
        return;
      }
      resolve({
        fileName: file.name.slice(0, 200) || "evidence.jpg",
        dataUrl: reader.result,
      });
    };
    reader.onerror = () => reject(new Error(`Gagal membaca "${file.name}".`));
    reader.readAsDataURL(file);
  });
}

export function canUserEditReport(status: ReportStatus): boolean {
  return status === "pending" || status === "revision_required";
}
