import { formatDateParts } from '../lib/config';
import ScriptName from './ScriptName';

// names={false} + venue: trang /adult (03/12, chủ thiệp: "footer giống trang main nhưng không ghi tên cô dâu chú rể")
export default function Footer({ config, siteText = {}, names = true, venue, id }) {
  const parts = formatDateParts(config.weddingDate);

  return (
    // data-dv="30": desktop "đóng dấu" + viết tên khi chân trang đã lên quá 30 % màn (DeskMotion gắn data-in)
    <footer className="footer" id={id} data-sp="" data-dv="30" data-nonames={names ? undefined : ''}>
      {/* Con dấu có sẵn trong bộ cài (16 KB), không còn ô tải lên ở admin (11/2026).
          Tải ngay: lazy làm logo trống một lúc khi khách kéo nhanh xuống cuối trang. */}
      <img src="/assets/medallion-gold.png" alt="" loading="eager" decoding="async" />
      {/* Desktop: dấu sáp vàng thật của phong thư đầu trang thay huy hiệu phẳng (desktop.css "8b"). Điện thoại ẩn. */}
      <div className="d-seal" aria-hidden="true">
        <img src="/assets/footer/seal.webp?v=20261201" alt="" loading="eager" decoding="async" />
      </div>
      {/* Tên viết TAN Whistling như thẻ thiệp đầu trang (ScriptName lo dấu "ế") */}
      {names && (
        <div className="names">
          <ScriptName short={config.groomShort} /> <em>&amp;</em> <ScriptName short={config.brideShort} />
        </div>
      )}
      <div className="meta">
        {parts.dd}.{parts.mm}.{parts.yyyy} — {venue || config.venueName}
      </div>
      <div className="small">
        {siteText.footer_text || 'With love · Made for our beloved guests'}
      </div>
    </footer>
  );
}
