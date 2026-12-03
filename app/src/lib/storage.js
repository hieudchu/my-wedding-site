import { supabase, supabaseConfigured } from './supabase';
import { findEntry, listFolder, emptyManifest, storageVersion, variantPaths, fitFor } from './mediaManifest';

const BUCKET = 'media';

// Hết thời gian này mà App vẫn chưa nạp bản kê thì cứ mở cổng, đi đường cũ.
const GATE_FALLBACK_MS = 3000;

let manifest = emptyManifest();

// Cổng chờ bản kê. Mọi lượt đọc kho phải đợi ở đây tới khi App nạp xong bản kê.
// Không có cổng, Nav/Hero/mọi MediaImage đều hỏi kho ngay ở lượt commit đầu tiên —
// tức là trước khi site_config kịp về — nên đi hết đường liệt kê cũ; bản kê về sau
// cũng chẳng ai đọc lại: đúng 14 lượt gọi mà task này sinh ra để bỏ.
let openGate;
const manifestReady = new Promise((resolve) => { openGate = resolve; });

// Van an toàn: lỡ setManifest không bao giờ được gọi thì ảnh vẫn phải tải được
// theo đường cũ, chứ không treo vĩnh viễn ở cổng.
const gateTimer = setTimeout(() => openGate(), GATE_FALLBACK_MS);

// Trình duyệt có đọc được AVIF không: giải mã thử một ảnh 2×2 nhúng sẵn. Chạy ngay lúc nạp
// module, song song với lượt hỏi site_config, nên xong từ lâu trước khi bản kê về. Không trả
// lời trong 800 ms (máy rất cũ) thì coi như không: dùng WebP như trước.
const AVIF_PROBE = 'data:image/avif;base64,AAAAHGZ0eXBhdmlmAAAAAG1pZjFhdmlmbWlhZgAAANZtZXRhAAAAAAAAACFoZGxyAAAAAAAAAABwaWN0AAAAAAAAAAAAAAAAAAAAAA5waXRtAAAAAAABAAAAImlsb2MAAAAAREAAAQABAAAAAAD6AAEAAAAAAAAAHQAAACNpaW5mAAAAAAABAAAAFWluZmUCAAAAAAEAAGF2MDEAAAAAVmlwcnAAAAA4aXBjbwAAAAxhdjFDgSACAAAAABRpc3BlAAAAAAAAAAIAAAACAAAAEHBpeGkAAAAAAwgICAAAABZpcG1hAAAAAAAAAAEAAQOBAgMAAAAlbWRhdBIACgc4AD5QENBpMhAYAAAAQEADUu3nI8otdnhQ';
let avifOk = false;
const avifReady = typeof Image === 'undefined' ? Promise.resolve() : new Promise((resolve) => {
  const img = new Image();
  const done = (ok) => { avifOk = ok; resolve(); };
  const t = setTimeout(() => done(false), 800);
  img.onload = () => { clearTimeout(t); done(img.width === 2); };
  img.onerror = () => { clearTimeout(t); done(false); };
  img.src = AVIF_PROBE;
});
const sourcesReady = () => Promise.all([manifestReady, avifReady]);

/** App nạp bản kê vào đây khi nội dung chữ về. Gọi bao nhiêu lần cũng vô hại. */
export function setManifest(next) {
  manifest = next || emptyManifest();
  clearTimeout(gateTimer);
  openGate();
}

// Danh sách file mỗi thư mục, kèm mốc sửa đổi. Map: folder -> Map(tên -> version)
const folderCache = new Map();

const resolvedCache = new Map();   // folder -> Map(tên → version), chỉ có khi đã xong

/**
 * Liệt kê và ghi nhớ các file trong một thư mục của bucket.
 */
