/**
 * Multi-Tier Administrative RBAC & Permission Matrix for YeKhoone CMS and Admin Command Center.
 *
 * Roles (only apply when User.role === "admin"):
 * - super_admin : Full platform governance (Maintenance Mode, Feature Flags, Team Roles, CMS, Moderation, Audit Logs)
 * - editor      : Content & CMS studio owner (Hero, Menus, Footer, Announcement Bar, SEO, Media, Publish/Schedule/Rollback)
 * - moderator   : Marketplace moderation (Properties, Violation Reports, Agencies, Role Upgrade Requests, Read-only Users)
 * - seo_manager     : SEO, Hero copy/alt, Announcement Bar & Footer editorial drafts + Preview + SEO publishing
 * - finance_manager : Accounting, immutable ledger, invoices, VAT, P&L, payment links & gateway reports
 */

export type AdminRole =
  | "super_admin"
  | "editor"
  | "moderator"
  | "seo_manager"
  | "finance_manager";

export const VALID_ADMIN_ROLES: readonly AdminRole[] = [
  "super_admin",
  "editor",
  "moderator",
  "seo_manager",
  "finance_manager",
] as const;

export type CmsConfigSectionKey =
  | "hero"
  | "header"
  | "announcementBar"
  | "footer"
  | "maintenance"
  | "featureFlags"
  | "seo";

export type AdminPermission =
  | "admin:overview"
  | "users:read"
  | "users:manage"
  | "users:manage_admin_roles"
  | "moderation:properties"
  | "moderation:reports"
  | "moderation:agencies"
  | "moderation:role_requests"
  | "audit:read"
  | "cms:read"
  | "cms:preview"
  | "cms:edit_content"
  | "cms:edit_seo"
  | "cms:upload_media"
  | "cms:publish"
  | "cms:publish_seo"
  | "cms:manage_maintenance"
  | "cms:manage_flags"
  | "modules:manage"
  | "finance:read"
  | "finance:write"
  | "finance:export";

export const ADMIN_ROLE_META: Record<
  AdminRole,
  { label: string; shortLabel: string; description: string; badgeClass: string }
> = {
  super_admin: {
    label: "مدیر ارشد کل (Super Admin)",
    shortLabel: "مدیر ارشد کل",
    description:
      "دسترسی کامل به کل سامانه: تنظیمات حیاتی، حالت تعمیرات، کلیدهای قابلیت، مدیریت نقش‌های تیم، ممیزی و CMS",
    badgeClass: "bg-amber-500/20 text-amber-300 border-amber-500/40",
  },
  editor: {
    label: "سردبیر و مدیر محتوا (Editor)",
    shortLabel: "سردبیر محتوا",
    description:
      "مدیریت کامل هیرو، منوهای هدر و فوتر، نوار اعلان، آپلود رسانه، پیش‌نمایش زنده، انتشار، زمان‌بندی و بازگشت نسخه",
    badgeClass: "bg-emerald-500/20 text-emerald-300 border-emerald-500/40",
  },
  moderator: {
    label: "ناظر و ممیز آگهی (Moderator)",
    shortLabel: "ناظر ممیزی",
    description:
      "بررسی و تأیید فایل‌های ملکی، رسیدگی به گزارش‌های تخلف، احراز دپارتمان‌ها و درخواست‌های ارتقای رسته",
    badgeClass: "bg-sky-500/20 text-sky-300 border-sky-500/40",
  },
  seo_manager: {
    label: "مدیر سئو و برندینگ (SEO Manager)",
    shortLabel: "مدیر سئو",
    description:
      "بهینه‌سازی عنوان و متادیتای سئو، تصویر OG، متون هیرو، نوار اعلان و لینک‌های فوتر همراه با پیش‌نمایش زنده",
    badgeClass: "bg-violet-500/20 text-violet-300 border-violet-500/40",
  },
  finance_manager: {
    label: "مدیر مالی و حسابداری (Finance Manager)",
    shortLabel: "مدیر مالی",
    description:
      "مدیریت دفتر کل اسناد، صدور و وصول فاکتورها، مالیات ارزش افزوده، گزارش سود و زیان و لینک‌های درگاه بانکی",
    badgeClass: "bg-teal-500/20 text-teal-300 border-teal-500/40",
  },
};

