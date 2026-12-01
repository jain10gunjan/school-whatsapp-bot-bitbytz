/**
 * Vidya Niketan table names.
 * Isolated from Bank Fincorp (`Lead`, `AdminUser`, `MessageLog`, …) on the same DB host.
 */
export const T = {
  AdminUser: "VnAdminUser",
  Lead: "VnLead",
  MessageLog: "VnMessageLog",
  AppSetting: "VnAppSetting",
  /** Legacy bank-only names kept for unused leftover routes; school app must not write these. */
  DemoSlot: "DemoSlot",
  Enrollment: "Enrollment",
  Payment: "Payment",
  Attendance: "Attendance",
  ReferralReward: "ReferralReward",
  SchoolSeat: "SchoolSeat",
  VisitSlot: "VisitSlot",
  BusRoute: "BusRoute",
  MediaAsset: "MediaAsset",
  Campaign: "VnCampaign",
  CampaignSend: "VnCampaignSend",
} as const;
