# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What This Is

A **personal, one-time-use** Vietnamese wedding invitation website ("Web cưới") for
Hiếu & Minh, dated **15.01.2027**. This project is not intended to be reused, forked,
or turned into a template. There is no need for generalization, abstraction, or
configurability beyond what serves this single wedding.

Originally a handoff bundle from Claude Design (HTML/CSS/JS prototypes), now migrated
to a production React + Vite + Supabase build in the `app/` directory.

**Domain (2026-11-30):** the site lives at **https://hieu-minh-wedding.com**. It was bought on Vercel for 1 year (expires 2027-11-30) with auto-renew off, and is attached to project `my-wedding-site` together with `www.`.

The old `hieu-minh-wedding.vercel.app` must stay on the project. Printed QR codes and links sent over Zalo point to it. An inline script at the very top of `app/index.html` sends visitors of the old host to the new domain:
- It carries the guest's saved data in the URL fragment: `hm-rsvp`, `hm-adult-rsvp`, `hm-intro-seen`, `hm-music-bubble` and the cookie `hm_wish`.
- The new domain imports that data without overwriting and restores `#rsvp`.
- This matters because browser storage is per origin. A plain 308 would make returning guests look new and produce duplicate RSVPs.
- Do not replace this script with a server redirect.

**Hidden from search engines (2026-12-03, owner: "ẩn hẳn khỏi google").** `index.html` (and so the built `adult.html`) has `<meta name="robots" content="noindex, nofollow, noarchive, noimageindex">`, and `vercel.json` sends the same `X-Robots-Tag` on every path, on both domains. `app/public/robots.txt` deliberately **allows** crawling: if Google cannot fetch a page it never sees the noindex and keeps the URL. Link previews on Zalo / Messenger are not affected (chat apps ignore these tags).

## IMPORTANT: Active Codebase

**The production app lives in `app/`** — a React + Vite + Supabase build.
**All code changes MUST be made in `app/src/`.**

These directories are NOT used by `npm run dev` and must never be edited for production:

- `project/` — the original prototype (CDN React + Babel standalone).
- `handoff/` — design handoff bundle, snapshot of **2026-09-18**, now stale.
- `handoff-mobile/` — design handoff bundle, snapshot of **2026-10-31**, current.
  Built for the mobile (portrait + landscape) redesign. Intentionally preserves
  production's bugs; see its `BUG-DOSSIER.md`.
- `handoff-mobile-v2/` — handoff bundle for Claude Design, snapshot of **2026-11-17**, current.
  Phone portrait + landscape UI/UX pass. `app.jsx`/`styles/` are generated verbatim from
  `app/src` by its `tools/build-from-production.mjs`; `INTERACTIONS.md` documents every
  control. Its `tools/fetch-data.mjs` forces `opt.v`/`fit.v` = `v` in the copied manifest.
- `handoff-share-image/` — small Claude Design bundle (2026-11-18) for the `/adult` link-preview
  image: `index.html` is the current 1200×630 image, `tools/render.mjs` exports it to JPEG.
- `handoff-adult/` — handoff bundle for Claude Design, snapshot of **2026-11-17**: the `/adult`
  page base build that Claude Design started from. **Stale** since the 2026-11-18 redesign.

## Key Entry Point

Start from `app/src/App.jsx`, then explore `app/src/components/` and `app/src/hooks/`.

## Architecture

React 18 + Vite SPA with Supabase backend. `react-router-dom` splits the guest site
from the admin area.

