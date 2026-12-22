import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  BookOpen,
  ClipboardList,
  LayoutDashboard,
  LogOut,
  Menu,
  SearchCheck,
  ShieldCheck,
  UserCircle2,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import BrandLogo from './BrandLogo';
import { RoleBadge } from './StatusBadge';

export default function Layout({ children }) {
  const { user, isAuthenticated, logout } = useAuth();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleLogout = async () => {
    await logout();
    setMobileOpen(false);
    navigate('/');
  };

  const navLinkClass = ({ isActive }) =>
    `inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold transition ${
      isActive
        ? 'bg-white/15 text-gold-light'
        : 'text-white/85 hover:bg-white/10 hover:text-white'
    }`;

  return (
    <div className="flex min-h-screen flex-col bg-surface text-ink">
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>

      <header className="sticky top-0 z-40 border-b border-white/10 bg-navy text-white shadow-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <Link to="/" className="rounded-lg focus-visible:outline-cyanAccent-light" onClick={() => setMobileOpen(false)}>
            <BrandLogo inverted />
          </Link>

          <nav aria-label="Main navigation" className="hidden items-center gap-1 md:flex">
            <NavLink to="/" end className={navLinkClass}>
              Home
            </NavLink>
            <NavLink to="/programs" className={navLinkClass}>
              <BookOpen className="h-4 w-4" aria-hidden="true" />
              Programs
            </NavLink>
            <NavLink to="/track" className={navLinkClass}>
              <SearchCheck className="h-4 w-4" aria-hidden="true" />
              Track Status
            </NavLink>
            {isAuthenticated && (
              <>
                <NavLink to="/dashboard" className={navLinkClass}>
                  <LayoutDashboard className="h-4 w-4" aria-hidden="true" />
                  Dashboard
                </NavLink>
                {user?.role === 'student' && (
                  <NavLink to="/applications" className={navLinkClass}>
                    <ClipboardList className="h-4 w-4" aria-hidden="true" />
                    My Applications
                  </NavLink>
                )}
                {user?.role === 'administrator' && (
                  <>
                    <NavLink to="/admin/applications" className={navLinkClass}>
                      <ClipboardList className="h-4 w-4" aria-hidden="true" />
                      Review
                    </NavLink>
                    <NavLink to="/admin/users" className={navLinkClass}>
                      <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                      Users
                    </NavLink>
                  </>
                )}
                {user?.role === 'mentor' && (
                  <NavLink to="/dashboard#students" className={navLinkClass}>
                    <Users className="h-4 w-4" aria-hidden="true" />
                    Mentees
                  </NavLink>
                )}
                <NavLink to="/profile" className={navLinkClass}>
                  <UserCircle2 className="h-4 w-4" aria-hidden="true" />
                  Profile
                </NavLink>
              </>
            )}
          </nav>

          <div className="hidden items-center gap-3 md:flex">
            {isAuthenticated ? (
              <>
                <RoleBadge role={user.role} />
                <button
                  type="button"
                  onClick={handleLogout}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-white/20 px-3 py-1.5 text-sm font-semibold text-white transition hover:border-cyanAccent-light hover:bg-white/10"
                >
                  <LogOut className="h-4 w-4" aria-hidden="true" />
                  Sign out
                </button>
              </>
            ) : (
              <>
                <Link
                  to="/login"
                  className="rounded-lg px-3.5 py-2 text-sm font-semibold text-white/90 transition hover:bg-white/10 hover:text-white"
                >
                  Sign in
                </Link>
                <Link to="/register" className="btn-gold py-2">
                  Register
                </Link>
              </>
            )}
          </div>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            className="inline-flex items-center justify-center rounded-lg p-2 text-white hover:bg-white/10 md:hidden"
            aria-expanded={mobileOpen}
            aria-controls="mobile-nav"
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
          >
            {mobileOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
          </button>
        </div>

        {mobileOpen && (
          <nav id="mobile-nav" aria-label="Mobile navigation" className="border-t border-white/10 bg-navy-dark px-4 py-4 md:hidden">
            <div className="flex flex-col gap-2">
              <NavLink to="/" end className={navLinkClass} onClick={() => setMobileOpen(false)}>
                Home
              </NavLink>
              <NavLink to="/programs" className={navLinkClass} onClick={() => setMobileOpen(false)}>
                Programs
              </NavLink>
              <NavLink to="/track" className={navLinkClass} onClick={() => setMobileOpen(false)}>
                Track Status
              </NavLink>
              {isAuthenticated ? (
                <>
                  <NavLink to="/dashboard" className={navLinkClass} onClick={() => setMobileOpen(false)}>
                    Dashboard
                  </NavLink>
                  {user?.role === 'student' && (
                    <NavLink to="/applications" className={navLinkClass} onClick={() => setMobileOpen(false)}>
                      My Applications
                    </NavLink>
                  )}
                  {user?.role === 'administrator' && (
                    <>
                      <NavLink to="/admin/applications" className={navLinkClass} onClick={() => setMobileOpen(false)}>
                        Review Applications
                      </NavLink>
                      <NavLink to="/admin/users" className={navLinkClass} onClick={() => setMobileOpen(false)}>
                        Users & RBAC
                      </NavLink>
                    </>
                  )}
                  <NavLink to="/profile" className={navLinkClass} onClick={() => setMobileOpen(false)}>
                    Profile
                  </NavLink>
                  <div className="mt-2 flex items-center justify-between border-t border-white/10 pt-3">
                    <RoleBadge role={user.role} />
                    <button
                      type="button"
                      onClick={handleLogout}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-white/25 px-3 py-1.5 text-sm font-semibold text-white"
                    >
                      <LogOut className="h-4 w-4" />
                      Sign out
                    </button>
                  </div>
                </>
              ) : (
                <div className="mt-2 flex flex-col gap-2 border-t border-white/10 pt-3">
                  <Link to="/login" className="btn-outline w-full" onClick={() => setMobileOpen(false)}>
                    Sign in
                  </Link>
                  <Link to="/register" className="btn-gold w-full" onClick={() => setMobileOpen(false)}>
                    Register
                  </Link>
                </div>
              )}
            </div>
          </nav>
        )}
      </header>

      <main id="main-content" className="flex-1">
        {children}
      </main>

      <footer className="border-t border-navy/10 bg-navy text-white/80">
        <div className="mx-auto flex max-w-7xl flex-col gap-4 px-4 py-8 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
          <div>
            <p className="text-sm font-bold text-white">
              S2A <span className="text-gold">Next Gen</span>
            </p>
            <p className="mt-0.5 text-xs tracking-wide text-cyanAccent-light">
              Academic | Research | AI Solutions | Virtual Labs
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-5 text-xs">
            <Link to="/" className="hover:text-white">Home</Link>
            <Link to="/programs" className="hover:text-white">Programs</Link>
            <Link to="/track" className="hover:text-white">Track Status</Link>
            <Link to="/register" className="hover:text-white">Register</Link>
            <Link to="/login" className="hover:text-white">Sign in</Link>
            {isAuthenticated && (
              <Link to="/dashboard" className="hover:text-white">Dashboard</Link>
            )}
            <span className="text-white/50">Phase 2 · Programs & Applications</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
