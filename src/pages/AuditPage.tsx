import { useEffect, useMemo, useState } from "react";
import "./AuditPage.css";
import type { AuditLog, AuditQuery } from "../types/audit";
import { fetchAuditLogs } from "./audit.api";



function toISO(input: string | undefined) {
  if (!input) return undefined;
  const v = input.trim();
  if (!v) return undefined;

  // allow "YYYY-MM-DD"
  if (/^\d{4}-\d{2}-\d{2}$/.test(v)) {
    return new Date(`${v}T00:00:00`).toISOString();
  }

  // allow "YYYY-MM-DD HH:mm"
  if (/^\d{4}-\d{2}-\d{2}\s+\d{2}:\d{2}$/.test(v)) {
    const [d, t] = v.split(/\s+/);
    return new Date(`${d}T${t}:00`).toISOString();
  }

  // fallback: Date parse
  const d = new Date(v);
  return isNaN(d.getTime()) ? undefined : d.toISOString();
}

const dtFmt = new Intl.DateTimeFormat("en-GB", {
  year: "numeric",
  month: "short",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
});

export default function AuditPage() {
  const [filters, setFilters] = useState({
    user_id: "",
    event_type: "",
    start: "",
    end: "",
  });

  const [query, setQuery] = useState<AuditQuery>({ page: 1, page_size: 15 });

  const [rows, setRows] = useState<AuditLog[]>([]);
  const [total, setTotal] = useState(0);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const totalPages = useMemo(() => {
    const ps = query.page_size ?? 15;
    return Math.max(1, Math.ceil(total / ps));
  }, [total, query.page_size]);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      try {
        setLoading(true);
        setError(null);

        const res = await fetchAuditLogs(query);
        if (cancelled) return;

        setRows(res.data);
        setTotal(res.total);
      } catch (e: any) {
        if (cancelled) return;
        setError(e?.message ?? "Failed to load audit logs");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    load();
    return () => {
      cancelled = true;
    };
  }, [query]);

  function applyFilters() {
    console.log("[audit] Apply clicked", filters);

    setQuery((prev) => ({
      ...prev,
      page: 1,
      user_id: filters.user_id.trim() || undefined,
      event_type: filters.event_type.trim() || undefined,
      start: toISO(filters.start),
      end: toISO(filters.end),
    }));
  }

  function prevPage() {
    setQuery((p) => ({ ...p, page: Math.max(1, (p.page ?? 1) - 1) }));
  }

  function nextPage() {
    setQuery((p) => ({
      ...p,
      page: Math.min(totalPages, (p.page ?? 1) + 1),
    }));
  }

  const startIndex = total === 0 ? 0 : (query.page! - 1) * (query.page_size ?? 15) + 1;
  const endIndex = total === 0 ? 0 : Math.min(total, query.page! * (query.page_size ?? 15));

  return (
    <div className="auditPage">
      <div className="auditHeader">
        <h1>Audit trail</h1>
        <div className="auditHeaderActions">
          <button className="btnPrimary" type="button" disabled>
            CSV ↓
          </button>
          <button className="btnPrimary" type="button" disabled>
            Columns
          </button>
        </div>
      </div>

      <div className="auditFiltersBar">
        <div className="field">
          <label>User</label>
          <input
            placeholder="Filter by user_id"
            value={filters.user_id}
            onChange={(e) => setFilters((s) => ({ ...s, user_id: e.target.value }))}
          />
        </div>

        <div className="field">
          <label>Action</label>
          <input
            placeholder="Filter by event_type"
            value={filters.event_type}
            onChange={(e) => setFilters((s) => ({ ...s, event_type: e.target.value }))}
          />
        </div>

        <div className="field wide">
          <label>Choose date range</label>
          <div className="range">
            <input
              placeholder="Start (YYYY-MM-DD or YYYY-MM-DD HH:mm)"
              value={filters.start}
              onChange={(e) => setFilters((s) => ({ ...s, start: e.target.value }))}
            />
            <span className="dash">—</span>
            <input
              placeholder="End (YYYY-MM-DD or YYYY-MM-DD HH:mm)"
              value={filters.end}
              onChange={(e) => setFilters((s) => ({ ...s, end: e.target.value }))}
            />
          </div>
        </div>

        <div className="applyWrap">
          <button className="btnSecondary" type="button" onClick={applyFilters}>
            Apply
          </button>
        </div>
      </div>

      <div className="auditCard">
        {error && <div className="errorBanner">Error: {error}</div>}

        <div className="tableWrap">
          <table className="auditTable">
            <thead>
              <tr>
                <th>User ID</th>
                <th>Date &amp; Time</th>
                <th>Action</th>
                <th>Message</th>
                <th>Event ID</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={5} className="empty">
                    Loading...
                  </td>
                </tr>
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={5} className="empty">
                    No data
                  </td>
                </tr>
              ) : (
                rows.map((r) => (
                  <tr key={r.log_id}>
                    <td className="mono">{r.user_id ?? "-"}</td>
                    <td>{dtFmt.format(new Date(r.created_at))}</td>
                    <td>{r.event_type}</td>
                    <td className="truncate" title={r.message}>
                      {r.message}
                    </td>
                    <td className="mono">{r.event_id ?? "-"}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="footer">
          <div className="footerLeft">
            {total === 0 ? "0 results" : `${startIndex} - ${endIndex} of ${total}`}
          </div>

          <div className="footerRight">
            <button className="btnSecondary" onClick={prevPage} disabled={(query.page ?? 1) <= 1}>
              ←
            </button>
            <span className="pageInfo">
              Page {query.page ?? 1} / {totalPages}
            </span>
            <button className="btnSecondary" onClick={nextPage} disabled={(query.page ?? 1) >= totalPages}>
              →
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
