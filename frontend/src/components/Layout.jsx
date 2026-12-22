import { Outlet } from 'react-router-dom';
import Navbar from './Navbar';

export default function Layout() {
  return (
    <div className="app-shell">
      <Navbar />
      <main className="container">
        <Outlet />
      </main>
      <footer className="footer">
        Personal Finance Tracker · React 18 · Express · PostgreSQL · Redis Caching · RBAC
      </footer>
    </div>
  );
}
