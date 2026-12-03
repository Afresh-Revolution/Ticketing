import { useState, useEffect } from 'react';
import { Outlet, NavLink, useNavigate } from 'react-router-dom';
import Logo from '../components/Logo';
import { getPasswordChangeStatus } from '../api/auth';
import ChangePasswordModal from './ChangePasswordModal';
import AdminDeleteAccountModal from './AdminDeleteAccountModal';
import './admin.css';

const AdminLayout = () => {
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [passwordModalOpen, setPasswordModalOpen] = useState(false);
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [canChangePassword, setCanChangePassword] = useState(true);
  const [nextPasswordChangeAt, setNextPasswordChangeAt] = useState<string | null>(null);

  const userRole = localStorage.getItem('adminRole');
  let storedAdminId: number | null = null;
  try {
    const raw = localStorage.getItem('adminUser');
    if (raw) {
      const parsed = JSON.parse(raw) as { id?: number | string };
      const id = Number(parsed?.id);
      storedAdminId = Number.isNaN(id) ? null : id;
    }
  } catch {
    storedAdminId = null;
  }
  const isSuperAdmin = userRole === 'superadmin' || storedAdminId === 0;

  useEffect(() => {
    getPasswordChangeStatus()
      .then((s) => {
        setCanChangePassword(s.canChange);
        setNextPasswordChangeAt(s.nextChangeAllowedAt);
      })
      .catch(() => { setCanChangePassword(true); });
  }, [passwordModalOpen]);

  const closeSidebar = () => setSidebarOpen(false);

  return (
    <div className={`admin-layout ${sidebarOpen ? 'admin-sidebar-open-body' : ''}`}>
      <header className="admin-header">
        <button
          type="button"
          className="admin-sidebar-toggle"
          onClick={() => setSidebarOpen((o) => !o)}
          aria-label="Toggle menu"
          aria-expanded={sidebarOpen}
        >
          <span className="admin-sidebar-toggle-bar" />
          <span className="admin-sidebar-toggle-bar" />
          <span className="admin-sidebar-toggle-bar" />
        </button>
        <div className="admin-logo">
          <Logo variant="main" className="admin-logo-img" height={32} />
        </div>
        <div className="admin-header-actions">
          <button
            type="button"
            className={`admin-btn admin-btn-role ${isSuperAdmin ? 'admin-btn-superadmin' : ''}`}
            aria-label={isSuperAdmin ? 'Super Admin' : 'Admin'}
          >
            {isSuperAdmin ? 'Super Admin' : 'Admin'}
          </button>
          <button type="button" className="admin-btn admin-btn-logout" onClick={() => { for (const key of ['adminToken', 'adminRole', 'adminUser']) localStorage.removeItem(key); navigate('/admin/login', { replace: true }); }} aria-label="Logout">
            &rarr; Logout
          </button>
        </div>
      </header>

      <div className="admin-below-nav">
        <button
          type="button"
          className="admin-btn admin-btn-secondary"
          onClick={() => setPasswordModalOpen(true)}
          disabled={!canChangePassword}
          title={!canChangePassword && nextPasswordChangeAt ? `Next change allowed: ${new Date(nextPasswordChangeAt).toLocaleDateString()}` : 'Change password (once per month)'}
          aria-label="Change password"
        >
          Change password
        </button>
        {!isSuperAdmin ? (
          <button
            type="button"
            className="admin-btn admin-btn-danger"
            onClick={() => setDeleteModalOpen(true)}
            aria-label="Delete account"
          >
            Delete account
          </button>
        ) : null}
      </div>

      <div
        className={`admin-sidebar-overlay ${sidebarOpen ? 'admin-sidebar-overlay-open' : ''}`}
        onClick={closeSidebar}
        aria-hidden="true"
      />

      <div className="admin-body">
        <aside className={`admin-sidebar ${sidebarOpen ? 'admin-sidebar-open' : ''}`}>
          <nav className="admin-nav" onClick={closeSidebar}>
            <NavLink to="/admin/campaigns" className="admin-nav-link">Promotion campaigns</NavLink>
            {isSuperAdmin && <NavLink to="/admin/prospects" className="admin-nav-link">Partner prospects</NavLink>}
            {isSuperAdmin && <NavLink to="/admin/whatsapp" className="admin-nav-link">WhatsApp operations</NavLink>}
            {isSuperAdmin && <NavLink to="/admin/payment-review" className="admin-nav-link">Payment review</NavLink>}
            <NavLink to="/admin" end className={({ isActive }) => `admin-nav-link ${isActive ? 'active' : ''}`}>
              Dashboard
            </NavLink>
            <NavLink to="/admin/events" className={({ isActive }) => `admin-nav-link ${isActive ? 'active' : ''}`}>
              Events
            </NavLink>
            <NavLink to="/admin/online" className={({ isActive }) => `admin-nav-link ${isActive ? 'active' : ''}`}>
              Online
            </NavLink>
            <NavLink to="/admin/sales" className={({ isActive }) => `admin-nav-link ${isActive ? 'active' : ''}`}>
              Sales
            </NavLink>
            <NavLink to="/admin/coupons" className={({ isActive }) => `admin-nav-link ${isActive ? 'active' : ''}`}>
              Coupons
            </NavLink>
            <NavLink to="/admin/withdraw" className={({ isActive }) => `admin-nav-link ${isActive ? 'active' : ''}`}>
              Withdraw
            </NavLink>
            <NavLink to="/admin/scanner" className={({ isActive }) => `admin-nav-link ${isActive ? 'active' : ''}`}>
              Scanner
            </NavLink>
            {isSuperAdmin && (
              <NavLink to="/admin/top-users" className={({ isActive }) => `admin-nav-link ${isActive ? 'active' : ''}`}>
                Top Users
              </NavLink>
            )}
            {isSuperAdmin && (
              <NavLink to="/admin/admins" className={({ isActive }) => `admin-nav-link ${isActive ? 'active' : ''}`}>
                Admins
              </NavLink>
            )}
          </nav>
        </aside>

        <main className="admin-main">
          <Outlet />
        </main>
      </div>

      <ChangePasswordModal
        isOpen={passwordModalOpen}
        onClose={() => setPasswordModalOpen(false)}
        onSuccess={() => {
          setCanChangePassword(false);
          setNextPasswordChangeAt(new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString());
        }}
      />
      <AdminDeleteAccountModal
        isOpen={deleteModalOpen}
        onClose={() => setDeleteModalOpen(false)}
      />
    </div>
  );
};

export default AdminLayout;
