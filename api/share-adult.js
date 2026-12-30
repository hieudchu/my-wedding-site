/**
 * Trang thiệp bố mẹ (/adult, /thiep-moi) cho bot Zalo / Messenger / WhatsApp: các bot này không
 * chạy JS, chỉ đọc thẻ og:* trong HTML. Ảnh xem trước đổi được trong admin (site_config
 * `share_adult_image` = đường dẫn trong kho `media`, vd. "share/adult-m3x9k2.jpg"; trống = ảnh mặc
 * định public/og-adult-4.jpg), nên HTML phải ghép lúc phục vụ, không viết cứng lúc build.
 *
 * Lấy adult.html đã build (vite.config.js), thay og:image / twitter:image / og:url rồi trả về.
 * og:url đổi theo từng ảnh (/thiep-moi/<mã ảnh>): Zalo gộp bản xem trước theo og:url, giữ nguyên
 * thì nó cứ hiện ảnh cũ. Lỗi gì cũng trả nguyên adult.html (ảnh mặc định), không bao giờ trang trắng.
 * CDN giữ 60 giây.
 *
 * /kinh-moi (vercel.json thêm ?card=2) là tấm thiệp bố mẹ thứ hai: cùng HTML nhưng ảnh mặc định, mô tả và
 * og:url riêng. adult.html ghi sẵn giờ + nơi của buổi kia, nên với tấm này LUÔN thay hết các thẻ đó, kể cả khi
 * không hỏi được Supabase (khi ấy mô tả chỉ có câu mời, không giờ, không nơi).
 */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const SITE = 'https://hieu-minh-wedding.com';
const SAFE_PATH = /^share\/[A-Za-z0-9._-]+\.jpe?g$/;

const INVITE = 'Quý khách tới dự lễ thành hôn của hai con chúng tôi'; // = INVITE_LINE của adult/cards.js, một dòng
// Câu mời chủ thiệp sửa trong admin (adult_invite_line / adult2_invite_line) → mô tả khi gửi link đổi theo
const inviteOf = (v) => String(v || '').replace(/\s+/g, ' ').trim() || INVITE;
const esc = (s) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

let cachedHtml = null;
async function baseHtml(host) {
  if (cachedHtml) return cachedHtml;
  for (const p of [
    path.join(process.cwd(), 'app/dist/adult.html'),
    path.join(__dirname, '../app/dist/adult.html'),
  ]) {
    try { cachedHtml = fs.readFileSync(p, 'utf8'); return cachedHtml; } catch { /* thử chỗ khác */ }
  }
  // Không có trong gói hàm → lấy bản tĩnh (đường /adult.html không qua rewrite)
  const r = await fetch(`https://${host || 'hieu-minh-wedding.com'}/adult.html`);
  if (!r.ok) throw new Error(`adult.html ${r.status}`);
  cachedHtml = await r.text();
  return cachedHtml;
}

/** Lựa chọn của chủ thiệp cho /thiep-moi: ảnh xem trước + câu mời đã sửa (null = giữ như lúc build) */
async function mainChoice(html) {
  // URL + khoá publishable đã nằm sẵn trong HTML (đoạn hỏi site_config sớm của index.html)
  const m = html.match(/var url = '(https:[^']+)', key = '([^']+)'/);
  if (!m) return {};
  const [, url, key] = m;
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), 1500);
  try {
    const r = await fetch(`${url}/rest/v1/site_config?select=key,value&key=in.(share_adult_image,adult_invite_line)&apikey=${encodeURIComponent(key)}`, { signal: ctl.signal });
    if (!r.ok) return {};
    const c = Object.fromEntries((await r.json()).map((x) => [x.key, String(x.value || '').trim()]));
    const v = c.share_adult_image || '';
    const invite = inviteOf(c.adult_invite_line);
    return {
      img: SAFE_PATH.test(v) ? { src: `${url}/storage/v1/object/public/media/${v}`, tag: path.basename(v).replace(/\.[^.]+$/, '') } : null,
      invite: invite === INVITE ? null : invite,
    };
  } catch {
    return {};
  } finally {
    clearTimeout(t);
  }
}

// ── Tấm thiệp thứ hai (/kinh-moi) ─────────────────────────────────────────
const CARD2_IMG = `${SITE}/og-adult2-1.jpg`; // không in giờ / nơi: chủ thiệp sửa trong admin lúc nào cũng được
const WEEKDAYS = ['chủ nhật', 'thứ hai', 'thứ ba', 'thứ tư', 'thứ năm', 'thứ sáu', 'thứ bảy'];

