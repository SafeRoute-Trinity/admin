// src/types/audit.ts

export interface AuditLog {
  id: string;
  userId: string;
  userName: string;
  action: string;
  extraData?: string;
  ip?: string;
  geoLocation?: string;
  createdAt: string;
}

export interface AuditQuery {
  user?: string;
  action?: string;
  startDate?: string;
  endDate?: string;
  page?: number;
  pageSize?: number;
}
