import { useState, useEffect, useCallback } from 'react';
import type {
  FeedbackItem,
  FeedbackStatus,
  FeedbackType,
  SeverityType,
  PaginationMeta,
} from '../types';
import { fetchFeedbacks, updateFeedbackStatus } from './tickets.api';
import './TicketsPage.css';

/* ───────────────── display helpers ───────────────── */

const SEVERITY_LABEL: Record<SeverityType, string> = {
  low: 'Low',
  medium: 'Medium',
  high: 'High',
  critical: 'Critical',
};

const SEVERITY_COLOR: Record<SeverityType, string> = {
  low: 'var(--color-success)',
  medium: 'var(--color-warning)',
  high: 'var(--color-error)',
  critical: '#7c3aed',
};

const STATUS_LABEL: Record<FeedbackStatus, string> = {
  received: 'Received',
  resolved: 'Resolved',
  rejected: 'Rejected',
};

const STATUS_CLASS: Record<FeedbackStatus, string> = {
  received: 'status-badge--progress',
  resolved: 'status-badge--resolved',
  rejected: 'status-badge--escalation',
};

const TYPE_LABEL: Record<FeedbackType, string> = {
  safety_issue: 'Safety Issue',
  route_quality: 'Route Quality',
  others: 'Others',
};

function formatDate(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  });
}

/* ───────────────── filter options ───────────────── */

const STATUS_OPTIONS: ('All' | FeedbackStatus)[] = ['All', 'received', 'resolved', 'rejected'];
const TYPE_OPTIONS: ('All' | FeedbackType)[] = ['All', 'safety_issue', 'route_quality', 'others'];

/* ──────────────────── component ──────────────────── */

type Tab = 'all' | 'queues';

