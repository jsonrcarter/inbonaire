/**
 * App changelog — add a new entry here whenever the app is updated.
 *
 * audience:
 *   "all"        — shown to every user (regular customers, business owners, etc.)
 *   "admin_only" — this update is for SUPERADMIN / SUPPORT staff only;
 *                  it is NEVER sent to regular users.
 *
 * Keep `text` in plain, friendly language that any customer can understand.
 * The LATEST entry (highest version / most recent date) should be first.
 */

export interface ChangelogEntry {
  text: string;
  audience: "all" | "admin_only";
}

export interface AppVersion {
  version: string;
  date: string;
  entries: ChangelogEntry[];
}

export const APP_CHANGELOG: AppVersion[] = [
  {
    version: "1.3.0",
    date: "2026-05-30",
    entries: [
      {
        text: "You can now see real-time stock availability when browsing products and menu items.",
        audience: "all",
      },
      {
        text: "Wallet transactions now show a clear status (Completed, Pending, Failed) so you always know where your money is.",
        audience: "all",
      },
      {
        text: "Booking confirmations load faster and show your scheduled date more clearly.",
        audience: "all",
      },
      {
        text: "Service listings now display price ranges and average ratings right on the card.",
        audience: "all",
      },
      {
        text: "Businesses can now track break times for their team alongside clock-in / clock-out.",
        audience: "admin_only",
      },
      {
        text: "New admin tools for monitoring platform health and managing business accounts.",
        audience: "admin_only",
      },
    ],
  },
];

/**
 * Returns the latest app version object with only the entries visible to the
 * given audience. Pass `includeAdminOnly = true` only for SUPERADMIN / SUPPORT.
 *
 * Returns null if no visible entries exist (so the frontend won't show a modal).
 */
export function getPublicChangelog(includeAdminOnly = false): {
  version: string;
  date: string;
  entries: string[];
} | null {
  const latest = APP_CHANGELOG[0];
  if (!latest) return null;

  const visible = latest.entries
    .filter((e) => includeAdminOnly || e.audience === "all")
    .map((e) => e.text);

  if (visible.length === 0) return null;

  return { version: latest.version, date: latest.date, entries: visible };
}
