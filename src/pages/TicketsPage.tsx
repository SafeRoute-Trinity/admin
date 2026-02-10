import { useState, useMemo } from 'react';
import type { Ticket, TicketPriority, TicketStatus } from '../types';
import './TicketsPage.css';

/* ───────────────────────── mock data ───────────────────────── */

const MOCK_TICKETS: Ticket[] = [
  {
    id: '1',
    priority: 'Low',
    ticketName: 'AMER Satisfied Customer',
    ticketKey: 'T-15466',
    updatedAt: 'Aug 12, 2024, 5:20 PM',
    createdAt: 'Aug 10, 2024, 2:00 PM',
    status: 'In Progress',
    remark: '',
  },
  {
    id: '2',
    priority: 'Low',
    ticketName: 'Needs followup',
    ticketKey: 'T-15186',
    updatedAt: 'Apr 17, 2024, 10:56 AM',
    createdAt: 'Apr 15, 2024, 9:00 AM',
    status: 'Escalation',
    remark: '',
  },
  {
    id: '3',
    priority: 'Medium',
    ticketName: 'Unsatisfied Customer',
    ticketKey: 'T-14914',
    updatedAt: 'Apr 16, 2024, 10:56 AM',
    createdAt: 'Apr 14, 2024, 8:00 AM',
    status: 'Escalation',
    remark: '',
  },
  {
    id: '4',
    priority: 'Medium',
    ticketName: 'Unsatisfied Customer',
    ticketKey: 'T-14913',
    updatedAt: 'Mar 4, 2024, 11:49 AM',
    createdAt: 'Mar 2, 2024, 3:00 PM',
    status: 'Escalation',
    remark: '',
  },
  {
    id: '5',
    priority: 'High',
    ticketName: 'Unsatisfied Customer',
    ticketKey: 'T-14068',
    updatedAt: 'Dec 5, 2023, 1:00 PM',
    createdAt: 'Dec 3, 2023, 10:00 AM',
    status: 'Escalation',
    remark: '',
  },
  {
    id: '6',
    priority: 'Medium',
    ticketName: 'Unsatisfied Customer',
    ticketKey: 'T-13109',
    updatedAt: 'Jun 17, 2024, 1:46 PM',
    createdAt: 'May 2, 2023, 4:13 PM',
    status: 'Escalation',
    remark: '',
  },
];

const PRIORITY_OPTIONS: ('All' | TicketPriority)[] = ['All', 'Low', 'Medium', 'High'];
const STATUS_OPTIONS: TicketStatus[] = ['Open', 'In Progress', 'Escalation', 'Resolved'];

const PRIORITY_COLOR: Record<TicketPriority, string> = {
  Low: 'var(--color-success)',
  Medium: 'var(--color-warning)',
  High: 'var(--color-error)',
};

const STATUS_CLASS: Record<TicketStatus, string> = {
  Open: 'status-badge--open',
  'In Progress': 'status-badge--progress',
  Escalation: 'status-badge--escalation',
  Resolved: 'status-badge--resolved',
};

/* ──────────────────────── component ────────────────────────── */

type Tab = 'all' | 'queues';

export default function TicketsPage() {
  const [activeTab, setActiveTab] = useState<Tab>('all');
  const [search, setSearch] = useState('');
  const [priorityFilter, setPriorityFilter] = useState<'All' | TicketPriority>('All');
  const [tickets, setTickets] = useState<Ticket[]>(MOCK_TICKETS);
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 10;

  /* filter logic */
  const filtered = useMemo(() => {
    let list = tickets;
    if (priorityFilter !== 'All') {
      list = list.filter(t => t.priority === priorityFilter);
    }
    if (search.trim()) {
      const q = search.toLowerCase();
      list = list.filter(
        t =>
          t.ticketName.toLowerCase().includes(q) ||
          t.ticketKey.toLowerCase().includes(q),
      );
    }
    return list;
  }, [tickets, priorityFilter, search]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const paged = filtered.slice((currentPage - 1) * pageSize, currentPage * pageSize);

  function handleStatusChange(ticketId: string, newStatus: TicketStatus) {
    setTickets(prev =>
      prev.map(t => (t.id === ticketId ? { ...t, status: newStatus } : t)),
    );
  }

  function handleRemarkChange(ticketId: string, remark: string) {
    setTickets(prev =>
      prev.map(t => (t.id === ticketId ? { ...t, remark } : t)),
    );
  }

  function resetFilters() {
    setSearch('');
    setPriorityFilter('All');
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
          <button className="tickets-queue-btn">
            Queue: No queue selected
            <span className="chevron">&#9662;</span>
          </button>
          <button className="tickets-reset" onClick={resetFilters}>
            Reset filters
          </button>
        </div>

        <div className="tickets-toolbar-right">
          <input
            className="tickets-search"
            type="text"
            placeholder="Search for tickets…"
            value={search}
            onChange={e => {
              setSearch(e.target.value);
              setCurrentPage(1);
            }}
          />
          <select
            className="tickets-priority-filter"
            value={priorityFilter}
            onChange={e => {
              setPriorityFilter(e.target.value as 'All' | TicketPriority);
              setCurrentPage(1);
            }}
          >
            {PRIORITY_OPTIONS.map(o => (
              <option key={o} value={o}>
                Priority: {o}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* ── record count ── */}
      <div className="tickets-count">Total records ({filtered.length})</div>

      {/* ── table ── */}
      <div className="tickets-table-wrap">
        <table className="tickets-table">
          <thead>
            <tr>
              <th>
                Priority <span className="sort-icon">&#8645;</span>
              </th>
              <th>
                Ticket name <span className="sort-icon">&#8645;</span>
              </th>
              <th>Ticket key</th>
              <th>Updated at</th>
              <th>Created at</th>
              <th>Status</th>
              <th>Remarks</th>
            </tr>
          </thead>
          <tbody>
            {paged.length === 0 ? (
              <tr>
                <td colSpan={7} className="tickets-empty">
                  No tickets match your filters.
                </td>
              </tr>
            ) : (
              paged.map(ticket => (
                <tr key={ticket.id}>
                  <td>
                    <span className="priority-cell">
                      <span
                        className="priority-dot"
                        style={{ background: PRIORITY_COLOR[ticket.priority] }}
                      />
                      {ticket.priority}
                    </span>
                  </td>
                  <td>{ticket.ticketName}</td>
                  <td className="cell-muted">{ticket.ticketKey}</td>
                  <td className="cell-muted">{ticket.updatedAt}</td>
                  <td className="cell-muted">{ticket.createdAt}</td>
                  <td>
                    <select
                      className={`status-badge ${STATUS_CLASS[ticket.status]}`}
                      value={ticket.status}
                      onChange={e =>
                        handleStatusChange(ticket.id, e.target.value as TicketStatus)
                      }
                    >
                      {STATUS_OPTIONS.map(s => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td>
                    {ticket.status === 'Resolved' ? (
                      <input
                        className="remark-input"
                        type="text"
                        placeholder="Add remark…"
                        value={ticket.remark}
                        onChange={e => handleRemarkChange(ticket.id, e.target.value)}
                      />
                    ) : (
                      <span className="remark-disabled">—</span>
                    )}
                  </td>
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
