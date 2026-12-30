-- 2026-12-30 · Tấm thiệp bố mẹ thứ hai (/kinh-moi): cùng trang với /thiep-moi, khác ngày, giờ, nơi.
--
-- Chỉ THÊM, không sửa dòng nào đang có và không đụng hàm adult_rsvp_save của /thiep-moi:
--  1. rsvps.audience nhận thêm 'adult2' → danh sách khách của hai buổi tách nhau.
--  2. rpc adult2_rsvp_save: như adult_rsvp_save (20261118000400), chỉ khác audience.
--  3. view rsvp_summary: nhóm riêng 'adult2' (mỗi lượt tham dự = 1 khách).
--  4. Khoá chữ `adult2_…` để TRỐNG: chủ thiệp điền trong admin. Trống → trang ghi "đang cập nhật",
--     không lùi về thông tin của buổi kia.
-- Chạy TRƯỚC khi deploy code.

begin;

alter table public.rsvps drop constraint if exists rsvps_audience_chk;
alter table public.rsvps add constraint rsvps_audience_chk check (audience in ('guest', 'adult', 'adult2'));

create or replace function public.adult2_rsvp_save(
  p_token uuid, p_name text, p_attending boolean, p_message text
) returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_name text := btrim(coalesce(p_name, ''));
  v_msg  text := nullif(btrim(coalesce(p_message, '')), '');
begin
  if p_token is null or v_name = '' or p_attending is null then
    raise exception 'invalid' using errcode = '22023';
  end if;
  if exists (select 1 from public.rsvps where edit_token = p_token and audience = 'adult2') then
    if not public.guest_throttle('rsvps_edit', 30, 120) then
      raise exception 'rate_limited' using errcode = 'P0001';
    end if;
    update public.rsvps
       set name = v_name, attending = p_attending, message = v_msg, updated_at = now()
     where edit_token = p_token and audience = 'adult2';
    return;
  end if;
  insert into public.rsvps (name, attending, audience, message, edit_token)
  values (v_name, p_attending, 'adult2', v_msg, p_token);
exception when unique_violation then
  raise exception 'invalid' using errcode = '22023';
end;
$$;

revoke all on function public.adult2_rsvp_save(uuid, text, boolean, text) from public;
grant execute on function public.adult2_rsvp_save(uuid, text, boolean, text) to anon, authenticated;

-- Cùng cột, cùng kiểu với bản 20261117000000 → create or replace giữ nguyên quyền đọc
create or replace view public.rsvp_summary
with (security_invoker = true) as
select
  case when audience in ('adult', 'adult2') then audience else coalesce(side, 'unknown') end as side, -- groom | bride | unknown | adult | adult2
  count(*) filter (where attending)                                            as responses,
  coalesce(sum(case when audience in ('adult', 'adult2') then 1 else guest_count end)
           filter (where attending), 0)                                        as guests,
  count(*) filter (where attending and guests_over_10)                         as over_10,
  count(*) filter (where attending and guest_count is null and audience = 'guest') as no_guests,
  count(*) filter (where not attending)                                        as declined
from public.rsvps
where not hidden
group by 1;

insert into public.site_config (key, value, section, label, updated_at) values
  ('adult2_date',          '', 'adult', 'Ngày (thiệp bố mẹ 2)',               now()),
  ('adult2_party_time',    '', 'adult', 'Giờ (thiệp bố mẹ 2)',                now()),
  ('adult2_venue_title',   '', 'adult', 'Nơi tổ chức (thiệp bố mẹ 2)',        now()),
  ('adult2_venue_hall',    '', 'adult', 'Phòng tiệc (thiệp bố mẹ 2)',         now()),
  ('adult2_venue_address', '', 'adult', 'Địa chỉ (thiệp bố mẹ 2)',            now()),
  ('adult2_map_url',       '', 'adult', 'Link bản đồ (thiệp bố mẹ 2)',        now()),
  ('share_adult2_image',   '', 'adult', 'Ảnh xem trước khi gửi link thiệp bố mẹ 2', now())
on conflict (key) do nothing;

commit;
