-- audiovibe studio: "Hesabı sil" (profil sayfası).
-- Supabase → SQL Editor'e yapıştırıp "Run" ile bir kez çalıştırılır.
-- Girişli kullanıcı yalnızca kendi hesabını siler. Projeleri ve çalışmaları da silinir
-- (workspaces.user_id → auth.users "on delete cascade"; burada ayrıca da siliniyor).

create or replace function public.delete_my_account()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
begin
  if me is null then
    raise exception 'not signed in';
  end if;
  delete from public.workspaces where user_id = me;
  delete from auth.users where id = me;
end;
$$;

revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;
