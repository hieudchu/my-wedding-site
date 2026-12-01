import { useEffect, useState } from 'react';
import { plan } from './plan';

/**
 * Tải trước clip phong bì (01/12, chủ thiệp: "lúc chạy video bị khựng do load chậm", điện thoại 5G).
 * Đo trên mạng giả lập 15 Mbit/s: clip mới bắt đầu tải sau ~0,5–0,9 s (chờ React), chia băng thông với video cưới
 * full.mp4 (11,7 MB), nhạc, ảnh chân dung / carousel; nút chạm bật lúc 1,5 s dù clip chưa có khung nào → khựng 5 lần.
 * Giờ: gọi từ main.jsx trước khi dựng trang → tải TRỌN clip vào bộ nhớ (blob, ưu tiên cao). Phong bì chỉ cho chạm khi
 * clip đã nằm hết trong máy; tài nguyên nặng khác (video cưới, ảnh mục dưới) chờ clip xong mới tải (`useIntroIdle`).
 */

export const A = '/assets/intro/envelope/';
// Đổi khi thay tệp trong envelope/. 01/12 e: open-video.mp4 (dọc, lần đầu) — hết mảng sáng mép răng cưa cạnh mũi vạt
// trên (bake_video2.py lấp bóng liền), idle-video.jpg lấy lại từ khung đầu của clip (bản cũ còn vệt xám trên dấu sáp).
// b: open-card-w.{webm,mp4} — thẻ trong suốt, thẻ đỏ thật của trang lộ ra (alpha_w.py HOLE). a: open-card.mp4 (tải lại
// khổ dọc) mang khung đôi của thẻ hero thay viền mảnh (bake_card_frame.py). 25/11: open-video*.{mp4,webm} — vạt dưới
// hết bạc trắng (flap_fix.py); b: dấu sáp dọc không còn thấu ảnh; c: vạt trên hết nháy xám; d: bản ngang — vạt tối
// không còn trong suốt (alpha_w)
export const GV = '?v=20261201e';
// Clip nền trong suốt: Safari / iPhone / iPad đọc HEVC có alpha; trình duyệt khác WebM VP9 có alpha
export const APPLE = typeof navigator !== 'undefined' && (/iPad|iPhone|iPod/.test(navigator.userAgent)
  || (/Safari/.test(navigator.userAgent) && !/Chrome|Chromium|CriOS|Edg|OPR|Android/.test(navigator.userAgent)));

export function gateFiles(reveal, wide) {
  const name = reveal ? 'card' : 'video';
  return {
    idle: wide ? `${A}idle-${name}-w.webp${GV}` : `${A}idle-${name}.jpg${GV}`,
    clip: wide ? `${A}open-${name}-${APPLE ? 'wa.mp4' : 'w.webm'}${GV}` : `${A}open-${name}.mp4${GV}`,
  };
}

const CLIP_WAIT_MS = 8000; // mạng quá chậm: thôi chờ, phát thẳng từ mạng như trước

let clipP = null; // Promise<string|null>: blob: URL của clip, null = phát từ mạng
let idleDone = false;
const idleSubs = new Set();
function release() {
  if (idleDone) return;
  idleDone = true;
  idleSubs.forEach((f) => f());
  idleSubs.clear();
}

export function startIntroPreload() {
  if (clipP) return;
  const p = typeof window !== 'undefined' ? plan() : null;
  if (!p || !p.gate || typeof fetch !== 'function' || typeof URL.createObjectURL !== 'function') {
    clipP = Promise.resolve(null);
    release();
    return;
  }
  const { idle, clip } = gateFiles(p.pageReveal, p.kind !== 'portrait');
  try { const im = new Image(); im.fetchPriority = 'high'; im.src = idle; } catch { /* IntroGate tự tải */ }
  const ctl = typeof AbortController === 'function' ? new AbortController() : null;
  const load = fetch(clip, { priority: 'high', signal: ctl?.signal })
    .then((r) => (r.ok ? r.blob() : null))
    .then((b) => (b && b.size ? URL.createObjectURL(b) : null))
    .catch(() => null);
  const cap = new Promise((res) => setTimeout(() => { ctl?.abort(); res(null); }, CLIP_WAIT_MS));
  clipP = Promise.race([load, cap]);
  clipP.then(release, release);
}

/** blob: URL của clip phong bì, null = phát từ mạng; undefined khi còn đang tải. */
export function useIntroClip() {
  const [url, setUrl] = useState(undefined);
  useEffect(() => {
    startIntroPreload();
    let live = true;
    clipP.then((u) => { if (live) setUrl(u); });
    return () => { live = false; };
  }, []);
  return url;
}

/** true khi clip phong bì đã tải xong (hoặc không có phong bì): lúc đó mới tải video cưới, ảnh các mục dưới. */
export function useIntroIdle() {
  const [ok, setOk] = useState(idleDone);
  useEffect(() => {
    if (idleDone) { setOk(true); return undefined; }
    const f = () => setOk(true);
    idleSubs.add(f);
    return () => idleSubs.delete(f);
  }, []);
  return ok;
}

/** Lớp intro rời đi (hoặc bị tắt trong admin): thôi giữ các tài nguyên khác. */
export const releaseIntroAssets = release;