- `app/src/main.jsx` — Entry point
- `app/src/App.jsx` — Guest site root. Section flow:
  **Hero → Family (groom) → Family (bride) → WeddingInfo → Timeline → RSVP → Footer**
  **`/adult`** (2026-11-17, redesigned 2026-11-18 from the Claude Design bundle
  `~/Downloads/design_handoff_adult_page`) is a second guest page: the invitation the **parents of
  both families** send to their colleagues and bosses. Red hero card → one paper invitation card
  (two columns on desktop) → one album-mounted photo → RSVP (name + attending yes/no + optional
  message) → footer, plus a floating "Xác nhận tham dự" bubble. No music/timeline/countdown.
  Since 2026-12-03 the hero is the main site's `Hero` (same card and time = `wedding_time`; owner:
  "lấy y nguyên của hero main", "dùng chung giờ đi"); since 2026-12-07 with `photos={false}` (title
  card only: no photos, counter, arrows or dots, `.hero--solo`; owner: "không có phần xem ảnh") inside `.a-hero-main`
  (negative margin = `--a-nav-h`, `--nav-h` overridden), with the page's gold flecks passed in through
  `Hero`'s `extra` prop ("hoa rơi thì để lại"); the paper card below still shows `adult_party_time`.
  The footer is the main `Footer` with `names={false}` and `venue={adult_venue_title}` (owner: "giống
  trang main nhưng vẫn không ghi tên cô dâu chú rể"); its motion is copied into `adult.css` under
  `.a-page[data-sfx]` (no `html[data-sfx]`/`html[data-dm]` here) and `AdultApp` sets `data-in` on scroll.
  The old `.a-hero`/`.a-hcard`/`.a-cue`/`.a-foot` CSS is unused.
  **Opening envelope** (2026-12-08, owner: "intro mở thiệp … bản không có full video ở bất cứ trường hợp nào"):
  `AdultApp` mounts the main `IntroVideo` (outside `.a-page`); `plan.js` treats `/adult` and `/thiep-moi[/…]` as
  always-reload (`pageReveal`, `adult: true`): envelope → empty red card + HM mark → page, never the wedding video,
  no QR path, does not consume `hm-intro-force` and does not write `hm-intro-seen` (a parent's guest who later opens
  `/` still gets the first-visit video). Any hash (`#xac-nhan`…) or reduced motion / Save-Data → no envelope. Same
  admin on/off switch (`intro_video`). The hero text rises on `hm-intro-leave`, like the main page.
  The hero card here sits ~46px lower than on `/` (solo hero), so short phones (owner's Z Flip 3) had no room under the
  envelope and the "Chạm để mở thiệp" pill fell back to its CSS spot across the envelope's bottom edge (09/12). `IntroGate`
  `adult` (portrait only): pill alone still fits → centred in the gap below; else on the lower flap between the seal and
  the envelope edge (`on-flap`). The main page keeps its old placement.
  **Hero position + "more below" cue** (09/12, owner: "sao phần Hero của trang bố mẹ không đẩy dịch lên giống với trang
  main", picked style C): phone portrait only (`adult.css`, `@media (orientation: portrait)`): the solo hero reserves the
  main page's ‹ › bar space (`--hm-bar-h`), so the red card sits exactly where it does on `/` (and so does the envelope);
  the red hero is `--hm-bar-h / 2` shorter with a lace-scallop bottom edge (CSS mask, no negative stops), `.a-cards`
  padding-top 16px so the paper card's top peeks; `.a-hero-cue` "MỜI XEM THIỆP" (owner picked style 3 on 09/12: a gold sheen sweeps the text every 3.2 s, a gold chevron
  bobs below it; `bottom: 16px` so the text sits lower, clear of the card; tap → `#thiep-moi`) sits on the remaining red strip. Landscape (`--hm-bar-h` 0) and desktop are unchanged.
  The main page's scroll hint runs here too (2026-12-07, owner: "thêm cả scroll tip của trang main"):
  `<ScrollHint enabled={isPhone} rsvpId="xac-nhan" nextId="thiep-moi" navSel=".a-nav" pinRoot=".a-page"
  storeKey="hm-scroll-hint-adult" />`; a tap on the hero scrolls to the paper card by layout position
  (`offsetTop`), because the card is still translated by its scroll motion when measured.
  Lazy route in `main.jsx`, code in `app/src/adult/` (`AdultApp.jsx`, `AdultRSVP.jsx`,
  `AdultDecor.jsx` SVG frame/sprig/seal, `useAdultScrollFx.js`, `adult.css` with `a-` classes, no
  `PHONE_QUERY`; motion flags live on `.a-page`, never on `html`). Scroll with `adultScrollTo`,
  never `scrollIntoView` (Zalo webview / iframes scroll the parent). The bubble is measured with
  `getBoundingClientRect` on `scroll`, not IntersectionObserver. Its own text keys
  `adult_venue_title|hall|address`, `adult_party_time` (migration `20261118000000`) fall back to
  the shared keys when empty. Writes `rsvps` rows with `audience = 'adult'` and **also records
  declines** (`attending = false`) through the rpc `adult_rsvp_save` (migration `20261118000100`):
  the browser keeps a random `edit_token` in `localStorage['hm-adult-rsvp']`, so a guest who changes
  their mind updates their row (`updated_at`) instead of adding one, and on return sees the thank-you
  card with "Sửa lại xác nhận". Anon cannot insert a row with `edit_token` set directly; admin lists them in their own section **`/admin/rsvp-adult`**
  (`AdultRSVPList.jsx`: merges re-sends by folded name, CSV export, the four text keys); the main
  "Khách xác nhận" tab shows `audience = 'guest'` only. Its link preview is its own: `vite.config.js`
  copies the built `index.html` to `adult.html` with the `/adult` title/description/`og-adult-4.jpg`.
  `vercel.json` sends `/adult`, `/thiep-moi` and `/thiep-moi/:v` (same page; the link to send) to the
  function **`api/share-adult.js`**, which serves `adult.html` with `og:image` swapped for the image
  chosen in admin (`site_config.share_adult_image`, a `media/share/adult-<id>.jpg` path; empty = the
  default) and `og:url` = `/thiep-moi/<id>`, because Zalo groups previews by `og:url`. Any error →
  plain `adult.html`. Admin › Khách bố mẹ mời › "Ảnh xem trước khi gửi link" (`AdultShareImage.jsx`)
  crops uploads to 1200×630 JPEG < 120 KB. Design bundle for the image: `handoff-share-image/`.
  **Second parents' card `/kinh-moi`** (2026-12-30, owner: a duplicate of `/thiep-moi` with another time and place, without
  losing the page already sent): the same `AdultApp` with `card={ADULT_CARDS.second}` (`adult/cards.js`), so a design change
  reaches both. `cardConfig()` swaps date, time, venue and map for the `adult2_*` keys (`adult2_date|party_time|venue_title|
  venue_hall|venue_address|map_url`); an empty key shows "Đang cập nhật" / `--:--` or hides the line and **never falls back
  to the other event**. Own guest list: `audience = 'adult2'`, rpc `adult2_rsvp_save`, `localStorage['hm-adult2-rsvp']`,
  migration `20261230000000` (run it before deploying). Admin › **`/admin/rsvp-adult-2`** ("Thiệp 2") reuses `AdultRSVPList` and `AdultShareImage`
  with the `card` prop; the "cả hai thiệp" total in Khách xác nhận leaves these guests out (different event). Link preview:
  `vercel.json` sends `/kinh-moi[/:v]` to `api/share-adult?card=2`, which always replaces the description, image and `og:url`
  (`/kinh-moi/<hash of text + image>`), because `adult.html` has the first event's time and place baked in; default image
  `og-adult2-1.jpg` (no time or place on it, source `handoff-share-image/thiep-2.html`), own key `share_adult2_image`.
  **Invitation line** ("Quý khách tới dự lễ thành hôn / của hai con chúng tôi", 2026-12-30): editable per card in admin,
  `adult_invite_line` / `adult2_invite_line` (rows created on first save; empty = `INVITE_LINE` in `adult/cards.js`). A line
  break is kept, "Quý khách" is styled wherever it appears, and `api/share-adult.js` puts the same text in the link description.
  The default preview images have the original sentence drawn on them.
  There is **no opening gate** — it was removed on 2026-11-02 for all screens including
  desktop. Section ids: `hero`, `groom`, `bride`, `details`, `timeline`, `rsvp` (no `home`).
- `app/src/components/` — One component per section file
- `app/src/hooks/` — Custom hooks
- `app/src/lib/` — Supabase client, config, media manifest, storage, upload queue
- `app/src/admin/` — Admin area (single user; low design value). `/admin/qr` (`sections/QRCodePage.jsx`, 2026-12-07) shows and
  downloads the parents' QR (`public/assets/qr/`: HM-seal PNG + plain SVG, both → `https://hieu-minh-wedding.com/thiep-moi`).
  The images are pre-made (segno, error level H), not generated in the browser — to change the link, remake them and re-scan with
  Apple Vision + zxing (OpenCV can't read the rounded finder eyes).
- `app/src/styles/globals.css` — Tokens, reset, keyframes, Nav, music player, lightbox
- `app/src/styles/sections.css` — Per-section styling, animations, responsive
- `app/src/styles/desktop.css` — Desktop redesign (11/2026, Claude Design bundle
  `~/Downloads/design_handoff_thiep_cuoi_desktop`). Loaded after `sections.css`; every rule
  sits inside the desktop complement of `PHONE_QUERY`, so it cannot touch phones. `d-` classes.
- `app/src/styles/mobile.css` — Phone features ported from the desktop redesign (2026-11-11):
  red "Xác nhận" in the ☰ menu, step corners on the invitation card, RSVP picks on one row
  with the illustration inside the thank-you card, and the DeskMotion effects. Loaded last;
  every rule sits inside `PHONE_QUERY`, so it cannot touch desktop.
- `app/src/styles/tablet.css` — Tablet / foldable upgrades (2026-12-01, owner: "Mang cả bốn lên"). Tablets and foldables ≥ 600px wide still use the phone layout; inside `TAB_FX_QUERY` (`hooks/useViewport.js`, string must match the file's `@media` exactly) they also get: footer wax seal stamp + handwritten names; RSVP ink spread on tap, soft form fold, gold gild drawn when the cards appear (no sprigs: no side room); Family living portrait + watercolor frame in both orientations (the live video uses the phone crop `fit.m`; the signature moves to the corner the art leaves empty). Landscape (owner on iPhone Duo, 01/12): the arch shrinks to exactly 3:4, still as tall as the text block (`Family.jsx` measures it → `--fam-pw`), and the scroll motion follows the whole block (`--fsp` from `.family-inner[data-sp]`) so text, photo and flowers finish together when the block is centred instead of each line on its own; hero + intro red card double frame (`HeroFrame`, no mouse light); the invitation card (`.info-card`) is almost one full screen tall (100svh − 12px, divided by the section zoom), wider than on phones, and `WeddingInfo.jsx` `useCardFit` zooms the text block `.info-body` with `--info-fit` (0–1.8×) to fill the space between the four corners: it reserves the full corner height when any text or button reaches a corner's width (measured with a Range, not the block), and lowers its ceiling when a button overflows or the heading / names / date / venue would wrap. Landscape = option A of `docs/info-landscape` (owner's pick, "như desktop"): one-column card ~58vw wide in the middle, the two `.info-blob` photos as ovals on the sides (left low, right high, ±4°, slightly under the card); small text (announce, venue, address) is larger and the ❖ spacing tighter so the fit zoom can grow. The `.info-col-a` / `.info-col-b` wrappers in the markup are only groups (a two-column layout was tried and rejected 01/12); a wrapped button row (row direction) also counts as overflow, and the learned cap resets on resize, font load and when the card comes into view. In landscape (phones too, `mobile.css`) the card has no HM logo, like desktop. Backgrounds: the phone layout sizes textures by the screen (`100% auto`, `cover`, `100vmax`), which blows the flowers up 1.5–3× on wide screens, so tablets/foldables (and phone landscape for the paper) use fixed tiles: paper = desktop's 900×1600 tile, red hero/footer/intro = `floral-relief-tile.jpg` at 844px tall (footer divided by its zoom). Footer seal, RSVP ink/fold/gild and the hero double frame also reach **phone portrait** (< 600px wide, 2026-12-01, owner: "làm 1, 2, 3 trước đi"): they sit in the last `@media` block of `tablet.css` = TAB_FX list + `(max-width: 599.98px) and (orientation: portrait)`, mirrored by `FX_PHONE_QUERY` (`useViewport.js`, used by `RSVP.jsx`). Otherwise real phones (< 600px wide, or landscape ≤ 520px tall) are untouched; phone landscape keeps the old medallion footer, thin hero frame and plain RSVP cards. Portrait *reload* (2026-12-01, owner: the new frame must already be in the intro): `envelope/open-card.mp4` carries the double frame instead of Kling's baked thin line (`~/Downloads/wedding-video/envelope/v2/bake_card_frame.py`: per pixel, once the card is uncovered by the flaps, the thin line is painted out from the card colour of that same frame and the frame from `hframe-330.png` (HeroFrame at a 330 css px card) is printed, shaded by the flaps and following Kling's slow ~2.5 % zoom). The frame is drawn for a 330 px card, so on 375–430 px phones it sits within ±1.7 px of the page's frame. Wide reloads (landscape, tablets, desktop; 2026-12-01): the card inside `open-card-w.{webm,mp4}` is transparent once the flaps uncover it (`alpha_w.py`, `HOLE`): the page's own red card (`.intro-frame.card`, double frame at the right size for every screen; thin line on phone landscape) sits under the envelope from the start (`IntroVideo` `hidden`), flap shadows stay as black alpha, and card pixels are only fully opaque or fully clear because Safari's HEVC alpha brightens half-transparent red into red rims.

### Component Map

| Component | File | Purpose |
|-----------|------|---------|
| `Hero` | `Hero.jsx` | Picks `PhoneHero` (scroll-snap, CSS-sized) or `StageHero` (3D coverflow, JS-sized) by `PHONE_QUERY`. Desktop cards grow on big screens (2026-11-25): title card `max(1180, 65vw)` wide, stage `max(760, 62vh)` tall, photo caps likewise; the card text scales from 1820px (`desktop.css` last block). Up to ~1440×900 nothing changed. Desktop title card frame = `HeroFrame.jsx` (2026-12-01, `docs/hero-frame` style A): double gold frame with stepped corners, drawn in when the card text rises (the old 1px `.frame` matches the envelope's last frame, so it stays until then), plus a brighter copy that shows around the mouse (desktop.css "2b") |
| `ScriptName` | `ScriptName.jsx` | Names in TAN Whistling; draws the missing `ế`/`ệ` accents in CSS |
| `Tagline` | `Tagline.jsx` | Strips quotes/period from the tagline, breaks before "của cuộc đời" |
| `Ico` | `Icon.jsx` | Line icons for the vinyl-record music player |
| `Family` | `Family.jsx` | Reused for both groom and bride sides (prop `side`). **Desktop motion** (2026-11-30, owner approved `docs/family-motion`): photos are always visible (no reveal); the text plays in when `DeskMotion` sets `[data-in]` on `.family-text` — eyebrow closes its letter-spacing, "Chú rể / Cô dâu" un-blurs, the name rises word by word (`.fw` masks), the Cha / Mẹ / Quê quán hairlines draw left→right then the text follows (`desktop.css` block "3–4b"); photo drifts slower than its frame on scroll (`--py`, text `--ty`). **Living portraits** (`FamilyLive`, desktop only, not with reduced motion / Save-Data): `public/assets/family/{groom,bride}-live.mp4` loops made from Kling clips, but every pixel is the original photo gently warped by the measured flower / ribbon / sea motion (15–30 % amplitude), faces untouched (`~/Downloads/wedding-video/living/gentle.py`). The video is laid over the photo from the manifest `fit.d` and the original-pixel `rect` in `LIVE`; it only shows while the stored photo's `v` equals `LIVE[side].v`, so replacing a portrait in admin falls back to the still. Rebuild the loop (and bump `v`) after replacing a portrait. **Watercolor flower frame** (`FamilyFrame.jsx`, desktop only, owner approved `docs/family-frame`): `public/assets/family/frame.webp` (fal Nano Banana Pro painted around the exact 3:4 arch, white made transparent, bottom-left corner left empty for the H signature; the bride uses it mirrored so the gap falls on the M). It grows **with the scroll**: starts when the photo's top reaches 92 % of the viewport, is complete when the photo is centred, shrinks back when scrolling up (a blurred two-stroke SVG mask runs from the bottom centre to the corners, up both sides, meeting at the top; progress eases toward the scroll position at 0.12 per frame). Placed in frame units (photo 480×640, SVG 660×780 offset −90,−90) by % in `desktop.css`, so it scales with the photo; z-index 2, under the signature (3). Reduced motion shows it complete. **Not on phones** (portrait or landscape): a sparse phone-portrait version (B3 of `docs/family-frame-phone`, `FamilyFrame trim`) went live 2026-12-01 and was removed the same day (owner: "bị reject"); `trim` is still in `FamilyFrame.jsx` but unused. Tablets / foldables / Duo / desktop keep the frame. No living portrait on phones |
| `WeddingInfo` | `WeddingInfo.jsx` | Formal invitation card with map/phone CTAs. Desktop renders `DeskInfo` instead. **Desktop scroll-linked** (2026-11-30, owner approved `docs/card-scroll`; the owner turned down a one-off gold sheen): `useCardScrub` draws the four step corners, writes "Hiếu & Minh" and grows the two ❖ dividers from each element's own position on screen (top corners 92 → 50 % of the viewport, bottom corners 100 → 78 % so they finish when the card is centred), and reverses when scrolling up; the two blob photos drift in opposite directions via `translate`/`rotate` (the `.rv` keyframes own `transform`). Hidden states are `html[data-dm] .d-info-card[data-scrub]` in `desktop.css`; reduced motion shows everything drawn |
| `Timeline` | `Timeline.jsx` | Event schedule + live countdown timer. Desktop renders `DeskTimeline` (phone's `TimelineWave` + side photos `background/timeline-left|right.jpg`). Per-event photos (`image_path`) show nowhere any more. **Desktop thread follows the scroll** like the phone (2026-11-30, owner): `useThreadScrub` clips `.tlw-line` to the part above a "pen" at 70 % of the viewport and eases toward it (0.15 per frame); scrolling up pulls it back. CSS `html[data-dm][data-fx-draw] .tlw-line[data-dv][data-scrub]` turns off the old one-off 1.6 s transition |
| `RSVP` | `RSVP.jsx` | Name, side (Nhà trai/Nhà gái), guest count, phone, note → `rsvps`; or a wish → `wishes`. **Desktop motion** (2026-11-30, owner approved `docs/rsvp-fx`; `desktop.css` block "7b"): `useRsvpScrub` grows the ❖ divider (`.d-rsvp-orn`, a real element replacing `.rsvp::before/::after`), writes "Quý khách!" left→right, fades the lede, and grows two watercolor sprigs (`.d-rsvp-sprig`, `public/assets/rsvp/sprig.webp`, fal Nano Banana Pro, same palette as the Family frame, right one mirrored, only ≥ 1180px wide) from the root up with the scroll; scrolling up reverses. The non-"Quý khách!" heading text sits in `.h-a` spans for this. Pick cards: red ink spreads from the click point (`--x/--y` from `inkAt`, registered `@property --ink-r` animates a soft-edged radial mask), heart beats once / envelope lifts; `Gild` draws a gold hairline round the card on hover. `Fold` keeps a closing form mounted 0.75 s so it collapses (grid rows 0fr ↔ 1fr) while the other opens, fields stagger in; after a send it is instant so the envelope flies straight away. Phones get the ink, fold and gild (drawn when the cards appear) on tablets/foldables and in portrait (`FX_PHONE_QUERY`), never the scrubbed heading or sprigs; phone landscape gets none |
| `Nav` | `Nav.jsx` | Sticky nav; owns all music state (playlist, seek, volume, loop). **Music always on** (2026-11-17): tries to play at load, else on the first tap/key anywhere; a guest pause is respected; pauses while the tab is hidden. Phones get no music pill in the nav — the panel lives in `MusicBubble` |
| `MusicBubble` | `MusicBubble.jsx` | Phones only: draggable floating music bubble (spring physics written straight to `style.transform`), portalled to `body` because the nav's `backdrop-filter` would anchor `fixed` children to the nav. Drag to the × to hide; ☰ › "Bật lại nhạc nền" restores it. Position in `localStorage['hm-music-bubble']` |
| `Footer` | `Footer.jsx` | Simple closing. Desktop: the flat medallion becomes the envelope's real gold wax seal (`assets/footer/seal.webp`, cut by `~/Downloads/wedding-video/envelope/footer_seal2.py`: gold = G/R > 0.60, outline smoothed by angle and anti-aliased; re-cut 2026-12-01 because the first cut kept pink paper wisps on the top-left edge; bump the `?v=` in `Footer.jsx` when replacing it, `/assets` images are cached long), which stamps down with a thin ring, then "Hiếu & Minh" writes itself (approved in `docs/footer-fx`, ideas 2 + 3 only; desktop.css block "8b"). Tablets/foldables and phone portrait get the same (`tablet.css` last block); phone landscape keeps the medallion |
| `ScrollHint` | `ScrollHint.jsx` | **Scroll-down hint** (2026-11-27). Shown only for the phone layout (`PHONE_QUERY`) on touch devices; mouse users never see it. **What it looks like:** a drawn hand (ivory with an antique-gold outline, burgundy velvet cuff with gold piping, `public/assets/hint/hand.webp`, 10 KB, owner's pick "A") sits centred near the bottom of the screen. Its index finger rests on the glass, then the whole hand slides straight up like scrolling Facebook while gold dust trails the fingertip; a small four-point star blooms softly at the top of the glide (owner: "nhẹ thôi"). At the top it lifts (scales up 7 % around the palm, shadow moves out), travels back down, sets down and swipes again. One cycle is 2.3 s (`CY` = `--sh-cy`): touch 0.16 s, glide 1.1 s sine, lift 0.22 s, back 0.62 s, set down 0.2 s. The motion copies the approved fal video (`docs/scroll-hint-3d.html`) but is built in CSS with one image, so it runs at 60 fps. Hand geometry (`HAND` in u) was measured from that image; dust delays are the inverse of the sine glide. "Vuốt xuống / để xem thêm ạ" follows the swipe rhythm; both lines use the same italic serif (owner). While it shows, the whole screen dims (`rgba(22,3,6,.56)` plus a spotlight); repeats dim a touch less. **Rules:** first show 6.5 s after `hm-intro-end`, or after mount when there is no intro. It never shows while a finger is down, and waits 1 s after lift. Each show runs 3 cycles (≈ 7 s) and then turns itself off. It repeats after 5 s idle, max 3 times; every show carries the text (owner). It is a layer of the whole screen, not part of the hero (owner): it can show on any section where the guest stops, but never while `#rsvp` or the footer is on screen, at the page end, in the lightbox, while typing, or when the tab is hidden. A tap that is not on a button, link or photo scrolls on: from the hero to `#groom`, elsewhere by 0.8 vh. Scrolls driven by the nav (`data-nav-pin`) do not count as learned. A guest who scrolls down half a screen sets `sessionStorage['hm-scroll-hint'] = 'learned'`: the hint stops for that tab, reloads included, but a link opened in a new tab counts as a fresh visit (owner). The old `localStorage` key is removed on load. Horizontal carousel swipes deliberately do not reset the idle timer (owner's call). **Position:** the fingertip rests on the screen's centre line; the hand's bottom sits 5u above the bottom plus the bottom safe area; the text sits above the top of the glide. Sizes use `--u` = 3.9 px. **Code:** styles are the `sh-` classes at the end of `mobile.css`. Source art and scripts live in `~/Downloads/wedding-video/scroll3d/` (`art/A-1.png`, `art_prep.py`, `glide4.py`) |
| `IntroGate` | `intro/IntroGate.jsx` | **Envelope before the intro** (all formats; full overview for the owner in `docs/intro-overview.md`). Burgundy envelope, lace-cut flaps, embossed flowers, gold wax seal with the HM logo. The clip is placed from the measured hero card rect (`clipBox`, `CLIP_CARD`/`CLIP_CARD_W` = the card's fraction of the clip frame) — never cover-cropped (v1 missed the card on tall Android phones). Portrait: 2:3 clips with the floral background and card baked in (`open-{card,video}.mp4`, `idle-*.jpg`). Landscape + desktop (`wide`): the same clips rotated 90° clockwise (seal flap opens upward, seal redrawn upright), as a 3:2 envelope centred in the card (`fit32`) with a **transparent background** so the page's own floral pattern shows (`open-*-w.webm` VP9 alpha for Chrome/Android/Firefox, `open-*-wa.mp4` HEVC alpha for Safari/iPhone via `APPLE`, `idle-*-w.webp`). The hero card keeps its own size — a fixed 3:2 card was tried and rejected ("hero bị thu bé"). `reveal` (reload) opens onto the empty red card, otherwise onto the video's first frame (`poster-join.jpg`). Each idle still = its clip's first frame. Clips play every Kling frame at 60 fps (owner wanted it faster; never drop frames), flaps settle at `GATE_CUT_S` 1.77 s, then the clip fades over `GATE_FADE_MS` (portrait reload holds the last frame instead). On Android landscape the tap also enters fullscreen (`useLandscapeFullscreen`, capture phase, sets `html[data-fs-pending]`); the gate waits for the resize + 350 ms before opening so it opens at the new card position. The "Chạm để mở thiệp" pill sits under the envelope (`ctaPlace`), or on the bottom flap under the seal when there is no room (`.ig-cta.on-flap`). **Loading (2026-12-01, owner on 5G: "video bị khựng do load chậm")**: `intro/preload.js` (started from `main.jsx` before React renders) fetches the whole envelope clip into a blob with high priority and preloads the idle still; `IntroGate` plays the blob and only allows the tap once it is complete (8 s cap, then the network URL as before; a blob that fails to play falls back to the URL). Until the clip is in, the heavy downloads wait (`useIntroIdle`): the wedding video `full.mp4` + `loop.mp4` (`IntroVideo` sets no `src`), `MediaImage` and `HeroPhoto` images; reloads no longer fetch the 417 KB intro music (only the paper sound is used). Measured at 15 Mbit/s: before, the tap opened at 1.5 s with 0–35 % of the clip loaded and the clip stalled 5×; after, 0 stalls (reload ready ~1.1 s at 40 Mbit/s, ~2.2 s at 15). `GV` / `A` / `APPLE` / `gateFiles` now live in `preload.js`. **Waiting state** (owner picked B "Dấu sáp ấm dần" of `docs/gate-loading`, 2026-12-01): the envelope still shows as soon as the idle image is decoded (`.intro-gate.shown`), not when the clip is in (`.ready`). While the clip loads, `.ig-warm` lays the seal cut out of that idle still (`envelope/seal-{video,card}[-w].webp`, `~/Downloads/wedding-video/envelope/v2/seal_cutout.py`, square of 2 × 0.14 × the clip box's short side, same centre as `.ig-seal`) over the seal and tints it bronze, warming to the original gold with the real download progress (`--ld`, registered `@property`, fed by `onIntroProgress` from the streamed fetch; no Content-Length → time-based guess capped at 0.9); a thin gold ring around the seal closes with the progress and the CTA slot reads "ĐANG CHUẨN BỊ THIỆP". On `.ready` the ring closes, spreads and fades, the seal is full gold and the pill fades in. The blob wait cap is now 15 s. Rebuild the cutouts (and bump `GV`) whenever an idle still changes. Build pipeline and pitfalls: `docs/intro-overview.md` and `~/Downloads/wedding-video/envelope/v2/README.md` — notably: retime with `-fps_mode passthrough`, tag BT.709/sRGB, never key the red card against the flaps, never take shading from Kling's own photo when the inside photo differs. Classes `ig-*`. |
| `IntroVideo` | `intro/IntroVideo.jsx` | **Opening overlay on `/`** (11/2026). Helpers: `intro/plan.js` (decides once per load: format, files, first visit vs reload), `intro/geometry.js` (`frameBox` video frame — desktop 16:9 never above 1920×1080 device px, landscape full height, portrait framed; `cardRect`; `fit32`; `settleTransform` fallback), `intro/music.js`, `intro/IntroDebug.jsx` (`?introdebug=1`). Phases: wait (admin on/off from `site_config.intro_video`, `'off'` = off; until known the overlay is only the hero red, no video download) → gate (IntroGate) → play → (loop while the page loads, max 8 s) → done; `still` (reduced motion / Save-Data / video failure) shows `poster-card.jpg`. Deep links (`#rsvp`…) skip it. First visit: the video starts at `JOIN_S` 1.2 s (`#t=1.2` in the URL — Safari ignores a scripted seek before load), real `<img>` poster until `playing`, main video warmed inside the tap. Portrait plays inside the card; desktop (2026-11-25, owner: envelope / red card / video frame should be one size) widens the 3:2 frame to the real hero card once the gate has faded (`frameMode` 'widened') and plays the video cover-cropped in the card; foldables / tablets in landscape (height ≥ 521px, e.g. iPhone Duo open) do the same, and there the hero card widens to 3:2 of its height (`sections.css` tablet-landscape block) so envelope, video and card are one size; low landscape phones grow the frame to `frameBox` (`frameMode` 'video', old gold double border). Landscape uses the desktop video. At `CARD_AT_S` 10.15 s the video pauses and the frame becomes the real card (`toCard`, re-measured every 120 ms while the desktop stage settles), the picture fades to #4A000B. **HM seal mark** (2026-11-27, owner picked style B of `docs/hero-blank-fx.html`): while the red card is still empty, `.intro-seal` (above the gate) shows the gold HM medallion at 0.42 opacity with one gloss sweep (`SEAL_MS` 650; first visit starts `SEAL_IN_CARD_MS` 250 after `toCard`, landscape video-frame mode when the frame is about to land; reload — owner 27/11: "hiện ngay lúc mở ra" — as soon as the card centre is uncovered, `IntroGate` `onReveal` at `GATE_REVEAL_S` 1.3 s, measured on the open-card clips, ~0.47 s before the flaps settle), and exists only on the overlay: the View Transition fades it out (~0.5 s) before the real card's text rises (owner 27/11: an earlier version kept a copy on the real card that faded with the text — "vẫn hơi hiện khi chữ hiện lên"). The overlay waits for the mark: portrait reload still leaves ~200 ms after the cut (the mark has finished by then), first visit waits ≥ 900 ms (portrait/desktop) / 1300 ms (landscape phone) after `toCard`. Safari traps found here: (1) **Safari leaves `<video>` out of the View Transition snapshot** — on portrait reload the red card was only the envelope clip's last frame, so card + flaps vanished for ~0.2 s; now `IntroGate` copies that frame to a `<canvas>` (`step-hold`) and `onGateCut` also shows the frame's own red card underneath. (2) Position the mark with `position: absolute` + `transform` only (`translate(-38.1%, -50%)`, centred on the H M oval, which sits 11.9% left of the PNG centre); a grid item with % height + `aspect-ratio`, or the separate `translate` property, landed ~13 px off in Safari's snapshot. Verified 2026-11-27 on 14 viewports (Chrome) + iPhone 17 portrait/landscape + iPhone Duo open (Safari sim). Reload: no video, the frame is the empty red card under the envelope (landscape: 3:2 then `frameMode` 'widened' to the real card). **The overlay leaves through a View Transition** (`leave()`): Safari only re-tints the status bar/toolbar when the overlay is removed; the nav shows inside the transition (`html[data-intro-in]`) and `hm-intro-leave` fires only after it has finished — any CSS transition still running when a View Transition ends is restarted by Safari. `App` keeps the page's own opening animation waiting for `hm-intro-leave`; under the overlay the hero card sits in its final state (`html[data-intro] .hm-track/.hero-stage`). Videos: one 12.9 s cut per format folder (`public/assets/intro/{portrait,desktop}/`: `full.mp4`, `full-720.mp4` on 3G / `downlink` < 6, `loop.mp4`, `poster-join.jpg`, `poster-card.jpg`; `landscape/` only has `poster-card.jpg`), 24 fps native Kling frames, wide cuts are the portrait clips reframed to 16:9 (Luma Ray 3.2); bump `VER` in `plan.js` when replacing files. **Intro music** (separate from the playlist): default `intro-music.m4a`, admin can replace it (`admin/sections/IntroMusic.jsx`, keys `intro_music`, `intro_music_name`, `intro_music_start`); Web Audio GainNode 0.16 → 0.55 (iOS ignores `audio.volume`), `navigator.audioSession.type = 'playback'`. The envelope tap is the gesture that allows sound; if music is still blocked the overlay shows "♪ Chạm để bật nhạc" and that tap starts the music instead of skipping; otherwise tap/wheel/key skips and "Bỏ qua" always skips. Music follows the video (re-seeked when it drifts > 0.3 s). `Nav` holds the site music while `html[data-intro="on"]` and starts it 3 s after `hm-intro-end`. Sources: `~/Downloads/wedding-video/` |
| `useQrReturn` | `hooks/useQrReturn.js` | **Guests who scan the RSVP QR code** (`/#rsvp`, 12/2026). Owner: "bỏ hẳn phần video đi, làm giống reload đi cho nhanh" — every `#rsvp` visit (first scan included) takes `plan().qrReturn`: the normal reload intro (envelope → red HM card → hero → hero text), never the wedding video. `plan.js` sets `html[data-qr]` + `html[data-qr-back]`, strips the hash (`history.replaceState`; sessionStorage `hm-qr-return` survives a reload mid-intro), sets `history.scrollRestoration = 'manual'` (else a reload jumps back to RSVP under the overlay) and scrolls to 0. Faster than the main site's reload under `html[data-qr-back]`: `IntroGate fast` plays the envelope clip at 1.7×, gate fade 0.5 s, seal 0.36 s (`SEAL_QR_MS`), wide widen 0.5 s, View Transition 320 ms; hero text 0.65 s lines (`html[data-qr][data-hero-quick]`). `useQrReturn` glides to `#rsvp` 0.95 s after `hm-intro-leave`: 1.2 s rAF `scrollTo` with cubic ease, `html[data-qr-glide]` + `data-nav-pin`, wheel/touch/keys blocked, target re-measured every 10 frames, 20 settle frames, then `endQrReturn()` puts `#rsvp` back and fires `hm-qr-arrived`; IntroVideo fires `hm-intro-end` 1 s after that event (`QR_MUSIC_AFTER_MS`, 9 s fallback), so the site music starts 1 s after arriving. Tap → RSVP ≈ 3.8 s on the iPhone sim. Chrome 60 fps; iPhone 17 sim ≈ 45 fps while gliding (sim renders on CPU; idle 60). `RSVP.jsx` shows names + date above the heading for QR guests. After sending (RSVP or wish) the thank-you card shows "Xem trọn thiệp" for QR guests only, in one row with the edit button (`.rsvp-thanks-actions`: two equal pills; owner chose style A and a short label, 12/2026; since 2026-12-03 both look exactly alike — red outline, transparent fill, no arrow, no pulse (owner: "làm giống hệt nút sửa lời chúc"), and desktop.css gives the `<a>` the same Playfair as the `<button>`; "Xem thiệp từ đầu" overflows a 360px screen) — the one way back to the full card (owner removed the floating "✦ Xem thiệp cưới" chip, `QrChip`, 12/2026: "bỏ 1 cái đi, chỉ để ở trong phần đã gửi lời chúc thôi"); it is `<a href="/" target="_blank">` with `forceFullIntro()` (localStorage `hm-intro-force`, one-shot) so the new tab plays the full first-visit intro. Reduced motion / Save-Data / 2G: no envelope, `useHashLanding` jumps to `#rsvp`. The old QR envelope + embrace ending (`QrGate`, commits 4a1d3ef–c432d1b) was removed; its clips (`envelope/open-qr*`, `*/qr-end*.mp4`, `*/qr-join.jpg`) were deleted from `public` (bake scripts still in `~/Downloads/wedding-video/envelope/v2/`) |
| `DeskMotion` | `DeskMotion.jsx` | All screens (name is historical): `[data-dv]` → `[data-in]` draw-in ornaments. `data-dv=""` fires when the element is 12 % above the bottom of the screen; a number (`data-dv="42"`) waits until it is that many % up (2026-11-30: the desktop invitation's corners used to start as soon as the card's top edge appeared and finished while the card was still fading in and the bottom corners were off screen — later the same day the desktop card moved to scroll-linked drawing in `WeddingInfo.jsx`, so it no longer uses `data-dv`)., signatures, flip countdown, RSVP envelope; gold cursor sparkle on fine pointers only. Sets `html[data-dm]` unless reduced motion. Never put `clip-path` on a `[data-dv]` element itself — IntersectionObserver then never reports it; clip a child (`.d-sig b`, `.family-sig b`) |
| `MediaImage` | `MediaImage.jsx` | Image with Supabase fallback chain + lightbox |
| `Lightbox` | `Lightbox.jsx` | Full-screen photo overlay (context provider) |
| `ErrorBoundary` | `ErrorBoundary.jsx` | Catches render errors |

### Hooks

| Hook | File | Purpose |
|------|------|---------|
| `useSiteConfig` | `useSiteConfig.js` | Wedding config + site text from Supabase |
| `useMedia` | `useMedia.js` | `useMediaUrl()` / `useMediaList()` over Storage |
| `useViewport` | `useViewport.js` | `vw`/`vh` plus `isPhone` from `PHONE_QUERY` (see below) |
| `useCountdown` | `useCountdown.js` | Counts down to the ceremony in **+07:00**, not local time. Days are **not** zero-padded |
| `useHashLanding` | `useHashLanding.js` | Opening `…/#<section>` (not `#rsvp`, which is `useQrReturn` unless there is no envelope) scrolls there and holds it under the nav for 6 s while photos above load; stops on any touch/wheel/key |
| `usePhoneReveal` | `usePhoneReveal.js` | IntersectionObserver reveal for phones (`[data-rv]` → `.rv-in`) |
| `usePhoneScrollFx` | `usePhoneScrollFx.js` | Phones: one passive scroll listener + rAF writes `--sp/--sx/--sf/--sd` on nearby `[data-sp]` elements and `--page-p`, `[data-nav-hide]`, `[data-scrolled]` on `html`; sets `html[data-sfx]` unless reduced motion. The scroll effects in `mobile.css` key off it. `Nav` sets `html[data-nav-pin]` so the nav does not hide during its own scrolls |
| `useLandscapeFullscreen` | `useLandscapeFullscreen.js` | Touch phone turned landscape → fullscreen on the first tap (`html[data-fs-ask]` hint), back to portrait → exits. No-op on iPhone (no Fullscreen API) |

Shared helpers: `lib/phone.js` (`formatVNPhone`, `toE164VN`, `GUEST_OPTIONS`, `guestLabel`)
and `lib/scrollLock.js` (pins `body` on touch devices; used only by the lightbox).

### Data & Config

Wedding details load from Supabase via `useSiteConfig()`. Family members, timeline
events, and media come from Supabase tables and storage. Fallback defaults live in
`app/src/lib/config.js`.

## Assets

- `app/public/fonts/` — Four self-hosted families, subset to latin/latin-ext/vietnamese
- `app/public/assets/` — Medallion images (gold, ink). Since 11/2026 these are the **only**
  medallions: nav logo, disc label, phone invitation card and footer read them directly; the
  admin has no medallion slot and the `icons` Storage folder is gone
- Media served from Supabase Storage with placeholder fallbacks
- Photo placeholders render as `<div className="ph" data-label="...">`
- `app/public/icons.svg`, `favicon.svg`, `assets/medallion.jpg` are **unreferenced** leftovers
- Site icons (2026-12-01, owner picked the gold wax seal on burgundy): `app/public/favicon.ico` (16/32/48), `icon-192.png`, `icon-512.png`, `icon-maskable-512.png`, `apple-touch-icon.png` (180, opaque), `site.webmanifest` (`display: browser`, so no install prompt), linked in `index.html` (the `/adult` share page reuses it). Built by `~/Downloads/wedding-video/icons/make_icons.py` from `~/Downloads/wedding-video/footer/seal-full.png`. The old favicon was the 400×556 transparent ink medallion and there was no `/favicon.ico` (the rewrite served the page), so Chrome Android showed a globe. Chrome caches favicons: an old visitor may see the globe until the site is opened again

## Design Tokens (from globals.css)

Palette is **red lacquer + gold + ivory**:

- Backgrounds: `--paper` #FBF5EC · `--paper-2` #F6EDE0 · `--card` #FFFCF5
- Dark: `--ink-bg` #190A0B · `--footer-bg` #240A0B
- Red: `--red` #7E1416 · `--red-deep` #5E0F11 · doors `--door-1/2/3`
- Gold: `--gold` #A8803C · `--gold-soft` #D8B778
- Text: `--ink` #33231F · `--ink-soft` #6B564F · `--muted` #8C7A72

Fonts — **five**:

- `--serif` Cormorant Garamond — most large text, **including the countdown digits**
- `--sans` Inter — small text and forms
- `--mono` JetBrains Mono — four places only
- `--script` **TAN Whistling** — names via `ScriptName`, and the H/M signature over the
  portraits. Not on Google Fonts; self-hosted.
- **Playfair Display** — the phone invitation card and family section. Self-hosted
  (18 woff2 + SIL OFL licence in `app/public/fonts/`).

Language: Bilingual Vietnamese/English throughout.

## Running Locally

There are no unit tests by decision of the owner — verify changes by manual testing in
the browser at phone (portrait + landscape), tablet and desktop sizes.


```bash
cd app
npm run dev     # Vite dev server
```

Requires `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY`. Without them the
app still renders: `lib/supabase.js` substitutes a dummy client, so content falls
back to `lib/config.js` defaults and images become `.ph` placeholders.

## Implementation Notes

- **Breakpoints are one string, used twice.** `PHONE_QUERY` in `hooks/useViewport.js`
  must match the `@media` blocks in `sections.css` **character for character** (29
  occurrences). Change one side without the other and the layout breaks.

  ```
  (max-width: 759.98px), (max-height: 520px),
  (max-width: 1199.98px) and (max-aspect-ratio: 5/6),
  (hover: none) and (pointer: coarse) and (max-width: 1439.98px)
  ```

  "Phone layout" therefore covers: narrow screens, **short** screens (phone in
  landscape), tablets/foldables in portrait, and any touch screen under 1440px.
  The desktop block is its own complement and uses a **nested `@media`** — Vite
  passes it through unchanged; verify this still holds after any bundler upgrade.
- **Two reveal mechanisms, by design.** Phones use `usePhoneReveal`
  (IntersectionObserver, `[data-rv]` → `.rv-in`) so it works on iOS 17/18. Desktop
  keeps CSS scroll-driven animations (`.rv` + `animation-timeline: view()`), which
  Safari supports only from 26 and Firefox not by default.
- `Hero` sizes **desktop** carousel cards in JS (needs width, height and photo
  orientation at once). The phone carousel is pure CSS `scroll-snap` — no JS swipe
  handling, so it cannot skip two photos.
- `MediaImage` fallback chain: Supabase URL → local fallback → `.ph` div
- Lightbox uses React Context (`LightboxProvider` in App.jsx) and `lib/scrollLock.js`
- The vinyl-record music player is gated on `html[data-player="dia"]`, set once in
  `main.jsx`. Desktop keeps the old player — CSS hides the new parts.

## Images & Performance

Wedding photos live in Supabase Storage bucket `media`, but guests never download the
originals. Each photo has WebP variants at 480/960/1280/1600/2000px (never upscaled)
under **`_opt/<folder>/<name>-<width>.webp`** — outside the six media folders, so the
admin "Quét lại kho" (rescan) never picks them up as photos.

- The manifest row `site_config.media_manifest` lists every file. An entry's `opt`
  field (`{ v, fmt, w: [...] }`) says which variants exist. `variantPaths()` only uses
  them when `opt.v === v` — a replaced photo whose variants were not regenerated falls
  back to the original instead of showing the old image.
- `normalizeEntry()` must keep `opt` **and `fit`**; every manifest write goes through it.
- Upload paths stamp `v` with the admin's clock (`nowVersion`, a few seconds after storage
  received the original); "Quét lại kho" (`buildFromListing`) re-stamps `v` from storage. It
  therefore moves `opt.v`/`fit.v` along when the storage stamp is not newer than the old `v`
  (+120 s clock slack). Before 2026-11-17 it did not, and every rescanned photo silently fell
  back to the 3000px original with a centred crop (fixed in the live manifest the same day).
- **Image framing** (11/2026): an entry's `fit` (`{ v, d: {x,y,z}, m: {x,y,z} | null }`)
  is the admin-chosen focal point (% of the image) + zoom (1–3) for desktop (`d`) and
  phone layouts (`m`, null = same as `d`). Non-destructive: files are never cropped and
  the lightbox still shows the whole photo. `fitFor()` ignores a `fit` whose `v` differs
  from the entry's `v`, so a replaced photo falls back to centre.
  - Guest side: `lib/fit.js` puts `has-fit` + `--fd*`/`--fm*` vars on the `<img>`
    (`MediaImage`, both carousels in `Hero.jsx`). The rule is `img.has-fit` in
    `globals.css`; the PHONE_QUERY block in `sections.css` switches it to `--fm*`. The
    countdown photo is a fixed 2:3 frame on phones (portrait and landscape) since 2026-11-12;
    it used to show uncropped with no phone frame.
  - **Never hard-code a crop for one photo in CSS** (`object-position`/`scale` on a
    section's img). It used to be done for the bride/groom/invitation photos; those
    values now live in the manifest (migration `20261111000100`).
  - Admin side: `admin/ImageFramer.jsx` (ported from the Claude Design bundle in
    `handoff-media-editor/`), frame table `admin/framerFrames.js` — **update it when a
    section's image ratio/shape changes in `sections.css`**. Upload/save glue is
    `admin/framing.jsx` (`uploadFramed`, `saveFit`). Picking one image opens the framer
    before anything is uploaded; picking several uploads them centred.
- Variant URLs carry `?v=` and are cached for a year (`max-age=31536000`), so a new
  upload is a new URL.
- **Guest music loads from `/media/<path>?v=…` on the site's own domain, served by Vercel's CDN;
  guest photos load straight from Supabase** (12/2026, `buildPublicUrl` in `lib/storage.js`).
  Supabase Free allows 5 GB/month of storage egress, *cached egress counts too*, and photos + the
  3–5 MB background tracks went over it (Supabase warned that the Fair Use Policy applies from
  2026-12-31). Music is most of it, so only `music/*` goes through Vercel: `vercel.json` rewrites
  `/media/:path*` to the function **`api/media.mjs`**, which fetches the file from the bucket and
  returns it with `CDN-Cache-Control` 1 year (+ 1-year `immutable` browser cache for `?v=` URLs).
  A plain external rewrite to Supabase does NOT work: every Storage response has
  `set-cookie: __cf_bm` (Cloudflare) and Vercel never caches a response that sets a cookie
  (measured: always `MISS`). The function always answers 200 with the whole file (a 206 cannot be
  cached); later Range requests get 206 slices from the CDN copy, and Safari plays music fine even
  from the 200. Missing files → 404 `no-store`. `vercel.json` `regions: ["sin1"]` keeps the
  function next to the Supabase project (in the default iad1 a miss went SG → US → HK: 2.6 s per
  track). Photos went through `/media` too from 01 to 03/12 and were slower on the FIRST visit —
  which is the only visit most guests make: on this low-traffic site Vercel evicts often (a new
  visitor got `MISS` on every photo), while Supabase's Cloudflare has a Hanoi PoP. Photos are only
  ~1–2.3 MB a visit (~2,300–3,700 visits per 5 GB). Music starts on its first bytes (cold Vercel
  0.16–0.48 s, like Supabase). `vite.config.js` proxies `/media` for dev and `vite preview`. The
  **admin does not use `lib/storage.js`** and reads/writes Supabase directly. Do not move music
  back to Supabase; check Supabase Usage before moving photos to Vercel again.
- Admin uploads shrink the stored original to **3000px** long edge (`compressImage`,
  `rotateFile`). It was 1600px until 11/2026: a portrait became 1067px wide, and a frame
  zoomed 1.6–1.7× in the framer then had too few pixels → guests saw blurry photos.
- Folder uploads rename files with `storageSafeName()` (`lib/safeName.js`): Supabase Storage
  rejects keys with Vietnamese letters or `[ ] # %` ("InvalidKey"). Music keeps the original
  title in the entry's `caption`, which the player (`Nav.jsx` `trackName`) reads first.
- All three admin upload paths call `uploadVariants()` (`lib/imageVariants.js`), which
  builds the variants in the browser (JPEG fallback on Safari, which cannot encode WebP).
- **`sizes` is measured, never hand-written** (11/2026, `hooks/useFrameSizes.js`, used by
  `MediaImage` and `HeroPhoto` in `Hero.jsx`): the `<img>` renders without `src` first, a layout
  effect reads its box, the photo aspect (`sources.aspect`), `object-fit` and the applied `--fz`
  (so desktop and phone each use their own zoom), then sets `sizes` = needed CSS px × `HEADROOM`
  1.25 and only then `srcset`/`src` (in that order). srcset carries the **real** file widths.
  A zero-width box (display:none) loads nothing until a ResizeObserver sees it. The hand-written
  `sizes` were off by 1.5–2× (phone landscape) and the old "divide srcset by the larger of the
  two zooms" over-fetched on desktop. Headroom 1.25 because a file that just fits renders softer
  than a larger one downscaled: measured against renders from the 3000px original, AVIF at 1.25×
  is as sharp or sharper than the old WebP picks in every case; 1.0× was not (bride, landscape).
  If a variant fails to load `MediaImage` retries the original once.
- **AVIF** (11/2026): `opt.avif: true` = every width in `opt.w` also exists as
  `_opt/<folder>/<name>-<w>.avif` (same `?v=`). Browsers cannot encode AVIF, so admin uploads
  still make WebP only (a new upload builds a fresh `opt` without the flag → WebP, never a stale
  AVIF); `app/scripts/make-avif.mjs` (sharp, q60 4:2:0 effort 6, from the stored original) makes
  them and sets the flag — re-run it after uploading new photos. q60 AVIF is closer to the original
  than the WebP q78 variants (≈ WebP q85–90) at the same or smaller size. `storage.js` probes AVIF
  support once with a 2×2 data URI (in parallel with `site_config`) and `sourcesFor()` picks
  `.avif` paths only when both the flag and the probe say yes. `normalizeOpt()` keeps `avif`;
  `variantStoragePaths()` deletes the `.avif` files too.
- Hero priority: phone — the photo on screen (or photo 1 while the title card shows) gets
  `fetchpriority="high"`; desktop — the centre and the two adjacent cards; the rest `low`.
- Measured: one phone visit loads ~1 MB of photos (was ~42 MB). 11/2026 with AVIF + measured
  sizes (full scroll, 4G emulation): portrait 1440 → 1403 KB, landscape 1484 → 1095 KB, desktop
  2404 → 2295 KB, every photo as sharp or sharper than before. Without the AVIF files (code
  deployed alone) WebP at 1.25× is heavier on portrait (+14%): upload AVIF first. Load test against
  production, 600 visitors in 60 s: 0 errors, p95 ≤ 121 ms for every request type.

- `index.html` starts the `site_config` fetch itself (plain `fetch`, `apikey` in the
  query string → no CORS preflight) in parallel with the JS download;
  `useSiteConfig` consumes `window.__siteConfig` once and falls back to supabase-js.
  This is what lets the photos start early — they wait on the manifest.
- Music: `preload="metadata"` 2 s after `load` (~73 KB per visit), never `auto`.
- The RSVP "sắp về chung một nhà" scene lives inside the thank-you card (`.rsvp-thanks-art`,
  all screens; there is no standalone `.rsvp-scene` any more) and is a 4 s muted loop (`public/assets/rsvp/couple-loop.mp4`,
  2.1 MB, `CoupleLoop` in `RSVP.jsx`) with `couple.jpg` as poster. `preload="none"`; an
  IntersectionObserver plays it near the viewport and pauses it off-screen. Reduced motion /
  iOS Low Power Mode just show the poster.
- Supabase **Free** plan: `.github/workflows/supabase-keepalive.yml` reads one row
  every 2 days so the project is not paused after 7 idle days. It needs no secrets — it
  reads the URL and publishable key from the live `index.html`.

- **Landscape hero/footer texture** (2026-11-20): `floral-relief.jpg` is a portrait 675×1200 map, so `cover` on a
  landscape screen blew the flowers up ~1.8×. In the phone-landscape query the hero (`.hero--phone`), `.footer` and
  the intro overlay use `floral-relief-tile.jpg` (the map + its horizontal mirror, 1350×1200, seamless sideways) at
  `auto 100vmax` — the same flower size as portrait. The landscape intro video bakes the same (1920 px tile height).
- **Page background is a pre-blended image** (2026-11-18): `body` (and `/adult` `.a-page`) use
  `paper-floral-paper.jpg` / `paper-floral-desktop-paper.jpg` = the grey relief maps
  `paper-floral*.jpg` already overlay-blended onto `#F6EDE0`. Never go back to
  `background-blend-mode` on a tall element: iOS WebKit drops the blend on elements taller than
  ~3000px and every iPhone showed the raw grey texture. Changing `--paper-2` means re-baking both
  images. Short elements (hero, footer, cards) still use `overlay` safely.

Two traps found during the mobile port:

- `usePhoneReveal` must also watch `[data-rv]` nodes added after first render (timeline
  rows are replaced when Supabase data arrives) and restore `rv-in` when React rewrites
  `className`. Missing either leaves visible content stuck at opacity 0.
- `html` has `scrollbar-gutter: stable` (2026-12-01): the intro and the lightbox lock scrolling with
  `body { overflow: hidden }`, which on desktops with classic scrollbars (Chrome/Windows, Mac with a mouse)
  removed the ~15px scrollbar and put it back on unlock, so the hero card jumped ~7px sideways the moment the
  intro left. The gutter is now always reserved; `lockScroll({ gutter })` paints it the overlay's colour.
- Horizontal overflow from the slide-in buttons is clipped on `.rsvp` with
  `overflow-x: clip`. **Do not** put overflow on `html`: it stops `body`'s overflow from
  propagating to the viewport, and the lightbox scroll lock (`body.style.overflow`)
  silently stops working.

## Admin

- The **Khách xác nhận** and **Lời chúc** tabs (`admin/sections/RSVPList.jsx`,
  `WishList.jsx`) were redesigned by Claude Design in 11/2026; source bundle in
  `handoff-admin/`. Their styles are the `rw-` classes at the end of `admin.css`.
  `admin.css` is kept **byte-identical** to the design file so a future redesign can
  simply be copied over it.
- The admin route also loads the guest site's `globals.css`. Its
  `-webkit-font-smoothing: antialiased` thins the admin text on macOS, so
  `admin/admin-isolation.css` resets it. Put any future admin-vs-guest CSS
  conflict fixes there, not in `admin.css`.
- Admin only offers what guests can see (checked 11/2026 by swapping every `site_text`
  value for a marker and looking at desktop/phone/landscape/tablet). Text keys that no
  component renders (`gate_prompt*`, `info_announce_en`, `rsvp_success_*`,
  `rsvp_dress_code*`, `groom_bio`) and `family_members.name_en` are no longer editable; the
  rows/columns stay in the DB. When a design change hides or drops a text or photo, remove it
  from `TextSettings.jsx` / `MediaManager.jsx` SECTIONS too.
- RSVP rows can be hidden (reversible) or deleted for good ("Xoá", confirm dialog), like wishes.
- Many text keys have **no row** in `site_config`; the guest page then shows the fallback written in the component
  (`siteText.x || '…'`). `TextSettings.jsx` mirrors those fallbacks in `DEFAULTS` (shown as placeholders) — update
  both together. `saveMultiple(updates, meta)` updates existing rows and inserts a row only for a missing key with
  non-empty text (before 2026-11-25 it only ran `update`, so edits to missing keys silently did nothing).
- The image framer's styles are `admin/image-framer.css` (`if-` classes), not
  `admin.css`.
- "Đã gọi" (BR-1, 11/2026) stores the call time in `rsvps.called_at` (null = not
  called; click again to clear). Guests cannot set it: the anon insert policy requires
  `called_at is null`. Its styles live in `sections/RSVPList.css`, not `admin.css`.

## Database

Tables: `site_config`, `family_members`, `timeline_events`, `rsvps`, `wishes`,
`admin_emails`, plus the `rsvp_summary` view.

- **RLS is on for all of them** (migration `20261110000000`). Guests (anon) may only
  INSERT into `rsvps`/`wishes` and SELECT the three content tables. Admin access is an
  allowlist: `public.is_admin()` checks the JWT email against `admin_emails`. It is
  **not** `auth.role() = 'authenticated'`. Self-signup was enabled until 2026-11-11
  (now disabled; there is exactly one admin account), so never rely on "logged in"
  alone. The Storage `media` write policies use `is_admin()` too (migration
  `20261111000100`); before that, any self-registered user could delete every photo.
- `rsvps.side` and `guest_count` are nullable since migration `20261117000000`. Until then they
  were still NOT NULL, so a main-site RSVP without a side or guest count failed silently (guests
  saw the thank-you card, the row was lost). `audience` is `'guest'` (main page), `'adult'` (`/thiep-moi`) or `'adult2'` (`/kinh-moi`).
  `rsvp_summary` groups adult rows as side `'adult'` (each attending row = 1 guest) and has a
  `declined` column.
- `rsvps` keeps its original columns (`guest_count` is an **integer**). "Trên 10 người"
  is stored as `guest_count = 10` plus `guests_over_10 = true`. The form's "Ghi chú"
  field reuses the existing `message` column.
- **Anti-spam** (migration `20261111000400`): a BEFORE INSERT trigger
  `guard_guest_submit()` on `rsvps`/`wishes` limits each IP (`cf-connecting-ip`, stored as
  md5 in `submit_log`, kept 1 day) to 6 per 10 min / 20 per day per table, and everyone to
  30 per minute per table; it silently drops a duplicate sent within 10 min. Over the limit
  it raises `rate_limited` (P0001) and `RSVP.jsx` shows a "try again later" notice instead
  of the thank-you card. Admins are exempt. Bulk-testing inserts trips it — clear
  `submit_log` afterwards. Since migration `20261118000400` (after a spam test on production),
  `guest_throttle()` also limits **edits** through the save rpcs (30 per IP / 10 min, 120/min
  site-wide → `rate_limited`) and `rsvp_phone_taken` lookups (40 per IP / 10 min, then it always
  answers false; the unique index still blocks the save). `phone_e164` must match `^\+[0-9]{8,15}$`.
  The `/adult` CSV export prefixes cells starting with `= + - @` with `'` (formula injection).
- **Guests edit instead of re-adding** (migrations `20261118000100`, `20261118000200`, helper
  `lib/editToken.js`): the browser keeps a random `edit_token` — main RSVP in
  `localStorage['hm-rsvp']`, wishes in **cookie** `hm_wish`, `/adult` in `localStorage['hm-adult-rsvp']`
  — and writes only through the security-definer rpcs `guest_rsvp_save` / `wish_save` /
  `adult_rsvp_save` (update the row with that token, else insert; `updated_at` marks edits). Anon
  cannot insert a row with `edit_token` set directly. On return the form is prefilled and the button
  reads "Cập nhật…". **`phone_e164` is unique among `audience = 'guest'` rows**
  (`rsvps_guest_phone_uq`): the form asks `rsvp_phone_taken` as the number is typed and shows
  "Số điện thoại này đã được xác nhận tham dự"; the save rpc raises `phone_taken` (P0001).
- Never call `.insert(...).select()` from the guest site — anon has no SELECT grant,
  so Supabase returns an RLS error even though the row was written.

Migrations live in `supabase/migrations/`.
