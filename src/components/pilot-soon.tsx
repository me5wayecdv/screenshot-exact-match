/**
 * Pilot "Soon" switch, shared by the app shell and any page.
 *
 * Two lists, one rule: anything listed here is visible but not usable in
 * the current pilot, and shows a quiet "Soon" label instead of a dead end.
 * - PILOT_SOON_PATHS: navigation destinations (the "More" list in
 *   src/routes/_authenticated/route.tsx). Empty by default.
 * - PILOT_SOON_FEATURES: in-page features that are not routes.
 *   "whatsapp-reports" is listed because WhatsApp sending is OFF in the
 *   pilot (sendWhatsAppReportD1 always returns skipped, see
 *   src/server/d1-report.ts), so the send UI must not pretend to work.
 * Remove an entry to switch the real UI back on. Nothing else changes.
 */
import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";

export type PilotSoonFeature = "whatsapp-reports";

export const PILOT_SOON_PATHS: ReadonlySet<string> = new Set<string>([]);

export const PILOT_SOON_FEATURES: ReadonlySet<PilotSoonFeature> = new Set<PilotSoonFeature>([
  "whatsapp-reports",
]);

export function isPilotSoonFeature(feature: PilotSoonFeature): boolean {
  return PILOT_SOON_FEATURES.has(feature);
}

/**
 * A visible entry that is not navigable or usable yet.
 * - "sidebar" / "sheet": a row in the shell's "More" list.
 * - "panel": a page section placeholder, card-shaped like ui-kit's
 *   Panel, with an optional one-line note under the title.
 * Outline pill only: no fill, no new colour. The meaning is in the text.
 */
export function SoonItem({
  icon: Icon,
  label,
  soonLabel,
  variant,
  note,
}: {
  icon: LucideIcon;
  label: string;
  soonLabel: string;
  variant: "sidebar" | "sheet" | "panel";
  note?: ReactNode;
}) {
  if (variant === "panel") {
    return (
      <section aria-disabled="true" className="rounded-lg border bg-card p-4 sm:p-5">
        <div className="flex items-center gap-3">
          <Icon className="size-5 shrink-0 text-muted-foreground" aria-hidden />
          <h2 className="font-semibold text-muted-foreground">{label}</h2>
          <span className="ms-auto rounded-full border border-border px-2 py-0.5 text-xs font-normal text-muted-foreground">
            {soonLabel}
          </span>
        </div>
        {note ? <p className="mt-2 text-sm text-muted-foreground">{note}</p> : null}
      </section>
    );
  }
  const row =
    variant === "sidebar"
      ? "flex min-h-10 items-center gap-3 rounded-sm px-3 py-2 ps-9 text-sm text-sidebar-foreground/55"
      : "flex min-h-11 items-center gap-2 rounded-sm px-3 py-2 text-sm font-medium text-muted-foreground";
  const pill =
    variant === "sidebar"
      ? "border-sidebar-border text-sidebar-foreground/60"
      : "border-border text-muted-foreground";
  return (
    <div aria-disabled="true" className={row}>
      <Icon className="size-4 shrink-0" aria-hidden />
      <span>{label}</span>
      <span className={`ms-auto rounded-full border px-2 py-0.5 text-xs font-normal ${pill}`}>
        {soonLabel}
      </span>
    </div>
  );
}
