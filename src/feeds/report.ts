import type { WritePlan } from "./plan";
import type { Rejection } from "./types";

const EXAMPLES = 5;

export function formatReport(input: {
  rowsRead: number;
  plan: WritePlan;
  rejections: Rejection[];
  hosts: string[];
  dryRun: boolean;
}): string {
  const { plan, rejections } = input;
  const lines: string[] = [];
  if (input.dryRun) lines.push("Dry run: nothing written.");
  if (input.hosts.length > 0) lines.push(`Hosts reached: ${[...new Set(input.hosts)].join(", ")}`);
  lines.push(
    `Rows read: ${input.rowsRead}`,
    `Accepted: ${plan.upserts.length}`,
    `New: ${plan.counts.new}`,
    `Updated: ${plan.counts.updated}`,
    `Unchanged: ${plan.counts.unchanged}`,
    `Price changes: ${plan.counts.priceChanges}`,
  );
  if (plan.merchants.length > 0) {
    lines.push(`New merchants: ${plan.merchants.length} (${plan.merchants.map((m) => m.name).join(", ")})`);
  }
  lines.push(`Deactivated: ${plan.deactivate.length}`);
  if (plan.guarded.length > 0) {
    lines.push("Not deactivated, because fewer than half of the products came through (use --force to override):");
    for (const g of plan.guarded) lines.push(`  ${g.merchantId}: ${g.valid} valid rows for ${g.active} active products`);
  }
  lines.push(`Rejected: ${rejections.length}`);
  const byReason = new Map<string, Rejection[]>();
  for (const r of rejections) byReason.set(r.reason, [...(byReason.get(r.reason) ?? []), r]);
  for (const reason of [...byReason.keys()].sort()) {
    const list = byReason.get(reason)!;
    lines.push(`  ${reason}: ${list.length}`);
    for (const r of list.slice(0, EXAMPLES)) lines.push(`    line ${r.line}${r.sourceProductId ? ` (${r.sourceProductId})` : ""}`);
  }
  return lines.join("\n");
}
