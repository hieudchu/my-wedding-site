/**
 * Hai tấm thiệp bố mẹ dùng CHUNG một trang (AdultApp) — sửa giao diện là cả hai cùng đổi:
 *   main    /thiep-moi (và /adult) — bản đã gửi khách, đã in QR. Không đổi gì.
 *   second  /kinh-moi — 30/12, chủ thiệp: "duplicate của trang /thiep-moi … thay đổi về thời gian và địa điểm …
 *           không làm mất trang cũ". Ngày, giờ, nơi, bản đồ riêng (site_config `adult2_…`), danh sách khách riêng.
 *
 * Thiệp thứ hai KHÔNG BAO GIỜ lùi về ngày / giờ / nơi của buổi kia: ô nào trống thì ghi "đang cập nhật",
 * kẻo khách tới nhầm chỗ.
 */
export const ADULT_CARDS = {
  main: {
    id: 'main',
    path: '/thiep-moi',
    prefix: 'adult',
    audience: 'adult',
    rpc: 'adult_rsvp_save',
    storeKey: 'hm-adult-rsvp', // mã sửa xác nhận trên máy khách
    hintKey: 'hm-scroll-hint-adult',
  },
  second: {
    id: 'second',
    path: '/kinh-moi',
    prefix: 'adult2',
    audience: 'adult2',
    rpc: 'adult2_rsvp_save',
    storeKey: 'hm-adult2-rsvp',
    hintKey: 'hm-scroll-hint-adult2',
  },
};

/** Câu mời trên thẻ giấy khi chưa sửa trong admin (`adult_invite_line` / `adult2_invite_line`); xuống dòng = ngắt dòng */
export const INVITE_LINE = 'Quý khách tới dự lễ thành hôn\ncủa hai con chúng tôi';

const ISO = /^\d{4}-\d{2}-\d{2}$/;

/** Cấu hình + chữ mà trang dùng cho tấm thiệp này; `known` = đã đủ ngày, giờ, nơi (ghi được vào thẻ cảm ơn) */
export function cardConfig(card, config, siteText) {
  if (card.id === 'main') return { config, siteText, known: true };
  const t = (k) => String(siteText[`${card.prefix}_${k}`] || '').trim();
  const date = ISO.test(t('date')) ? t('date') : '';
  const map = t('map_url');
  return {
    config: {
      ...config,
      weddingDate: date,
      weddingTime: t('party_time') || '--:--',
      venueName: t('venue_title') || 'Đang cập nhật',
      venueAddress: t('venue_address'),
      mapUrl: /^https:\/\//.test(map) ? map : '',
    },
    siteText: { ...siteText, hero_venue: '' }, // chữ nơi tiệc trên thẻ đỏ của buổi kia
    known: Boolean(date && t('party_time') && t('venue_title')),
  };
}

export function adultText(card, siteText, config) {
  const t = (k) => String(siteText[`${card.prefix}_${k}`] || '').trim();
  const partyTime = t('party_time') || config.weddingTime;
  return {
    inviteLines: (t('invite_line') || INVITE_LINE).normalize('NFC').split(/\s*\n\s*/),
    venueTitle: t('venue_title') || config.venueName,
    venueHall: t('venue_hall'),
    venueAddress: t('venue_address') || config.venueAddress,
    partyTime,
    // Giờ đón khách = wedding_time.
    // Chỉ khi đón khách SỚM hơn giờ tiệc ("HH:MM" so sánh chuỗi được); muộn hơn thì vô nghĩa, ẩn
    welcomeTime: config.weddingTime && config.weddingTime < partyTime ? config.weddingTime : '',
  };
}
