import { useEffect, useRef, useState } from 'react';
import { mqMatches } from '../hooks/useViewport';

/**
 * Khung hoa màu nước quanh ảnh chân dung (desktop, 2026-11-30, chủ nhà duyệt docs/family-frame).
 *
 * Tranh: public/assets/family/frame.webp — fal (Nano Banana Pro) vẽ quanh đúng khung vòm 3:4 của
 * ảnh, nền trắng đã tách thành trong suốt, góc dưới trái để trống cho chữ ký (nguồn:
 * ~/Downloads/wedding-video/living/frame/wc5-1.png). Cô dâu dùng bản lật gương → góc trống rơi
 * vào chữ M bên phải.
 *
 * Mọc theo tay cuộn: khung bắt đầu hiện khi đỉnh ảnh ló lên đáy màn (92 % chiều cao) và hiện đủ
 * khi ảnh nằm giữa màn; cuộn ngược thì thu lại. Một mặt nạ (hai nét rất dày, làm nhoè) chạy từ
 * giữa chân khung ra hai góc rồi lên hai bên, gặp nhau ở đỉnh vòm. Tiến độ đuổi theo vị trí cuộn
 * với hệ số 0,12 mỗi khung hình nên mềm, không giật theo nấc lăn chuột.
 *
 * Toạ độ theo "đơn vị khung": ảnh 480×640, vòm bán kính 240. SVG rộng 660×780 đơn vị, lệch
 * (-90, -90) so với ảnh — desktop.css đặt nó theo % nên co giãn cùng ảnh.
 */
const FW = 480; const FH = 640; const R = 240; const SIDE = FH - R; const ARC = Math.PI * R; const L = SIDE * 2 + ARC;
const OX = 90; const OY = 90; const VW = FW + 180; const VH = FH + 140;
// vị trí tranh (đơn vị khung): khung vòm trong tranh nằm ở 371,461 cỡ 1113.6×1474.6 px / 1856×2304
const ART = { x: -70, y: -110, w: 800, h: 1000 };
const SEG = { draw: 4.2, drawAt: 0.2, fade: 1.6, fadeAt: 0.1, total: 4.4 };

function arch(s) {
  if (s < SIDE) return { x: 0, y: FH - s, nx: -1, ny: 0 };
  if (s < SIDE + ARC) {
    const th = Math.PI - (s - SIDE) / R;
    return { x: R + R * Math.cos(th), y: R - R * Math.sin(th), nx: Math.cos(th), ny: -Math.sin(th) };
  }
  return { x: FW, y: R + (s - SIDE - ARC), nx: 1, ny: 0 };
}
const pt = (s, off) => { const a = arch(s); return [a.x + a.nx * off + OX, a.y + a.ny * off + OY]; };
function smooth(P) {
  const f = (v) => v.toFixed(1);
  let d = `M${f(P[0][0])} ${f(P[0][1])}`;
  for (let i = 0; i < P.length - 1; i += 1) {
    const p0 = P[i - 1] || P[i]; const p1 = P[i]; const p2 = P[i + 1]; const p3 = P[i + 2] || p2;
    d += `C${f(p1[0] + (p2[0] - p0[0]) / 6)} ${f(p1[1] + (p2[1] - p0[1]) / 6)} ${f(p2[0] - (p3[0] - p1[0]) / 6)} ${f(p2[1] - (p3[1] - p1[1]) / 6)} ${f(p2[0])} ${f(p2[1])}`;
  }
  return d;
}
// từ giữa chân khung ra góc (sign -1 trái, 1 phải), rồi lên theo cạnh và vòm tới đỉnh
function revealPath(sign) {
  const P = [];
  for (let i = 0; i <= 10; i += 1) P.push([FW / 2 + sign * (FW / 2 + 40) * (i / 10) + OX, FH + 60 + OY]);
  const s0 = sign < 0 ? 0 : L; const s1 = SIDE + ARC / 2;
  for (let i = 1; i <= 70; i += 1) P.push(pt(s0 + ((s1 - s0) * i) / 70, 60));
  return smooth(P);
}
const PATHS = [revealPath(-1), revealPath(1)];
const clamp = (x) => Math.max(0, Math.min(1, x));
const easeIO = (x) => 0.5 - 0.5 * Math.cos(Math.PI * clamp(x));

// Bản thưa cho điện thoại dọc (B3, 01/12): giữ vòng hoa đỉnh vòm + chùm hoa góc dưới phía không có chữ ký,
// hai bên làm mờ dần. Toạ độ đơn vị khung; cô dâu lật gương nên chùm góc dưới đổi bên.
const TRIM = { top: [250, 420], corner: { x: 560, y: 720, r: 250 } };

