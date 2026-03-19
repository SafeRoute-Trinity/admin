export interface AdminUser {
  id: string;
  username: string;
}

export interface AuthState {
  user: AdminUser | null;
  isAuthenticated: boolean;
  isLoading: boolean;
}

export interface LoginCredentials {
  username: string;
  password: string;
}

export type TicketPriority = 'Low' | 'Medium' | 'High';

export type TicketStatus =
  | 'In Progress'
  | 'Escalation'
  | 'Resolved'
  | 'Open';

export interface Ticket {
  id: string;
  priority: TicketPriority;
  ticketName: string;
  ticketKey: string;
  updatedAt: string;
  createdAt: string;
  status: TicketStatus;
  remark: string;
}

/* ─── Feedback API types (maps to /v1/feedback) ─── */

export type FeedbackStatus = 'received' | 'resolved' | 'rejected';
export type FeedbackType = 'safety_issue' | 'route_quality' | 'others';
export type SeverityType = 'low' | 'medium' | 'high' | 'critical';

export interface FeedbackItem {
  feedback_id: string;
  ticket_number: string;
  status: FeedbackStatus;
  type: FeedbackType | null;
  severity: SeverityType | null;
  created_at: string;
  updated_at: string;
}

export interface PaginationMeta {
  page: number;
  page_size: number;
  total: number;
  total_pages: number;
}

export interface FeedbackListResponse {
  data: FeedbackItem[];
  filters: Record<string, string>;
  pagination: PaginationMeta;
}

export interface FeedbackQuery {
  user_id?: string;
  status?: FeedbackStatus;
  type?: FeedbackType;
  page?: number;
  page_size?: number;
}