async function getCachedFolder(folder) {
  if (folderCache.has(folder)) return folderCache.get(folder);
  if (!supabaseConfigured) {
    const empty = Promise.resolve(new Map());
    folderCache.set(folder, empty);
    return empty;
  }

  // Nhớ LỜI HỨA, không phải kết quả: bốn component cùng hỏi một thư mục thì cùng
  // chờ chung một lượt gọi, thay vì mỗi đứa bắn một lượt y hệt nhau.
  const pending = (async () => {
    const { data, error } = await supabase.storage
      .from(BUCKET)
      .list(folder, { sortBy: { column: 'name', order: 'asc' } });

    if (error) throw error;

    const files = new Map();
    for (const f of data || []) {
      if (f.id?.endsWith('/') || f.name === '.emptyFolderPlaceholder') continue;
      // URL cần chuỗi; bản kê cần số. Cùng một mốc, chỉ khác lúc viết ra.
      files.set(f.name, String(storageVersion(f)));
    }
    resolvedCache.set(folder, files);
    return files;
  })();

  // Hỏng thì quên đi, để lần sau còn thử lại thay vì nhớ mãi cái rỗng
  const guarded = pending.catch((err) => {
    // Kêu lên cho biết vì sao ảnh không hiện, đừng nuốt lỗi trong im lặng
    console.error(`Không liệt kê được thư mục "${folder}" trong bucket ${BUCKET}:`, err);
    folderCache.delete(folder);
    return new Map();
  });

  folderCache.set(folder, guarded);
  return guarded;
}

/**
 * Dựng URL công khai cho một file.
 *
 * Gắn `?v=` theo **mốc sửa đổi của chính file đó**, không phải theo thời điểm tải
 * trang. Nhờ vậy URL đứng yên giữa các lần truy cập nên CDN cache được — khách quay
 * lại gần như không tốn dữ liệu — nhưng vẫn đổi ngay khi chủ nhà upload ảnh mới.
 */
function buildPublicUrl(path, version) {
  if (!path || !supabaseConfigured) return null;
  // NHẠC qua CDN của Vercel, ẢNH thẳng từ Supabase (12/2026).
  //
  // Gói Free của Supabase chỉ cho 5 GB/tháng dữ liệu kho gửi tới khách (kể cả qua CDN của
  // Supabase) và đã vượt — phần lớn là nhạc nền (3–5 MB mỗi bài, gần như lượt nào cũng phát).
  // Nhạc đi /media/* → vercel.json → api/media.mjs, CDN Vercel giữ bản sao (100 GB/tháng).
  //
  // Ảnh từng đi đường đó (01–03/12) và chậm hơn ở lần mở ĐẦU TIÊN — mà khách gần như chỉ mở
  // một lần: trang ít người vào nên CDN Vercel hay dọn bản sao (đo: mọi ảnh MISS với người mới),
  // trong khi Cloudflare của Supabase có máy chủ tại Hà Nội và giữ bản sao tốt hơn. Ảnh chỉ
  // ~1–2,3 MB/lượt → 5 GB đủ ~2.300–3.700 lượt/tháng. Nhạc phát ngay từ byte đầu (đo: byte đầu
  // qua Vercel lúc MISS 0,16–0,48 s, ngang Supabase) nên chậm thêm chút không ai thấy.
  if (path.startsWith('music/')) {
    const url = `/media/${path.split('/').map(encodeURIComponent).join('/')}`;
    return version ? `${url}?v=${version}` : url;
  }
  try {
    const { data } = supabase.storage.from(BUCKET).getPublicUrl(path);
    if (!data?.publicUrl) return null;
    return version ? `${data.publicUrl}?v=${version}` : data.publicUrl;
  } catch {
    return null;
  }
}

