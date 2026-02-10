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
