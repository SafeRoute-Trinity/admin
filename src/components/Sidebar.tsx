import { NavLink } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import './Sidebar.css';

const NAV_ITEMS = [
  { to: '/dashboard/tickets', label: 'Tickets' },
  { to: '/dashboard/routes', label: 'Routes' },
  { to: '/dashboard/audit', label: 'Audit' },
] as const;

export default function Sidebar() {
  const { user, logout } = useAuth();

  return (
    <aside className="sidebar">
      <div className="sidebar-header">
        <span className="sidebar-logo">SafeRoute</span>
        <span className="sidebar-badge">Admin</span>
      </div>

      <nav className="sidebar-nav">
        {NAV_ITEMS.map(item => (
          <NavLink
            key={item.to}
            to={item.to}
            className={({ isActive }) =>
              `sidebar-link${isActive ? ' sidebar-link--active' : ''}`
            }
          >
            {item.label}
          </NavLink>
        ))}
      </nav>

      <div className="sidebar-footer">
        <span className="sidebar-user">{user?.username}</span>
        <button className="sidebar-logout" onClick={logout}>Sign out</button>
      </div>
    </aside>
  );
}