async function card2Rows(html) {
  const m = html.match(/var url = '(https:[^']+)', key = '([^']+)'/);
  if (!m) return {};
  const [, url, key] = m;
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), 1500);
  try {
    const keys = 'adult2_invite_line,adult2_date,adult2_party_time,adult2_venue_title,share_adult2_image';
    const r = await fetch(`${url}/rest/v1/site_config?select=key,value&key=in.(${keys})&apikey=${encodeURIComponent(key)}`, { signal: ctl.signal });
    if (!r.ok) return {};
    return { base: url, ...Object.fromEntries((await r.json()).map((x) => [x.key, String(x.value || '').trim()])) };
  } catch {
    return {};
  } finally {
    clearTimeout(t);
  }
}

function card2Html(html, c) {
  const time = c.adult2_party_time;
  const venue = c.adult2_venue_title;
  const d = /^\d{4}-\d{2}-\d{2}$/.test(c.adult2_date || '') ? new Date(`${c.adult2_date}T00:00:00Z`) : null;
  const day = d && !Number.isNaN(d.getTime())
    ? `${WEEKDAYS[d.getUTCDay()]} ${c.adult2_date.split('-').reverse().join('.')}` : '';
  // Chỉ ghi khi đủ cả ba, kẻo tin nhắn có giờ mà không có ngày
  const invite = `Trân trọng kính mời ${inviteOf(c.adult2_invite_line)}`;
  const desc = time && day && venue ? `${invite} · ${time} ${day} · ${venue}` : invite;
  const own = SAFE_PATH.test(c.share_adult2_image || '') ? c.share_adult2_image : '';
  const img = own ? `${c.base}/storage/v1/object/public/media/${own}` : CARD2_IMG;
  // Zalo gộp bản xem trước theo og:url → đổi giờ, nơi hay ảnh là có địa chỉ mới để nó đọc lại
  const tag = crypto.createHash('sha1').update(`${desc}|${img}`).digest('hex').slice(0, 8);
  const set = (h, sel, v) => h.replace(new RegExp(`(<meta ${sel} content=")[^"]*(")`), (_, a, b) => a + esc(v) + b);
  let out = html;
  out = set(out, 'name="description"', desc);
  out = set(out, 'property="og:description"', desc);
  out = set(out, 'property="og:url"', `${SITE}/kinh-moi/${tag}`);
  out = set(out, 'property="og:image"', img);
  out = set(out, 'property="og:image:alt"', 'Thiệp mời lễ thành hôn Chu Đăng Hiếu & Nguyễn Thu Thiện Minh');
  out = set(out, 'name="twitter:image"', img);
  return out;
}

const isCard2 = (req) => /[?&]card=2(&|$)/.test(req.url || '') || String(req.query?.card || '') === '2';

module.exports = async (req, res) => {
  let html;
  try {
    html = await baseHtml(req.headers.host);
  } catch (err) {
    console.error('[share-adult]', err);
    res.statusCode = 302;
    res.setHeader('Location', '/adult.html');
    return res.end();
  }
  let out = html;
  try {
    if (isCard2(req)) {
      out = card2Html(html, await card2Rows(html));
    } else {
      const { img, invite } = await mainChoice(html);
      if (img) {
        out = out
          .replace(/(<meta property="og:image" content=")[^"]*(")/, `$1${img.src}$2`)
          .replace(/(<meta name="twitter:image" content=")[^"]*(")/, `$1${img.src}$2`)
          .replace(/(<meta property="og:url" content=")[^"]*(")/, `$1${SITE}/thiep-moi/${img.tag}$2`);
      }
      if (invite) {
        // Câu mới thì og:url cũng mới, để Zalo đọc lại
        const tag = crypto.createHash('sha1').update(invite).digest('hex').slice(0, 6);
        out = out
          .replace(/(<meta (?:name|property)="(?:og:)?description" content=")([^"]*)(")/g, (_, a, d, b) => a + d.replace(INVITE, () => esc(invite)) + b)
          .replace(/(<meta property="og:url" content="[^"]*)(")/, `$1-${tag}$2`);
      }
    }
  } catch (err) {
    console.error('[share-adult]', err);
    out = html;
  }
  res.statusCode = 200;
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=60, stale-while-revalidate=300');
  res.end(out);
};
