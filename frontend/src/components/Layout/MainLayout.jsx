import { Outlet, useLocation } from 'react-router-dom';
import Navbar from './Navbar';
import Footer from './Footer';
import ChatWidget from '../ChatWidget';

export default function MainLayout() {
  const location = useLocation();
  const authPage = location.pathname === '/login' || location.pathname === '/register';

  return (
    <div className="min-h-screen bg-[radial-gradient(circle_at_top,rgba(134,193,67,.12),transparent_35%),radial-gradient(circle_at_20%_20%,rgba(200,162,74,.10),transparent_28%),radial-gradient(circle_at_80%_0%,rgba(255,255,255,.06),transparent_26%),linear-gradient(180deg,#14362d_0%,#0f2a22_42%,#081713_100%)] text-[#f5f1e6]">
      <Navbar authPage={authPage} />
      <main className={authPage ? 'min-h-[calc(100vh-84px)]' : 'min-h-[calc(100vh-168px)]'}>
        <Outlet />
      </main>
      {authPage ? null : <Footer />}
      {authPage ? null : <ChatWidget />}
    </div>
  );
}
