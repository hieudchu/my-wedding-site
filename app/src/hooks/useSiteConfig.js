import { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { WEDDING_CONFIG } from '../lib/config';
import { parseManifest, emptyManifest } from '../lib/mediaManifest';

const DB_KEY_TO_CONFIG = {
  groom_name: 'groomName',
  groom_short: 'groomShort',
  bride_name: 'brideName',
  bride_short: 'brideShort',
  wedding_date: 'weddingDate',
  wedding_time: 'weddingTime',
  venue_name: 'venueName',
  venue_address: 'venueAddress',
  phone: 'phone',
  map_url: 'mapUrl',
};

// Bản cấu hình lần trước (12/2026, chủ thiệp: "trên điện thoại phần thiệp của tôi mất rồi"): một lần hỏi Supabase
// bị treo / lỗi là cả trang rơi về chữ mặc định và mất ảnh, vì không có hạn chờ cũng không hỏi lại. Giờ: dùng ngay
// bản đã lưu của lần trước (nếu có), hỏi mới có hạn chờ và hỏi lại tối đa 3 lần; thành công thì lưu lại.
const CACHE_KEY = 'hm-site-config';
const readCache = () => {
  try { const v = JSON.parse(localStorage.getItem(CACHE_KEY) || 'null'); return Array.isArray(v) && v.length ? v : null; } catch { return null; }
};
const writeCache = (rows) => { try { localStorage.setItem(CACHE_KEY, JSON.stringify(rows)); } catch { /* đầy / bị chặn */ } };
const withTimeout = (p, ms) => Promise.race([p, new Promise((r) => setTimeout(() => r(null), ms))]);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

function fromRows(rows) {
  const config = { ...WEDDING_CONFIG };
  const texts = {};
  let manifest = emptyManifest();
  for (const row of rows) {
    if (DB_KEY_TO_CONFIG[row.key]) config[DB_KEY_TO_CONFIG[row.key]] = row.value;
    texts[row.key] = row.value;
    if (row.key === 'media_manifest') manifest = parseManifest(row.value);
  }
  return { config, texts, manifest };
}

export function useSiteConfig() {
  const [initial] = useState(() => { const c = readCache(); return c ? fromRows(c) : null; });
  const [config, setConfig] = useState(initial ? initial.config : WEDDING_CONFIG);
  const [siteText, setSiteText] = useState(initial ? initial.texts : {});
  const [manifest, setManifest] = useState(initial ? initial.manifest : emptyManifest());
  const [loading, setLoading] = useState(!initial);

  useEffect(() => {
    let cancelled = false;

    async function fetchRows() {
      // index.html đã hỏi sẵn từ lúc tải trang. Chỉ dùng một lần: lần mount sau
      // (StrictMode, điều hướng) phải hỏi mới, không đọc lại bản cũ.
      const early = window.__siteConfig;
      window.__siteConfig = null;
      const data = early ? await withTimeout(early, 5000) : null;
      if (Array.isArray(data) && data.length) return data;
      for (let i = 0; i < 3 && !cancelled; i += 1) {
        if (i) await wait(1500 * i);
        try {
          const res = await withTimeout(supabase.from('site_config').select('key, value'), 6000);
          if (res && !res.error && Array.isArray(res.data) && res.data.length) return res.data;
        } catch { /* hỏi lại */ }
      }
      return null;
    }

    fetchRows().then((rows) => {
      if (cancelled) return;
      if (rows) {
        const r = fromRows(rows);
        setConfig(r.config);
        setSiteText(r.texts);
        setManifest(r.manifest);
        writeCache(rows);
      }
      setLoading(false);
    });
    return () => { cancelled = true; };
  }, []);

  return { config, siteText, manifest, loading };
}