const ROLE_PERMISSION_SETS: Record<AdminRole, readonly AdminPermission[]> = {
  super_admin: [
    "admin:overview",
    "users:read",
    "users:manage",
    "users:manage_admin_roles",
    "moderation:properties",
    "moderation:reports",
    "moderation:agencies",
    "moderation:role_requests",
    "audit:read",
    "cms:read",
    "cms:preview",
    "cms:edit_content",
    "cms:edit_seo",
    "cms:upload_media",
    "cms:publish",
    "cms:publish_seo",
    "cms:manage_maintenance",
    "cms:manage_flags",
    "modules:manage",
    "finance:read",
    "finance:write",
    "finance:export",
  ],
  editor: [
    "admin:overview",
    "cms:read",
    "cms:preview",
    "cms:edit_content",
    "cms:edit_seo",
    "cms:upload_media",
    "cms:publish",
    "cms:publish_seo",
  ],
  moderator: [
    "admin:overview",
    "users:read",
    "moderation:properties",
    "moderation:reports",
    "moderation:agencies",
    "moderation:role_requests",
  ],
  seo_manager: [
    "admin:overview",
    "cms:read",
    "cms:preview",
    "cms:edit_seo",
    "cms:upload_media",
    "cms:publish_seo",
  ],
  finance_manager: [
    "admin:overview",
    "finance:read",
    "finance:write",
    "finance:export",
  ],
};

export function isValidAdminRole(value: unknown): value is AdminRole {
  return typeof value === "string" && (VALID_ADMIN_ROLES as readonly string[]).includes(value);
}

/**
 * Resolves the effective AdminRole for a user.
 * Backwards-compatible: any user with `role === "admin"` and `adminRole === null` defaults to `"super_admin"`.
 */
export function resolveAdminRole(
  role?: string | null,
  adminRole?: string | null
): AdminRole | null {
  if (role !== "admin") return null;
  if (isValidAdminRole(adminRole)) return adminRole;
  return "super_admin";
}

export function getPermissionsForAdminRole(adminRole: AdminRole | null): AdminPermission[] {
  if (!adminRole) return [];
  return [...ROLE_PERMISSION_SETS[adminRole]];
}

export function hasAdminPermission(
  adminRole: AdminRole | null,
  permission: AdminPermission
): boolean {
  if (!adminRole) return false;
  return ROLE_PERMISSION_SETS[adminRole].includes(permission);
}

export function hasAnyAdminPermission(
  adminRole: AdminRole | null,
  permissions: readonly AdminPermission[]
): boolean {
  if (!adminRole) return false;
  const set = ROLE_PERMISSION_SETS[adminRole];
  return permissions.some((p) => set.includes(p));
}

export function canEditCmsSection(
  adminRole: AdminRole | null,
  section: CmsConfigSectionKey
): boolean {
  if (!adminRole) return false;
  switch (section) {
    case "maintenance":
      return hasAdminPermission(adminRole, "cms:manage_maintenance");
    case "featureFlags":
      return hasAdminPermission(adminRole, "cms:manage_flags");
    case "header":
      return hasAdminPermission(adminRole, "cms:edit_content");
    case "hero":
    case "announcementBar":
    case "footer":
    case "seo":
      return hasAnyAdminPermission(adminRole, ["cms:edit_content", "cms:edit_seo"]);
    default:
      return false;
  }
}

export function canPublishCmsSections(
  adminRole: AdminRole | null,
  changedSections: readonly CmsConfigSectionKey[]
): boolean {
  if (!adminRole) return false;
  if (adminRole === "super_admin") return true;
  // Non-super-admins can NEVER publish changes that alter maintenance or featureFlags
  if (changedSections.includes("maintenance") || changedSections.includes("featureFlags")) {
    return false;
  }
  if (adminRole === "editor") {
    return hasAdminPermission(adminRole, "cms:publish");
  }
  if (adminRole === "seo_manager") {
    const seoAllowed: readonly CmsConfigSectionKey[] = ["seo", "hero", "announcementBar", "footer"];
    return (
      hasAdminPermission(adminRole, "cms:publish_seo") &&
      changedSections.every((s) => seoAllowed.includes(s))
    );
  }
  return false;
}
