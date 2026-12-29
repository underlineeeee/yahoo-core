-- Yahoo! Core: exclusão da própria conta (botão "Excluir minha conta" em Meu Yahoo! Core).
-- Rode no Supabase: SQL Editor > New query > cole tudo > Run.
-- Depende das tabelas de supabase/respostas.sql.

create or replace function public.delete_my_account()
returns void
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  uid uuid := auth.uid();
begin
  if uid is null then
    raise exception 'not authenticated';
  end if;

  delete from public.votes     where user_id   = uid;
  delete from public.answers   where author_id = uid;
  delete from public.questions where author_id = uid;
  delete from public.profiles  where id        = uid;
  delete from auth.users       where id        = uid;
end $$;

revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;
