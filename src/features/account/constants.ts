export const LEAVE_COUPLE_CONFIRMATION = "UNPAIR";
export const ACCOUNT_DELETION_CONFIRMATION = "DELETE";
export const ACCOUNT_DELETION_REASON_MAX_LENGTH = 500;

export const ACCOUNT_DELETION_REQUEST_STATUSES = [
  "pending",
  "processing",
  "completed",
  "canceled",
  "failed",
] as const;

export const DATA_EXPORT_REQUEST_STATUSES = [
  "requested",
  "processing",
  "completed",
  "failed",
  "canceled",
] as const;

export const REPORT_DETAILS_MAX_LENGTH = 1000;

export const REPORT_REASONS = [
  { value: "harassment", label: "Harassment or bullying" },
  { value: "inappropriate_content", label: "Something they shared" },
  { value: "safety_concern", label: "I'm worried about my safety" },
  { value: "other", label: "Something else" },
] as const;

export type ReportReason = (typeof REPORT_REASONS)[number]["value"];
