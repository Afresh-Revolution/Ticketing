import { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import Logo from './Logo';
import './Navbar.css';

const Navbar = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { isAuthenticated, user, logout } = useAuth();
  const [scrolled, setScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    const handleScroll = () => {
      const isScrolled = window.scrollY > 20;
      setScrolled(isScrolled);
    };

    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  useEffect(() => {
    const id = setTimeout(() => setMobileMenuOpen(false), 0);
    return () => clearTimeout(id);
  }, [location]);

  const handleLogout = () => {
    setMobileMenuOpen(false);
    logout();
    navigate('/');
  };

  const isHomePage = location.pathname === '/';

  return (
    <nav className={`navbar ${scrolled ? 'scrolled' : ''} ${!isHomePage ? 'scrolled' : ''}`}>
      <div
        className={`nav-overlay ${mobileMenuOpen ? 'active' : ''}`}
        onClick={() => setMobileMenuOpen(false)}
      />
      <div className="navbar-container">
        <div className="logo" onClick={() => navigate('/')}>
          <Logo variant="main" className="logo-img" />
        </div>

        <div id="primary-navigation" className={`nav-links ${mobileMenuOpen ? 'active' : ''}`}>
          <a
            onClick={() => {
              setMobileMenuOpen(false);
              if (location.pathname === '/') {
                document.getElementById('platform')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                return;
              }
              navigate('/#platform');
            }}
            className="nav-link"
          >
            Features
          </a>
          <a onClick={() => navigate('/city/jos')} className="nav-link">
            Discover
          </a>
          <a onClick={() => navigate('/events')} className="nav-link">
            Explore Events
          </a>
          <a onClick={() => navigate('/experiences')} className="nav-link">
            Experiences
          </a>

          {isAuthenticated ? (
            <>
              <a onClick={() => navigate('/my-tickets')} className="nav-link">
                My Tickets
              </a>
              <div className="nav-user-info">
                <span className="nav-user-name">Hi, {user?.name?.split(' ')[0] || 'User'}</span>
                <button
                  type="button"
                  className="nav-btn-logout"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    navigate('/account');
                  }}
                >
                  Account
                </button>
                <button type="button" className="nav-btn-logout" onClick={handleLogout}>
                  Logout
                </button>
              </div>
            </>
          ) : (
            <button className="nav-btn-signin" onClick={() => navigate('/login')}>
              Sign In
            </button>
          )}
        </div>

        <button
          className="mobile-menu-btn"
          onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
          aria-label={mobileMenuOpen ? 'Close menu' : 'Open menu'}
          aria-expanded={mobileMenuOpen}
          aria-controls="primary-navigation"
        >
          <span className={`hamburger ${mobileMenuOpen ? 'open' : ''}`} />
        </button>
      </div>
    </nav>
  );
};

export default Navbar;
