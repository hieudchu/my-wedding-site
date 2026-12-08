import { useEffect, useRef, useState } from 'react';
import { gateFiles, useIntroClip, onIntroProgress } from './preload';

/**
 * Phong bì mở thiệp — màn đầu của IntroVideo. Phong bì đỏ rượu vang, ren đục lỗ, hoa dập nổi, dấu sáp vàng logo HM.
 * Clip đặt theo khung thẻ hero thật (`rect`, clipBox) nên ở máy nào thẻ trong clip cũng trùng thẻ trang.
 * Mở ra bốn vạt; ở giữa: lần đầu (`reveal` false) là khung đầu video cưới, tải lại (`reveal` true) là thẻ đỏ trống.
 * - Khổ dọc: clip 2:3 khít thẻ, nền đục (nền hoa + thẻ ghép sẵn trong clip).
 * - Khổ ngang / máy tính (`wide`): clip dọc xoay 90° (vạt mang dấu sáp mở lên trên, dấu sáp vẽ lại đứng thẳng),
 *   phong bì 3:2 giữa thẻ (IntroVideo fit32), NỀN TRONG SUỐT để lộ đúng nền hoa của trang.
 * Ảnh chờ = khung đầu của đúng clip sẽ phát → lúc chạm không nháy. Nguồn dựng: ~/Downloads/wedding-video/envelope/v2/.
 */

// Thẻ trong khung hình clip (tỉ lệ theo rộng/cao clip), đo ở khung cuối: khổ dọc / xoay ngang
const CLIP_CARD = { x: 0.1791, y: 0.2324, w: 0.6409, h: 0.5353 };
const CLIP_CARD_W = { x: 0.2324, y: 0.1791, w: 0.5353, h: 0.6409 };
// Clip chiếu mọi khung Kling ở 60 khung/giây (chủ thiệp: "mở hơi chậm" → 2,5×): vạt nằm yên ở ~1,77 s
const GATE_CUT_S = 1.77;
const GATE_FADE_MS = 900; // = .intro-gate transition; review 25/11: 0,65 s nhìn như hai vạt bên "tắt phụt"
export const GATE_LEAD_S = GATE_CUT_S; // chạm → video chạy (IntroVideo canh nhạc)
// Giữa thẻ (chỗ dấu HM) hết bị vạt che: đo trên open-card.mp4 / open-card-w.webm, vùng dấu lộ ≥ 95% từ 1,30–1,32 s
const GATE_REVEAL_S = 1.3;
// Khách quét QR (plan qrReturn, chủ thiệp 12/2026 "rút ngắn cả đoạn phong bì"): clip mở nhanh hơn,
// vạt nằm yên sau ~1 s thay vì 1,77 s; phong bì tan 0,5 s (= html[data-qr-back] .intro-gate)
const FAST_RATE = 1.7;
const FAST_FADE_MS = 500;

/** Khung clip (toạ độ màn hình) sao cho thẻ trong clip trùng `rect` của thẻ thật. */
function clipBox(rect, wide) {
  if (!rect) return null;
  const C = wide ? CLIP_CARD_W : CLIP_CARD;
  const w = rect.w / C.w;
  const h = rect.h / C.h;
  return { left: rect.x - C.x * w, top: rect.y - C.y * h, width: w, height: h };
}

/** Nút "Chạm để mở thiệp": giữa khoảng trống dưới phong bì; phong bì ngang mà dưới không còn chỗ (điện thoại ngang,
 *  máy gập) thì giữa khoảng trống phía trên phong bì; hết chỗ nữa mới nằm trên vạt dưới (giữa mép dưới dấu sáp, ~69%
 *  cao thẻ, và mép phong bì); còn lại để CSS. */
const CTA_H = 64;
const PILL_H = 38;
function ctaPlace(rect, wide, snug) {
  if (!rect || typeof window === 'undefined') return undefined;
  const bottom = rect.y + rect.h;
  const below = window.innerHeight - bottom;
  if (below >= CTA_H + 16) return { top: Math.round(bottom + Math.min(48, (below - CTA_H) / 2)), bottom: 'auto' };
  if (snug) return snug(below);
  if (wide) {
    // Còn chỗ phía trên phong bì (khổ ngang: nav chưa hiện, ~76px) → nút nằm giữa khoảng trống đó, không đè lên thiệp
    // (chủ thiệp 25/11, iPhone Duo). Không đủ chỗ mới đặt lên vạt dưới như cũ.
    if (rect.y >= PILL_H + 20) {
      return { top: Math.round((rect.y - PILL_H) / 2), bottom: 'auto', left: Math.round(rect.x + rect.w / 2) };
    }
    const band = rect.h * 0.31;
    return { top: Math.round(rect.y + rect.h * 0.69 + Math.max(0, (band - PILL_H) / 2)), bottom: 'auto', left: Math.round(rect.x + rect.w / 2) };
  }
  return undefined;
}

