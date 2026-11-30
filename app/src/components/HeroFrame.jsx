import { useEffect, useRef, useState } from 'react';
import { mqMatches } from '../hooks/useViewport';

/**
 * Viền vàng thẻ thiệp hero trên desktop (2026-12-01, chủ nhà chọn kiểu "A · Bậc thang" + "Sáng theo chuột"
 * trong docs/hero-frame): khung đôi — nét ngoài + nét mảnh lùi 6px — góc khuyết bậc như bốn góc thiệp mời,
 * hạt ❖ giữa cạnh trên/dưới, hạt nhỏ trong mỗi góc khuyết.
 *  · Khi chữ thẻ hiện (.hero-stage.ready), viền mảnh cũ (.frame — trùng viền cuối của phong thư mở đầu)
 *    mờ đi và nét mới tự vẽ từ ❖ trên vòng hai bên xuống ❖ dưới (desktop.css "2b").
 *  · Bản sáng (.lit) của cùng khung chỉ lộ quanh con trỏ (mặt nạ tròn theo --mx/--my).
 * SVG vẽ theo đúng cỡ thẻ (ResizeObserver) nên nét luôn 1px sắc ở mọi bề rộng.
 * Ngoài desktop: desktop.css ẩn hết, thẻ giữ .frame cũ.
 * Thẻ đỏ cuối intro (IntroVideo, light={false}) vẽ cùng khung này thay viền mảnh, để lúc rời intro vào trang
 * hai thẻ giống hệt nhau; khi đó html[data-intro-card] → thẻ hero hiện sẵn khung, không vẽ lại.
 */
const A = 18; // lề viền ngoài
const S = 13; // cạnh ô khuyết ở góc
const D = 6; // viền trong lùi vào
const G = 13; // khe hở quanh ❖ giữa cạnh

const dia = (x, y, r) => `M${x} ${y - r}L${x + r} ${y}L${x} ${y + r}L${x - r} ${y}Z`;

function paths(w, h) {
  const L = A, T = A, R = w - A, B = h - A, cx = w / 2;
  const half = (dir) => {
    const X = (x) => cx + dir * (x - cx);
    return `M${X(cx + G)} ${T}H${X(R - S)}V${T + S}H${X(R)}V${B - S}H${X(R - S)}V${B}H${X(cx + G)}`;
  };
  const e = D + S;
  const inner = `M${cx} ${T + D}H${R - e}V${T + e}H${R - D}V${B - e}H${R - e}V${B - D}H${L + e}V${B - e}H${L + D}V${T + e}H${L + e}V${T + D}Z`;
  const c = D + 0.5;
  return {
    outer: [half(1), half(-1)],
    inner,
    holes: [dia(cx, T, 9), dia(cx, B, 9)],
    gems: [dia(cx, T, 5.5), dia(cx, B, 5.5), dia(L + c, T + c, 2.6), dia(R - c, T + c, 2.6), dia(L + c, B - c, 2.6), dia(R - c, B - c, 2.6)],
  };
}

function Frame({ p, className, svgRef }) {
  return (
    <svg ref={svgRef} className={className} viewBox={p ? `0 0 ${p.w} ${p.h}` : undefined} aria-hidden="true" focusable="false">
      {p && (
        <>
          {p.outer.map((d) => <path key={d} className="o" pathLength="1" d={d} />)}
          <path className="i" d={p.inner} />
          {p.holes.map((d, i) => <path key={d} className={i ? 'hole' : 'hole top'} d={d} />)}
          {p.gems.map((d, i) => <path key={d} className={i ? 'gem' : 'gem top'} d={d} />)}
        </>
      )}
    </svg>
  );
}

export default function HeroFrame({ light = true }) {
  const ref = useRef(null);
  const [p, setP] = useState(null);

  useEffect(() => {
    const host = ref.current && ref.current.parentElement;
    if (!host) return undefined;
    let last = '';
    const measure = () => {
      const w = host.offsetWidth, h = host.offsetHeight;
      const k = `${w}x${h}`;
      if (!w || !h || k === last) return;
      last = k;
      setP({ w, h, ...paths(w, h) });
    };
    measure();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(measure) : null;
    if (ro) ro.observe(host); else window.addEventListener('resize', measure);

    // Sáng theo chuột: chỉ máy có chuột
    if (!light || !mqMatches('(hover: hover) and (pointer: fine)')) {
      return () => { if (ro) ro.disconnect(); else window.removeEventListener('resize', measure); };
    }
    let raf = 0, ev = null;
    const paint = () => {
      raf = 0;
      const r = host.getBoundingClientRect();
      if (!r.width || !r.height) return;
      host.style.setProperty('--mx', `${(((ev.clientX - r.left) / r.width) * 100).toFixed(2)}%`);
      host.style.setProperty('--my', `${(((ev.clientY - r.top) / r.height) * 100).toFixed(2)}%`);
      host.classList.add('d-hover');
    };
    const move = (e) => { ev = e; if (!raf) raf = requestAnimationFrame(paint); };
    const leave = () => { if (raf) cancelAnimationFrame(raf); raf = 0; host.classList.remove('d-hover'); };
    host.addEventListener('pointermove', move);
    host.addEventListener('pointerleave', leave);
    return () => {
      if (ro) ro.disconnect(); else window.removeEventListener('resize', measure);
      host.removeEventListener('pointermove', move);
      host.removeEventListener('pointerleave', leave);
      if (raf) cancelAnimationFrame(raf);
    };
  }, []);

  return (
    <>
      <Frame p={p} className="d-hframe" svgRef={ref} />
      {light && <Frame p={p} className="d-hframe lit" />}
    </>
  );
}
