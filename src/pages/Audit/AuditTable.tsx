// src/pages/Audit/AuditTable.tsx
import type { AuditLog, AuditQuery } from "../../types/audit";

interface Props {
  data: AuditLog[];
  loading: boolean;
  total: number;
  query: AuditQuery;
  onPageChange: (page: number) => void;
}

const tableStyle: React.CSSProperties = {
  width: "100%",
  borderCollapse: "collapse",
};

const thStyle: React.CSSProperties = {
  textAlign: "left",
  borderBottom: "1px solid #e0e0e0",
  padding: "8px",
  fontWeight: 600,
};

const tdStyle: React.CSSProperties = {
  padding: "8px",
  borderBottom: "1px solid #f5f5f5",
};

function downloadCSV(data: AuditLog[]) {
  if (!data || data.length === 0) return;
  const headers = [
    "id",
    "userId",
    "userName",
    "createdAt",
    "action",
    "extraData",
    "ip",
    "geoLocation",
  ];

  const rows = data.map((r) => [
    r.id,
    r.userId || "",
    r.userName || "",
    r.createdAt || "",
    r.action || "",
    r.extraData || "",
    r.ip || "",
    r.geoLocation || "",
  ]);

  const escape = (v: unknown) => {
    const s = String(v ?? "");
    if (s.includes(",") || s.includes("\n") || s.includes('"')) {
      return `"${s.replace(/"/g, '""')}"`;
    }
    return s;
  };

  const csv = [headers.join(","), ...rows.map((r) => r.map(escape).join(","))].join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `audit-export-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

const AuditTable = ({ data, loading, total, query, onPageChange }: Props) => {
  const page = query.page || 1;
  const pageSize = query.pageSize || 15;
  const maxPage = Math.max(1, Math.ceil(total / pageSize));

  if (loading) return <p>Loading...</p>;

  const startIndex = (page - 1) * pageSize + 1;
  const endIndex = Math.min(page * pageSize, total);

  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
        <div>
          <strong>Audit logs</strong>
        </div>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <button onClick={() => downloadCSV(data)}>Export CSV</button>
        </div>
      </div>

      <table style={tableStyle}>
        <thead>
          <tr>
            <th style={thStyle}>User</th>
            <th style={thStyle}>Date</th>
            <th style={thStyle}>Action</th>
            <th style={thStyle}>Extra</th>
            <th style={thStyle}>IP</th>
            <th style={thStyle}>Location</th>
          </tr>
        </thead>
        <tbody>
          {data.map((log) => (
            <tr key={log.id}>
              <td style={tdStyle}>{log.userName}</td>
              <td style={tdStyle}>{new Date(log.createdAt).toLocaleString()}</td>
              <td style={tdStyle}>{log.action}</td>
              <td style={tdStyle}>{log.extraData}</td>
              <td style={tdStyle}>{log.ip}</td>
              <td style={tdStyle}>{log.geoLocation}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 12 }}>
        <div>
          {total === 0 ? "No results" : `${startIndex} - ${endIndex} of ${total}`}
        </div>

        <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
          <button onClick={() => onPageChange(page - 1)} disabled={page <= 1}>
            ← Prev
          </button>
          <span style={{ fontSize: 12 }}>
            Page {page} / {maxPage}
          </span>
          <button onClick={() => onPageChange(page + 1)} disabled={page >= maxPage}>
            Next →
          </button>
        </div>
      </div>
    </div>
  );
};

export default AuditTable;
