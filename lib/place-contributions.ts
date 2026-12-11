export const contributionStatuses = {
  pending: { label: "Menunggu peninjauan", badge: "badge warning" },
  approved: { label: "Disetujui", badge: "badge active" },
  rejected: { label: "Ditolak", badge: "badge danger" },
} as const;

export type ContributionStatus = keyof typeof contributionStatuses;

export type ContributionSummary = {
  id: string;
  name: string;
  category: string;
  address: string;
  notes: string;
  status: ContributionStatus;
  submitted_at: string;
  rejection_reason: string | null;
};