/**
 * @param rect    khung phong bì (thẻ hero; khổ ngang: phần 3:2 giữa thẻ) — chưa đo được thì chưa hiện
 * @param reveal  tải lại: clip mở ra thẻ đỏ trống
 * @param wide    khổ ngang / máy tính: clip xoay ngang, nền trong suốt
 * @param onOpen  gọi trong cú chạm (đồng bộ) — nhạc + tiếng giấy, làm nóng video
 * @param onReveal giữa thẻ vừa lộ ra (GATE_REVEAL_S) — tải lại: dấu HM hiện cùng lúc thẻ lộ ra
 * @param fast    khách quét QR: clip mở nhanh FAST_RATE×, phong bì tan nhanh
 * @param onCut   vạt nằm yên (GATE_CUT_S)
 * @param onDone  clip đã mờ hết: gỡ phong bì
 */
export default function IntroGate({ rect, reveal, wide, fast = false, adult = false, onOpen, onReveal, onCut, onDone }) {
  // Khổ ngang tải lại: thẻ trong phong bì là 3:2, thẻ trang rộng hơn → phong bì cũng mờ đi (như lần đầu) để
  // IntroVideo giãn thẻ đỏ ra đúng thẻ trang; khổ dọc giữ khung cuối rồi rời lớp phủ.
  const hold = reveal && !wide;
  const [step, setStep] = useState('idle'); // idle → (fs: chờ toàn màn) → vid → fade / hold (tải lại khổ dọc)
  const [imgReady, setImgReady] = useState(false);
  const [clipReady, setClipReady] = useState(false);
  const ready = imgReady && clipReady && !!rect;
  // 01/12 (chủ thiệp chọn B "Dấu sáp ấm dần", docs/gate-loading): phong bì hiện ngay khi ảnh chờ giải mã xong; trong lúc
  // clip còn tải, dấu sáp tối như đồng hun và sáng dần thành vàng theo tiến độ, vòng chỉ vàng quanh dấu khép lại (--ld)
  const shown = imgReady && !!rect;
  // 03/12: dòng "Trân trọng kính mời" chỉ hiện khi đã có Cormorant 600, không thì trình duyệt vẽ tạm Georgia Bold
  // (đậm, rộng hơn) rồi đổi font trước mắt khách. Mạng quá chậm thì sau 4 s cứ hiện bằng font dự phòng.
  const [fontOk, setFontOk] = useState(() => !document.fonts || document.fonts.check('600 13px "Cormorant Garamond"', 'TRÂN TRỌNG KÍNH MỜI'));
  useEffect(() => {
    if (fontOk) return undefined;
    let live = true;
    const ok = () => { if (live) setFontOk(true); };
    document.fonts.load('600 13px "Cormorant Garamond"', 'TRÂN TRỌNG KÍNH MỜI').then(ok, ok);
    const t = setTimeout(ok, 4000);
    return () => { live = false; clearTimeout(t); };
  }, [fontOk]);
  const gateRef = useRef(null);
  useEffect(() => onIntroProgress((v) => gateRef.current?.style.setProperty('--ld', v.toFixed(3))), []);
  const clipRef = useRef(null);
  const stillRef = useRef(null);
  const timers = useRef([]);
  const raf = useRef(0);
  const cut = useRef(false);
  const later = (fn, ms) => timers.current.push(setTimeout(fn, ms));
  useEffect(() => () => { timers.current.forEach(clearTimeout); cancelAnimationFrame(raf.current); }, []);

  // decode() xong mới hiện (onLoad bắn trước khi ảnh giải mã xong)
  const onImg = (e) => {
    const done = () => setImgReady(true);
    const img = e?.currentTarget;
    if (e?.type === 'load' && img?.decode) img.decode().then(done, done); else done();
  };
  // Clip chưa nằm trọn trong máy thì chưa cho chạm (01/12: trước đây chờ canplaythrough hoặc 1,5 s → trên 5G chạm lúc
  // clip mới tải ~0–35 % là khựng). preload.js tải cả clip thành blob; quá 8 s thì phát từ mạng như cũ.
  const blobUrl = useIntroClip();
  const [netSrc, setNetSrc] = useState(false); // blob không phát được (trình duyệt lạ) → quay về URL mạng
  useEffect(() => {
    if (blobUrl === undefined) return undefined;
    if (blobUrl && !netSrc) { setClipReady(true); return undefined; }
    // phát từ mạng: chờ trình duyệt báo đủ, tối đa 1,5 s như trước
    const v = clipRef.current;
    const ok = () => setClipReady(true);
    if (!v || v.readyState >= 4) { ok(); return undefined; }
    v.addEventListener('canplaythrough', ok);
    v.addEventListener('error', ok);
    const t = setTimeout(ok, 1500);
    return () => { v.removeEventListener('canplaythrough', ok); v.removeEventListener('error', ok); clearTimeout(t); };
  }, [blobUrl, netSrc]);

  // Tải lại khổ dọc: chép khung cuối của clip ra <canvas> đè lên. Safari không chụp <video> vào ảnh của View
  // Transition → vạt phong bì (và thẻ đỏ có sẵn trong clip) biến mất một nhịp lúc lớp phủ rời đi (chủ thiệp 27/11).
  useEffect(() => {
    if (step !== 'hold') return;
    const v = clipRef.current;
    const c = stillRef.current;
    if (!v || !c || !v.videoWidth) return;
    try {
      c.width = v.videoWidth;
      c.height = v.videoHeight;
      c.getContext('2d').drawImage(v, 0, 0);
    } catch { /* không vẽ được: giữ clip như cũ */ }
  }, [step]);

  /** Mở xong. Lần đầu: video chạy dưới phong bì, phong bì mờ rồi gỡ. Tải lại: đứng ở khung cuối. */
  const revealed = useRef(false);
  const revealNow = () => { if (!revealed.current) { revealed.current = true; onReveal?.(); } };
  const toVideo = () => {
    if (cut.current) return;
    cut.current = true;
    revealNow(); // clip không chạy được / hết sớm: vẫn báo
    cancelAnimationFrame(raf.current);
    if (hold) {
      clipRef.current?.pause();
      setStep('hold');
      onCut?.();
      return;
    }
    onCut?.();
    setStep('fade');
    later(() => onDone?.(), (fast ? FAST_FADE_MS : GATE_FADE_MS) + 50);
  };

  const open = () => {
    if (step !== 'idle' || !ready) return;
    // Điện thoại ngang (Android): cú chạm này vừa xin toàn màn (useLandscapeFullscreen, chạy trước ở pha capture) → màn
    // sắp cao lên, thẻ hero đổi chỗ. Chờ màn đổi cỡ xong + IntroVideo đo lại thẻ (~100 ms) rồi mới mở, để phong bì mở
    // đúng chỗ thẻ mới (nhạc + tiếng giấy cũng vào lúc đó cho khớp vạt; trang đã được chạm nên vẫn phát được).
    const de = document.documentElement;
    if (de.dataset.fsPending !== undefined) {
      setStep('fs');
      const t0 = Date.now();
      const wait = () => {
        if (de.dataset.fsPending !== undefined && Date.now() - t0 < 1500) { later(wait, 50); return; }
        later(start, 350);
      };
      wait();
      return;
    }
    start();
  };
  const start = () => {
    onOpen?.(); // đồng bộ, trong cú chạm (trừ khi vừa chờ toàn màn ở trên)
    const v = clipRef.current;
    if (!v) { toVideo(); return; }
    if (fast) { v.defaultPlaybackRate = FAST_RATE; v.playbackRate = FAST_RATE; }
    let shown = false;
    const show = () => { if (!shown) { shown = true; setStep('vid'); } };
    if (v.requestVideoFrameCallback) v.requestVideoFrameCallback(show);
    else v.addEventListener('playing', show, { once: true });
    const watch = () => {
      if (v.currentTime >= GATE_REVEAL_S) revealNow();
      if (v.currentTime >= GATE_CUT_S || v.ended) { toVideo(); return; }
      raf.current = requestAnimationFrame(watch);
    };
    v.play().then(() => { raf.current = requestAnimationFrame(watch); }, toVideo); // không phát được → vào luôn
  };

  const box = clipBox(rect, wide);
  const files = gateFiles(reveal, wide);
  const idleSrc = files.idle;
  // undefined = còn đang tải blob: chưa gắn src (gắn URL mạng lúc này là tải clip hai lần)
  const clipSrc = blobUrl === undefined ? undefined : (blobUrl && !netSrc ? blobUrl : files.clip);
  const place = box ? { left: box.left, top: box.top, width: box.width, height: box.height } : undefined;
  // Vệt ánh kim trên dấu sáp (gợi ý chạm): lớp tròn cắt đúng chỗ dấu trên ảnh chờ (tâm ~giữa clip, Ø ≈ 23% bề ngắn).
  // Chỉ khi còn chờ chạm; chạm là gỡ (clip mở có dấu sáp riêng).
  const seal = box ? (() => {
    const d = Math.min(box.width, box.height) * 0.25;
    const cx = box.left + box.width * (wide ? 0.5015 : 0.4995);
    const cy = box.top + box.height * (wide ? 0.498 : 0.495);
    return {
      left: cx - d / 2, top: cy - d / 2, width: d, height: d,
      backgroundImage: `url(${idleSrc})`,
      backgroundSize: `${box.width}px ${box.height}px`,
      backgroundPosition: `${box.left - (cx - d / 2)}px ${box.top - (cy - d / 2)}px`,
    };
  })() : null;
  // Lớp dấu sáp "ấm dần" (seal_cutout.py cắt ô vuông cạnh 2 × 0,14 × cạnh ngắn, cùng tâm với .ig-seal)
  const warm = box ? (() => {
    const h = Math.min(box.width, box.height) * 0.14;
    const cx = box.left + box.width * (wide ? 0.5015 : 0.4995);
    const cy = box.top + box.height * (wide ? 0.498 : 0.495);
    return { left: cx - h, top: cy - h, width: 2 * h, height: 2 * h };
  })() : null;
  // "Trân trọng kính mời": trên phong bì nếu còn chỗ (dọc, máy tính); điện thoại ngang thì dưới nút như cũ
  // Khổ ngang mà dưới phong bì hết chỗ: nút "Chạm để mở thiệp" chiếm khoảng trống phía trên (ctaPlace) → bỏ dòng mời
  const ctaUp = wide && !!rect && window.innerHeight - rect.y - rect.h < CTA_H + 16 && rect.y >= PILL_H + 20;
  const inviteAbove = !!rect && rect.y >= 78 && !ctaUp;
  // Trang bố mẹ, khổ dọc (09/12, chủ thiệp trên Z Flip 3: "chữ lệch rồi"): thẻ hero ở đây thấp hơn trang chính ~46px
  // (không có dải ảnh) → màn thấp không đủ chỗ dưới phong bì, nút rơi về vị trí CSS và đè lên mép phong bì. Khi đó: nút
  // (chỉ một viên, dòng mời đã ở trên) vẫn đủ chỗ → giữa khoảng trống dưới; không đủ → nằm hẳn trên vạt dưới, giữa
  // mép dưới dấu sáp và mép phong bì. Trang chính giữ nguyên.
  const flapPortrait = adult && !wide && !!rect && !!seal && window.innerHeight - rect.y - rect.h < CTA_H + 16
    && !(inviteAbove && window.innerHeight - rect.y - rect.h >= PILL_H + 30);
  const snug = adult && !wide && seal ? (below) => {
    const bottom = rect.y + rect.h;
    if (inviteAbove && below >= PILL_H + 30) return { top: Math.round(bottom + (below - PILL_H) / 2), bottom: 'auto' };
    const sealBottom = seal.top + seal.height;
    return { top: Math.round((sealBottom + bottom) / 2 - PILL_H / 2), bottom: 'auto' };
  } : null;
  return (
    <div
      ref={gateRef}
      className={`intro-gate step-${step} ${shown ? 'shown' : ''} ${ready ? 'ready' : ''} ${fontOk ? 'font-ok' : ''}`}
      role="button"
      tabIndex={0}
      aria-label="Chạm để mở thiệp"
      onClick={open}
      onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(); } }}
    >
      <img className="ig-idle" style={place} src={idleSrc} alt="" decoding="async" onLoad={onImg} onError={onImg} />
      <video
        className="ig-clip"
        style={place}
        ref={clipRef}
        src={clipSrc}
        muted
        playsInline
        preload="auto"
        disablePictureInPicture
        onEnded={toVideo}
        onError={() => {
          if (blobUrl && !netSrc) { setClipReady(false); setNetSrc(true); return; } // blob hỏng → thử URL mạng
          if (step !== 'idle') toVideo();
        }}
      />
      {step === 'hold' && <canvas ref={stillRef} className="ig-clip" style={place} aria-hidden="true" />}
      {seal && <div className="ig-seal" style={seal} aria-hidden="true" />}
      {warm && (
        <div className="ig-warm" style={warm} aria-hidden="true">
          <img src={files.seal} alt="" decoding="async" />
          <svg viewBox="0 0 100 100">
            <circle className="halo" cx="50" cy="50" r="46" />
            <circle className="arc" cx="50" cy="50" r="46" pathLength="1" />
          </svg>
        </div>
      )}
      {inviteAbove && (
        <div className="ig-invite" style={{ top: Math.round(rect.y - 34) }} aria-hidden="true">
          <i /><b>Trân trọng kính mời</b><i />
        </div>
      )}
      <div className={`ig-cta ${(wide && rect && window.innerHeight - rect.y - rect.h < CTA_H + 16) || flapPortrait ? 'on-flap' : ''}`} style={ctaPlace(rect, wide, snug)}>
        <em className="ig-wait">Đang chuẩn bị thiệp</em>
        <span>Chạm để mở thiệp</span>
        {!inviteAbove && <small>Trân trọng kính mời</small>}
      </div>
    </div>
  );
}
