export type AgencyApprovalState = "none" | "pending" | "rejected" | "approved";

export interface AgentApprovalInput {
  role?: string | null;
  agencyId?: string | null;
  agentProfile?: {
    affiliationType?: string | null;
    requestedAgencyId?: string | null;
    agencyId?: string | null;
    agencyName?: string | null;
    isVerifiedByAgency?: boolean | null;
  } | null;
}

export const AGENT_GUEST_RESTRICTION_MESSAGE =
  "تا زمانی که دپارتمان املاک انتخاب‌شده درخواست عضویت شما را تأیید نکند، حساب شما در حالت کاربر مهمان قرار دارد و فقط امکان مشاهده آگهی‌ها را دارید. برای استفاده از امکانات سایت باید منتظر تأیید املاک بمانید یا از پروفایل خود به‌عنوان مشاور شخصی مستقل ادامه دهید.";

/**
 * Determines the agency affiliation approval state of an agent account:
 * - "pending": agent claimed an agency on signup and is awaiting manager approval (restricted to guest)
 * - "rejected": agency rejected the request; agent must explicitly switch to personal/independent (restricted to guest)
 * - "approved": agent is verified by their agency
 * - "none": non-agent, or independent/personal agent
 */
export function getAgentAgencyApprovalState(
  user: AgentApprovalInput | null | undefined
): AgencyApprovalState {
  if (!user || user.role !== "agent") return "none";
  const ap = user.agentProfile;
  if (!ap) return "none";
  if (ap.affiliationType === "agency") {
    if (ap.isVerifiedByAgency) return "approved";
    if (ap.requestedAgencyId) return "pending";
    if (!ap.agencyId && !user.agencyId) return "rejected";
    return "pending";
  }
  return "none";
}

/**
 * Returns true when an agent claimed affiliation with an agency that has NOT approved them yet.
 * While true, the user is strictly treated as a guest across the platform.
 */
export function isAgentRestrictedAsGuest(
  user: AgentApprovalInput | null | undefined
): boolean {
  const state = getAgentAgencyApprovalState(user);
  return state === "pending" || state === "rejected";
}
