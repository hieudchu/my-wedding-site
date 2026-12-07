import { useToast } from '../components/Toast';
import './QRCodePage.css';

/*
 * Mã QR thiệp bố mẹ (07/12, chủ thiệp: "tạo 1 mục mới trên trang admin, để chứa qr này và cho phép tải xuống").
 * Ảnh làm sẵn (segno, mức sửa lỗi H, dấu HM giữa), nằm ở public/assets/qr — đã quét thử bằng Vision (iPhone) + ZXing (Android).
 * Muốn đổi link thì làm lại ảnh, không tạo mã trong trình duyệt.
 */
const LINK = 'https://hieu-minh-wedding.com/thiep-moi';
const PNG = '/assets/qr/qr-thiep-bo-me.png';
const SVG = '/assets/qr/qr-thiep-bo-me-tron.svg';

export default function QRCodePage() {
  const { toast, ToastEl } = useToast();

  const copyLink = async () => {
    try { await navigator.clipboard.writeText(LINK); toast('Đã chép link'); } catch { toast(LINK); }
  };

  return (
    <div>
      <h1>Mã QR · QR code</h1>
      <p className="page-desc">Mã QR mở thiệp bố mẹ — in lên thiệp giấy hoặc gửi kèm tin nhắn</p>

      <div className="admin-card qr-card">
        <div className="qr-row">
          <a className="qr-img" href={PNG} target="_blank" rel="noreferrer" aria-label="Mở ảnh mã QR cỡ lớn">
            <img src={PNG} alt="Mã QR thiệp bố mẹ" width="2250" height="2250" />
          </a>

          <div className="qr-side">
            <h3>Thiệp bố mẹ</h3>
            <p className="qr-link">
              Quét mã sẽ mở:
              <button type="button" className="qr-copy" onClick={copyLink} title="Chép link">{LINK.replace('https://', '')}</button>
            </p>
            <div className="qr-actions">
              <a className="admin-btn admin-btn-primary" href={PNG} download="qr-thiep-bo-me.png">Tải ảnh QR (PNG)</a>
              <a className="admin-btn admin-btn-secondary" href={SVG} download="qr-thiep-bo-me-tron.svg">Bản trơn để in lớn (SVG)</a>
            </div>
            <ul className="qr-notes">
              <li>Ảnh PNG 2250 × 2250, có dấu HM ở giữa — in rộng từ 2 cm trở lên là quét dễ.</li>
              <li>Khi in, giữ phần viền ngà quanh mã, đừng cắt sát.</li>
              <li>Bản SVG không có dấu HM, phóng to bao nhiêu cũng không vỡ.</li>
            </ul>
          </div>
        </div>
      </div>
      {ToastEl}
    </div>
  );
}
