-- audiovibe studio: workspaces tablosuna boyut ve adet sınırı (güvenlik taraması, 13 Aralık 2026).
-- Supabase → SQL Editor'e yapıştırıp "Run" ile bir kez çalıştırılır.
-- Sınırsız büyük ya da sınırsız sayıda satır veritabanını (ücretsiz planda 500 MB) doldurup
-- herkesin kaydını durdurabilirdi. Bugünkü bir proje ~30-100 KB; sınırlar bunun çok üstünde.
-- "not valid": var olan satırlar denetlenmez, yalnız bundan sonraki yazmalar.

alter table public.workspaces drop constraint if exists workspaces_data_size;
alter table public.workspaces add constraint workspaces_data_size
  check (octet_length(data::text) <= 2000000) not valid;

alter table public.workspaces drop constraint if exists workspaces_id_length;
alter table public.workspaces add constraint workspaces_id_length
  check (char_length(id) <= 64) not valid;

-- Kişi başına en çok 300 proje/çalışma. Var olan bir projeyi kaydetmek (upsert) sayılmaz.
create or replace function public.workspaces_row_limit()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if exists (select 1 from public.workspaces where id = new.id) then
    return new;
  end if;
  if (select count(*) from public.workspaces where user_id = new.user_id) >= 300 then
    raise exception 'workspace limit reached' using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

drop trigger if exists workspaces_row_limit on public.workspaces;
create trigger workspaces_row_limit
  before insert on public.workspaces
  for each row execute function public.workspaces_row_limit();
