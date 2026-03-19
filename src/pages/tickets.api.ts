import type { FeedbackListResponse, FeedbackQuery } from "../types";

const FEEDBACK_BASE_URL =
  import.meta.env.VITE_FEEDBACK_API_BASE_URL ||
  import.meta.env.VITE_API_BASE_URL ||
  "";

function qs(q: FeedbackQuery): string {
  const p = new URLSearchParams();
  if (q.user_id) p.set("user_id", q.user_id);
  if (q.status) p.set("status", q.status);
  if (q.type) p.set("type", q.type);
  p.set("page", String(q.page ?? 1));
  p.set("page_size", String(q.page_size ?? 10));
  return p.toString();
}

export async function fetchFeedbacks(
  q: FeedbackQuery
): Promise<FeedbackListResponse> {
  if (!FEEDBACK_BASE_URL) {
    console.error("[tickets] VITE_FEEDBACK_API_BASE_URL is missing");
    throw new Error("Missing API base URL for feedback service");
  }

  const url = `${FEEDBACK_BASE_URL}/v1/feedback?${qs(q)}`;
  console.log("[tickets] fetching:", url);

  const res = await fetch(url);
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`Feedback API failed (${res.status}): ${text}`);
  }
  return res.json();
}