/**
 * Mọi cỡ của một ảnh trong bản kê, sẵn để gắn vào <img>.
 *
 *   url    — cỡ giữa (≤ 960px): `src` mặc định cho trình duyệt bỏ qua srcset
 *   srcSet — mọi bản nén, để trình duyệt tự chọn theo màn hình
 *   small  — cỡ nhỏ nhất: ảnh nền bị làm mờ, logo bé
 *   full   — cỡ lớn nhất: lightbox
 *   original — ảnh gốc: nấc lùi khi bản nén không tải được
 *
 * URL bản nén gắn `?v=` của CHÍNH bản nén. Tên file bản nén không đổi khi chủ nhà
 * thay ảnh, mà cache để một năm — thiếu `?v=` là khách thấy ảnh cũ suốt một năm.
 *
 * Bản nén là AVIF khi ảnh có (`opt.avif`) và trình duyệt đọc được; còn lại WebP/JPEG.
 * `srcSet` khai bề rộng THẬT của từng file. Phần "khung phóng z× cần z lần điểm ảnh"
 * nằm ở `sizes`, do `useFrameSizes` đo từ khung thật (đúng bố cục đang hiện) — trước
 * 11/2026 nó nằm ở đây (chia `w` cho z lớn nhất của hai bố cục) nên máy tính tải thừa
 * khi khung điện thoại phóng to hơn. `aspect` (rộng/cao) cho phép tính phần ảnh bị
 * `object-fit: cover` cắt.
 *
 * Chưa có bản nén thì cả bốn đều là ảnh gốc: chậm hơn nhưng vẫn đúng ảnh.
 */
function sourcesFor(folder, entry) {
  const original = buildPublicUrl(`${folder}/${entry.file}`, entry.v);
  const variants = variantPaths(folder, entry, { avif: avifOk })
    .map(({ w, path }) => ({ w, url: buildPublicUrl(path, entry.opt.v) }))
    .filter((x) => x.url);
  const fit = fitFor(entry);
  const aspect = entry.w > 0 && entry.h > 0 ? entry.w / entry.h : null;
  if (!variants.length) return { url: original, srcSet: undefined, small: original, full: original, original, fit, aspect, v: entry.v };
  const mid = [...variants].reverse().find((x) => x.w <= 960) || variants[0];
  return {
    url: mid.url,
    srcSet: variants.map((x) => `${x.url} ${x.w}w`).join(', '),
    small: variants[0].url,
    full: variants[variants.length - 1].url,
    original,
    fit,
    aspect,
    v: entry.v,
  };
}

function splitPath(path) {
  const i = path.lastIndexOf('/');
  return {
    folder: i > 0 ? path.substring(0, i) : '',
    name: i > 0 ? path.substring(i + 1) : path,
  };
}

/**
 * URL công khai của file, chỉ trả về nếu file thật sự tồn tại trong bucket.
 */
export async function getMediaSourcesAsync(path) {
  if (!path || !supabaseConfigured) return null;
  await sourcesReady();
  const known = findEntry(manifest, path);
  if (known) return sourcesFor(splitPath(path).folder, known);
  const url = await getMediaUrlAsync(path);
  return url ? { url, srcSet: undefined, small: url, full: url, original: url } : null;
}

export async function getMediaUrlAsync(path) {
  if (!path || !supabaseConfigured) return null;
  await manifestReady;
  const known = findEntry(manifest, path);
  if (known) return buildPublicUrl(path, known.v);
  const { folder, name } = splitPath(path);
  const files = await getCachedFolder(folder);
  if (!files.has(name)) return null;
  return buildPublicUrl(path, files.get(name));
}

/**
 * Bản đồng bộ — chỉ trả về URL nếu thư mục đã được liệt kê trước đó.
 */
export function getMediaUrl(path) {
  if (!path || !supabaseConfigured) return null;
  const { folder, name } = splitPath(path);
  if (!resolvedCache.has(folder)) return null;
  const files = resolvedCache.get(folder);
  if (!files.has(name)) return null;
  return buildPublicUrl(path, files.get(name));
}

/**
 * Liệt kê file trong một thư mục, sắp theo tên.
 * Trả về mảng { name, url }, kèm { srcSet, small, full, w, h, caption } khi bản kê có sẵn.
 */
export async function listMedia(folder) {
  await sourcesReady();
  const fromManifest = listFolder(manifest, folder);
  if (fromManifest.length) {
    return fromManifest.map((e) => ({
      name: e.file,
      ...sourcesFor(folder, e),
      w: e.w,
      h: e.h,
      caption: e.caption,
    }));
  }
  const files = await getCachedFolder(folder);
  return [...files.entries()].map(([name, version]) => ({
    name,
    url: buildPublicUrl(`${folder}/${name}`, version),
  }));
}
