import { StrictMode, lazy, Suspense } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import './styles/globals.css';
import './styles/sections.css';
import './styles/desktop.css';
import './styles/mobile.css';
import './styles/tablet.css';
import ErrorBoundary from './components/ErrorBoundary.jsx';
import App from './App.jsx';
import { startIntroPreload } from './components/intro/preload';
import { ADULT_CARDS } from './adult/cards';
// Trang admin chỉ một người dùng — tách thành bundle riêng để 600 khách không
// phải tải code quản trị (MediaManager, bảng RSVP…) mà họ không bao giờ thấy.
const AdminApp = lazy(() => import('./admin/AdminApp.jsx'));
// /adult: thiệp bố mẹ hai bên gửi đồng nghiệp, cấp trên — bundle riêng như admin.
const AdultApp = lazy(() => import('./adult/AdultApp.jsx'));

// Trình phát nhạc kiểu "đĩa than" trên điện thoại/tablet.
// CSS khoá theo html[data-player="dia"]; desktop vẫn dùng giao diện cũ.
document.documentElement.setAttribute('data-player', 'dia');

// Phong bì mở đầu: tải clip ngay, trước khi dựng trang (intro/preload.js)
startIntroPreload();

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <ErrorBoundary>
      <BrowserRouter>
        <Routes>
          <Route path="/admin/*" element={<Suspense fallback={null}><AdminApp /></Suspense>} />
          <Route path="/adult" element={<Suspense fallback={null}><AdultApp /></Suspense>} />
          {/* Cùng trang, địa chỉ gốc của thẻ xem trước (og:url) — xem vite.config.js */}
          <Route path="/thiep-moi/*" element={<Suspense fallback={null}><AdultApp /></Suspense>} />
          {/* Tấm thiệp bố mẹ thứ hai: cùng trang, khác ngày giờ và nơi (adult/cards.js) */}
          <Route path="/kinh-moi/*" element={<Suspense fallback={null}><AdultApp card={ADULT_CARDS.second} /></Suspense>} />
          <Route path="*" element={<App />} />
        </Routes>
      </BrowserRouter>
    </ErrorBoundary>
  </StrictMode>
);
