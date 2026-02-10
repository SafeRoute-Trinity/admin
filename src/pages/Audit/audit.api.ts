// src/pages/Audit/audit.api.ts
import type { AuditLog, AuditQuery } from "../../types/audit";

export async function fetchAuditLogs(
  query: AuditQuery
): Promise<{ data: AuditLog[]; total: number }> {
  // Build a URLSearchParams from the query while filtering out undefined values
  const entries = Object.entries(query || {}).filter(([, v]) => v !== undefined && v !== null);
  const stringified = entries.map(([k, v]) => [k, String(v)]) as [string, string][];
  const params = new URLSearchParams(Object.fromEntries(stringified)).toString();

  const res = await fetch(`/api/audit?${params}`);
  if (!res.ok) {
    throw new Error("Failed to fetch audit logs");
  }
  return res.json();
}
