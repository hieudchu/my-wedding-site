/**
 * Ảnh và nhạc cho khách: /media/<đường dẫn trong kho>?v=… (vercel.json chuyển tới đây).
 *
 * Vì sao có hàm này (12/2026): gói Free của Supabase chỉ cho 5 GB/tháng dữ liệu kho gửi tới
 * khách — kể cả khi CDN của Supabase giữ bản sao — và ảnh + nhạc nền đã vượt. Để CDN của
 * Vercel giữ bản sao thay, khách tải từ Vercel (100 GB/tháng), Supabase chỉ gửi mỗi file vài lần.
 *
 * Không chuyển thẳng bằng rewrite tới Supabase được: mọi phản hồi của kho Supabase đều kèm
 * `set-cookie: __cf_bm` (cookie chống bot của Cloudflare), mà Vercel không bao giờ giữ bản
 * sao một phản hồi có set-cookie — đo trên bản deploy thử: lần nào cũng MISS. Hàm này lấy
 * file rồi trả lại KHÔNG kèm cookie, với CDN-Cache-Control 1 năm (đường dẫn mang `?v=` và đổi
 * mỗi khi thay file, nên giữ lâu vẫn đúng). Lần sau CDN trả thẳng, hàm không chạy nữa.
 *
 * Luôn trả nguyên file (200), không tự cắt theo Range: phản hồi 206 thì CDN không giữ được.
 * Trình duyệt tải nhạc từng đoạn vẫn được, vì CDN tự cắt đoạn từ bản sao nguyên file.
 */
const BASE = 'https://shuwtfozvevgoyrybsvh.supabase.co/storage/v1/object/public/media/';
const YEAR = 31536000;

function notFound(status = 404) {
  return new Response('Not found', { status, headers: { 'Cache-Control': 'no-store' } });
}

async function serve(request, method) {
  const url = new URL(request.url);
  const path = url.searchParams.get('path') || '';
  // Chỉ đường dẫn trong kho media, không leo ra ngoài
  if (!path || path.includes('..') || path.includes('\\') || path.startsWith('/')) return notFound();
  const v = url.searchParams.get('v');
  const target = BASE + path.split('/').map(encodeURIComponent).join('/') + (v ? `?v=${encodeURIComponent(v)}` : '');

  let upstream;
  try {
    upstream = await fetch(target, { method });
  } catch {
    return notFound(502);
  }
  // Kho trả 400 cho file không có
  if (!upstream.ok) return notFound(upstream.status === 400 ? 404 : upstream.status);

  const headers = new Headers({
    'Content-Type': upstream.headers.get('content-type') || 'application/octet-stream',
    // Có `?v=` (đổi mỗi khi thay file) thì trình duyệt cũng giữ 1 năm: khách quay lại không tải
    // lại ảnh/nhạc. Không có thì theo kho đặt. CDN của Vercel: 1 năm.
    'Cache-Control': v ? `public, max-age=${YEAR}, immutable` : (upstream.headers.get('cache-control') || 'public, max-age=3600'),
    'CDN-Cache-Control': `public, max-age=${YEAR}`,
    'Accept-Ranges': 'bytes',
    'Access-Control-Allow-Origin': '*',
  });
  for (const h of ['content-length', 'etag', 'last-modified']) {
    const val = upstream.headers.get(h);
    if (val) headers.set(h, val);
  }
  return new Response(method === 'HEAD' ? null : upstream.body, { status: 200, headers });
}

export function GET(request) {
  return serve(request, 'GET');
}

export function HEAD(request) {
  return serve(request, 'HEAD');
}
