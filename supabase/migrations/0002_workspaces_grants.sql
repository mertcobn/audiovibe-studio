-- Girişli kullanıcıya tabloyu kullanma izni. Yeni Supabase projeleri bunu kendiliğinden vermiyor.
-- Hangi satırları görebileceğini yine 0001'deki kurallar (RLS) belirler: yalnızca kendi satırları.
grant select, insert, update, delete on table public.workspaces to authenticated;
revoke all on table public.workspaces from anon;
