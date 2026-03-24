import type { AuditListResponse, AuditQuery } from "../types/audit";

const BASE_URL = import.meta.env.VITE_API_BASE_URL || ""; // 先允许为空，方便看错误

function qs(q: AuditQuery) {
  const p = new URLSearchParams();
  if (q.user_id) p.set("user_id", q.user_id);
  if (q.event_type) p.set("event_type", q.event_type);
  if (q.start) p.set("start", q.start);
  if (q.end) p.set("end", q.end);
  p.set("page", String(q.page ?? 1));
  p.set("page_size", String(q.page_size ?? 15));
  return p.toString();
}

export async function fetchAuditLogs(q: AuditQuery): Promise<AuditListResponse> {
  if (!BASE_URL) {
    console.error("[audit] VITE_API_BASE_URL is missing");
    throw new Error("Missing VITE_API_BASE_URL");
  }

  const url = `${BASE_URL}/v1/audit?${qs(q)}`;
  console.log("[audit] fetching:", url);

  const res = await fetch(url);
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`Audit API failed (${res.status}): ${text}`);
  }

  const json = await res.json();

  // Backend returns { data, filters, pagination: { page, page_size, total, total_pages } }
  // Flatten into AuditListResponse { data, total, page, page_size }
  const pagination = json.pagination ?? {};
  return {
    data: json.data ?? [],
    total: pagination.total ?? 0,
    page: pagination.page ?? 1,
    page_size: pagination.page_size ?? (q.page_size ?? 15),
  };
}
