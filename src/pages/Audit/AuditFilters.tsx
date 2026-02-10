// src/pages/Audit/AuditFilters.tsx
import type { AuditQuery } from "../../types/audit";
import { useState } from "react";

interface Props {
  onChange: (query: AuditQuery) => void;
}

const AuditFilters = ({ onChange }: Props) => {
  const [user, setUser] = useState("");
  const [action, setAction] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");

  return (
    <div style={{ display: "flex", gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
      <input
        placeholder="Filter by user"
        value={user}
        onChange={(e) => setUser(e.target.value)}
      />

      <input
        placeholder="Filter by action"
        value={action}
        onChange={(e) => setAction(e.target.value)}
      />

      <label style={{ display: 'flex', flexDirection: 'column' }}>
        <small>Start</small>
        <input
          type="date"
          value={startDate}
          onChange={(e) => setStartDate(e.target.value)}
        />
      </label>

      <label style={{ display: 'flex', flexDirection: 'column' }}>
        <small>End</small>
        <input
          type="date"
          value={endDate}
          onChange={(e) => setEndDate(e.target.value)}
        />
      </label>

      <button
        onClick={() =>
          onChange({
            user: user || undefined,
            action: action || undefined,
            startDate: startDate || undefined,
            endDate: endDate || undefined,
            page: 1,
          })
        }
      >
        Apply
      </button>

      <button
        onClick={() => {
          setUser("");
          setAction("");
          setStartDate("");
          setEndDate("");
          onChange({ page: 1 });
        }}
      >
        Clear
      </button>
    </div>
  );
};

export default AuditFilters;