export default function TicketsPage() {
  const [activeTab, setActiveTab] = useState<Tab>('all');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'All' | FeedbackStatus>('All');
  const [typeFilter, setTypeFilter] = useState<'All' | FeedbackType>('All');
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 10;

  const [feedbacks, setFeedbacks] = useState<FeedbackItem[]>([]);
  const [pagination, setPagination] = useState<PaginationMeta | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [updatingIds, setUpdatingIds] = useState<Set<string>>(new Set());

  /* ── fetch from API ── */
  const loadFeedbacks = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchFeedbacks({
        page: currentPage,
        page_size: pageSize,
        status: statusFilter !== 'All' ? statusFilter : undefined,
        type: typeFilter !== 'All' ? typeFilter : undefined,
      });
      setFeedbacks(res.data);
      setPagination(res.pagination);
    } catch (err: unknown) {
      console.error('[tickets] load error:', err);
      setError(err instanceof Error ? err.message : 'Failed to load feedback');
    } finally {
      setLoading(false);
    }
  }, [currentPage, statusFilter, typeFilter]);

  useEffect(() => {
    loadFeedbacks();
  }, [loadFeedbacks]);

  /* ── update status via PUT API ── */
  async function handleStatusChange(feedbackId: string, newStatus: FeedbackStatus) {
    setUpdatingIds(prev => new Set(prev).add(feedbackId));
    try {
      const updated = await updateFeedbackStatus(feedbackId, newStatus);
      setFeedbacks(prev =>
        prev.map(fb =>
          fb.feedback_id === feedbackId
            ? { ...fb, status: updated.status, updated_at: updated.updated_at }
            : fb,
        ),
      );
    } catch (err: unknown) {
      console.error('[tickets] status update error:', err);
      setError(err instanceof Error ? err.message : 'Failed to update status');
    } finally {
      setUpdatingIds(prev => {
        const next = new Set(prev);
        next.delete(feedbackId);
        return next;
      });
    }
  }

  /* ── client-side search within current page ── */
  const displayed = search.trim()
    ? feedbacks.filter(f => {
        const q = search.toLowerCase();
        return (
          f.ticket_number.toLowerCase().includes(q) ||
          (f.type && TYPE_LABEL[f.type].toLowerCase().includes(q)) ||
          f.status.toLowerCase().includes(q)
        );
      })
    : feedbacks;

  const totalPages = pagination?.total_pages ?? 1;
  const totalRecords = pagination?.total ?? 0;

  function resetFilters() {
    setSearch('');
    setStatusFilter('All');
    setTypeFilter('All');
    setCurrentPage(1);
  }

  return (
    <div className="tickets">
      {/* ── tabs ── */}
      <div className="tickets-tabs">
        <button
          className={`tickets-tab${activeTab === 'all' ? ' tickets-tab--active' : ''}`}
          onClick={() => setActiveTab('all')}
        >
          All tickets
        </button>
        <button
          className={`tickets-tab${activeTab === 'queues' ? ' tickets-tab--active' : ''}`}
          onClick={() => setActiveTab('queues')}
        >
          Queues
        </button>
      </div>

      {/* ── toolbar ── */}
      <div className="tickets-toolbar">
        <div className="tickets-toolbar-left">
          <select
            className="tickets-priority-filter"
            value={statusFilter}
            onChange={e => {
              setStatusFilter(e.target.value as 'All' | FeedbackStatus);
              setCurrentPage(1);
            }}
          >
            {STATUS_OPTIONS.map(o => (
              <option key={o} value={o}>
                Status: {o === 'All' ? 'All' : STATUS_LABEL[o]}
              </option>
            ))}
          </select>

          <select
            className="tickets-priority-filter"
            value={typeFilter}
            onChange={e => {
              setTypeFilter(e.target.value as 'All' | FeedbackType);
              setCurrentPage(1);
            }}
          >
            {TYPE_OPTIONS.map(o => (
              <option key={o} value={o}>
                Type: {o === 'All' ? 'All' : TYPE_LABEL[o]}
              </option>
            ))}
          </select>

          <button className="tickets-reset" onClick={resetFilters}>
            Reset filters
          </button>
        </div>

        <div className="tickets-toolbar-right">
          <input
            className="tickets-search"
            type="text"
            placeholder="Search tickets…"
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
        </div>
      </div>

      {/* ── record count ── */}
      <div className="tickets-count">
        Total records ({totalRecords})
        {loading && <span style={{ marginLeft: 8, opacity: 0.6 }}>Loading…</span>}
      </div>

      {/* ── error banner ── */}
      {error && (
        <div className="tickets-error" style={{
          padding: '0.75rem 1rem',
          marginBottom: '0.75rem',
          background: '#fee2e2',
          color: '#991b1b',
          borderRadius: '6px',
          fontSize: '0.8125rem',
        }}>
          {error}{' '}
          <button
            onClick={loadFeedbacks}
            style={{ marginLeft: 8, textDecoration: 'underline', background: 'none', border: 'none', color: 'inherit', cursor: 'pointer', fontSize: 'inherit' }}
          >
            Retry
          </button>
        </div>
      )}

      {/* ── table ── */}
      <div className="tickets-table-wrap">
        <table className="tickets-table">
          <thead>
            <tr>
              <th>
                Severity <span className="sort-icon">&#8645;</span>
              </th>
              <th>
                Ticket # <span className="sort-icon">&#8645;</span>
              </th>
              <th>Type</th>
              <th>Status</th>
              <th>Created at</th>
              <th>Updated at</th>
            </tr>
          </thead>
          <tbody>
            {loading && feedbacks.length === 0 ? (
              <tr>
                <td colSpan={6} className="tickets-empty">
                  Loading feedback…
                </td>
              </tr>
            ) : displayed.length === 0 ? (
              <tr>
                <td colSpan={6} className="tickets-empty">
                  No tickets match your filters.
                </td>
              </tr>
            ) : (
              displayed.map(fb => (
                <tr key={fb.feedback_id}>
                  <td>
                    <span className="priority-cell">
                      <span
                        className="priority-dot"
                        style={{
                          background: fb.severity
                            ? SEVERITY_COLOR[fb.severity]
                            : 'var(--color-text-muted)',
                        }}
                      />
                      {fb.severity ? SEVERITY_LABEL[fb.severity] : '—'}
                    </span>
                  </td>
                  <td style={{ fontFamily: 'monospace', fontWeight: 500 }}>
                    {fb.ticket_number}
                  </td>
                  <td>
                    {fb.type ? (
                      <span className="type-tag">{TYPE_LABEL[fb.type]}</span>
                    ) : (
                      <span className="cell-muted">—</span>
                    )}
                  </td>
                  <td>
                    <select
                      className={`status-badge ${STATUS_CLASS[fb.status]}`}
                      value={fb.status}
                      disabled={updatingIds.has(fb.feedback_id)}
                      onChange={e =>
                        handleStatusChange(fb.feedback_id, e.target.value as FeedbackStatus)
                      }
                    >
                      {(['received', 'resolved', 'rejected'] as FeedbackStatus[]).map(s => (
                        <option key={s} value={s}>
                          {STATUS_LABEL[s]}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="cell-muted">{formatDate(fb.created_at)}</td>
                  <td className="cell-muted">{formatDate(fb.updated_at)}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* ── pagination ── */}
      <div className="tickets-pagination">
        <button
          className="pagination-btn"
          disabled={currentPage <= 1}
          onClick={() => setCurrentPage(p => p - 1)}
        >
          &#8249;
        </button>
        {Array.from({ length: totalPages }, (_, i) => i + 1).map(page => (
          <button
            key={page}
            className={`pagination-btn${page === currentPage ? ' pagination-btn--active' : ''}`}
            onClick={() => setCurrentPage(page)}
          >
            {page}
          </button>
        ))}
        <button
          className="pagination-btn"
          disabled={currentPage >= totalPages}
          onClick={() => setCurrentPage(p => p + 1)}
        >
          &#8250;
        </button>
      </div>
    </div>
  );
}