export default function FamilyFrame({ side, trim = false }) {
  const svgRef = useRef(null);
  const [near, setNear] = useState(false);
  const curRef = useRef(0); // tiến độ hiện tại, giữ qua lần chạy lại effect khi tranh vừa tải
  const id = `ff-${side}`;

  // Tải tranh khi ảnh còn cách màn khoảng một màn hình
  useEffect(() => {
    const svg = svgRef.current;
    if (!svg || typeof IntersectionObserver === 'undefined') { setNear(true); return undefined; }
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setNear(true); io.disconnect(); } }, { rootMargin: '100% 0px' });
    io.observe(svg.parentElement);
    return () => io.disconnect();
  }, []);

  // Tiến độ theo vị trí cuộn
  useEffect(() => {
    const svg = svgRef.current;
    const frame = svg?.parentElement?.querySelector('.family-photo-frame');
    if (!svg || !frame) return undefined;
    const paths = svg.querySelectorAll('.ff-rv');
    const img = svg.querySelector('image');
    const reduce = mqMatches('(prefers-reduced-motion: reduce)');
    let raf = 0;
    const goal = () => {
      if (reduce) return 1;
      const r = frame.getBoundingClientRect(); const vh = window.innerHeight;
      const start = vh * 0.92; const end = (vh - r.height) / 2 + 10;
      return clamp((start - r.top) / (start - end));
    };
    const paint = () => {
      const t = curRef.current * SEG.total;
      const off = (1 - easeIO((t - SEG.drawAt) / SEG.draw)).toFixed(4);
      paths.forEach((p) => { p.style.strokeDashoffset = off; });
      if (img) img.style.opacity = easeIO((t - SEG.fadeAt) / SEG.fade).toFixed(3);
    };
    const tick = () => {
      raf = 0;
      const g = goal(); const d = g - curRef.current;
      curRef.current = Math.abs(d) < 0.0008 ? g : curRef.current + d * 0.12;
      paint();
      if (curRef.current !== g) raf = requestAnimationFrame(tick);
    };
    const kick = () => { if (!raf) raf = requestAnimationFrame(tick); };
    kick();
    window.addEventListener('scroll', kick, { passive: true });
    window.addEventListener('resize', kick);
    return () => {
      window.removeEventListener('scroll', kick);
      window.removeEventListener('resize', kick);
      cancelAnimationFrame(raf);
    };
  }, [near]);

  return (
    <svg ref={svgRef} className="family-frame" viewBox={`0 0 ${VW} ${VH}`} aria-hidden="true" focusable="false">
      <defs>
        <filter id={`${id}-soft`} x="-30%" y="-30%" width="160%" height="160%">
          <feGaussianBlur stdDeviation="34" />
        </filter>
        <mask id={`${id}-m`} maskUnits="userSpaceOnUse" x="-200" y="-200" width={VW + 400} height={VH + 400}>
          <g filter={`url(#${id}-soft)`}>
            {PATHS.map((d, i) => (
              <path key={i} className="ff-rv" d={d} pathLength="1" fill="none" stroke="#fff" strokeWidth="380" strokeLinecap="round" strokeDasharray="1 1" style={{ strokeDashoffset: 1 }} />
            ))}
          </g>
        </mask>
        {trim && (
          <>
            <linearGradient id={`${id}-tt`} gradientUnits="userSpaceOnUse" x1="0" y1={TRIM.top[0]} x2="0" y2={TRIM.top[1]}>
              <stop offset="0" stopColor="#fff" /><stop offset="1" stopColor="#000" />
            </linearGradient>
            <radialGradient id={`${id}-tc`} gradientUnits="userSpaceOnUse" cx={side === 'bride' ? VW - TRIM.corner.x : TRIM.corner.x} cy={TRIM.corner.y} r={TRIM.corner.r}>
              <stop offset="0.5" stopColor="#fff" /><stop offset="1" stopColor="#fff" stopOpacity="0" />
            </radialGradient>
            <mask id={`${id}-t`} maskUnits="userSpaceOnUse" x="-300" y="-300" width="1300" height="1400">
              <rect x="-300" y="-300" width="1300" height="1400" fill={`url(#${id}-tt)`} />
              <rect x="-300" y="-300" width="1300" height="1400" fill={`url(#${id}-tc)`} />
            </mask>
          </>
        )}
      </defs>
      <g mask={trim ? `url(#${id}-t)` : undefined}>
      {near && (
        <image
          href="/assets/family/frame.webp"
          x={ART.x}
          y={ART.y}
          width={ART.w}
          height={ART.h}
          preserveAspectRatio="none"
          mask={`url(#${id}-m)`}
          style={{ opacity: 0 }}
          transform={side === 'bride' ? `translate(${VW} 0) scale(-1 1)` : undefined}
        />
      )}
      </g>
    </svg>
  );
}
