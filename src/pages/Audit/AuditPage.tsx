// src/pages/Audit/AuditPage.tsx
import { useEffect, useReducer, useState } from "react";
import type { AuditLog, AuditQuery } from "../../types/audit";
import { fetchAuditLogs } from "./audit.api";
import AuditFilters from "./AuditFilters";
import AuditTable from "./AuditTable";

type State = {
  data: AuditLog[];
  total: number;
  loading: boolean;
};

type Action =
  | { type: "start" }
  | { type: "success"; payload: { data: AuditLog[]; total: number } }
  | { type: "end" };

function reducer(state: State, action: Action): State {
  switch (action.type) {
    case "start":
      return { ...state, loading: true };
    case "success":
      return { ...state, data: action.payload.data, total: action.payload.total };
    case "end":
      return { ...state, loading: false };
    default:
      return state;
  }
}

const AuditPage = () => {
  const [query, setQuery] = useState<AuditQuery>({
    page: 1,
    pageSize: 15,
  });

  const [state, dispatch] = useReducer(reducer, { data: [], total: 0, loading: false });

  useEffect(() => {
    let mounted = true;

    const load = async () => {
      dispatch({ type: "start" });
      try {
        const res = await fetchAuditLogs(query);
        if (!mounted) return;
        dispatch({ type: "success", payload: { data: res.data, total: res.total } });
      } catch {
        // optional: handle or log error
      } finally {
        if (mounted) dispatch({ type: "end" });
      }
    };

    load();
    return () => {
      mounted = false;
    };
  }, [query]);

  return (
    <div>
      <h1>Audit Trail</h1>

      <AuditFilters onChange={setQuery} />

      <AuditTable
        data={state.data}
        loading={state.loading}
        total={state.total}
        query={query}
        onPageChange={(page: number) => setQuery({ ...query, page })}
      />
    </div>
  );
};

export default AuditPage;
