export type AuditLog = {
  log_id: string;
  user_id?: string | null;
  event_type: string;
  event_id?: string | null;
  message: string;
  created_at: string; // ISO string
  updated_at: string; // ISO string
};

export type AuditListResponse = {
  data: AuditLog[];
  total: number;
  page: number;
  page_size: number;
};

export type AuditQuery = {
  user_id?: string;
  event_type?: string;
  start?: string; // ISO
  end?: string;   // ISO
  page?: number;
  page_size?: number;
};
