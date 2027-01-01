-- DAILYDOSE DATABASE — run once in Supabase SQL Editor.
-- This schema uses Asia/Kolkata calendar days. Enable RLS; do not expose service_role keys.

create extension if not exists pgcrypto;
create table if not exists public.profiles(
 id uuid primary key references auth.users(id) on delete cascade,
 username text not null check(username ~ '^[A-Za-z0-9_]{3,20}$'),
 is_admin boolean not null default false,
 is_banned boolean not null default false,
 created_at timestamptz not null default now()
);
create unique index if not exists profiles_username_ci on public.profiles(lower(username));

-- Create profile automatically from signup metadata; username uniqueness is database-enforced.
create or replace function public.handle_new_user() returns trigger language plpgsql security definer set search_path=public as $$
declare uname text;
begin
 uname := coalesce(new.raw_user_meta_data->>'username','');
 if uname !~ '^[A-Za-z0-9_]{3,20}$' then raise exception 'Username must be 3-20 letters, numbers or underscores'; end if;
 insert into public.profiles(id,username) values(new.id,uname);
 return new;
end $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users for each row execute procedure public.handle_new_user();
revoke all on function public.handle_new_user() from public, anon, authenticated;

create table if not exists public.daily_topics(
 id bigint generated always as identity primary key,
 challenge_date date not null unique,
 topic text not null check(char_length(topic) between 2 and 80),
 description text not null default '',
 created_at timestamptz not null default now()
);
create table if not exists public.posts(
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references public.profiles(id) on delete cascade,
 image_path text not null,
 storage_path text not null unique,
 challenge_date date not null default ((now() at time zone 'Asia/Kolkata')::date),
 caption text not null default '' check(char_length(caption)<=300),
 post_type text not null check(post_type in ('challenge','community')),
 status text not null default 'pending' check(status in ('pending','approved','rejected','removed')),
 created_at timestamptz not null default now(),
 moderated_at timestamptz,
 moderated_by uuid references public.profiles(id)
);
-- One image post total per account per Indian calendar day, regardless of post type/status.
create unique index if not exists one_image_per_user_per_ist_day
on public.posts(user_id, ((created_at at time zone 'Asia/Kolkata')::date));

create table if not exists public.likes(
 post_id uuid not null references public.posts(id) on delete cascade,
 user_id uuid not null references public.profiles(id) on delete cascade,
 created_at timestamptz not null default now(),
 primary key(post_id,user_id)
);
create table if not exists public.comments(
 id uuid primary key default gen_random_uuid(),
 post_id uuid not null references public.posts(id) on delete cascade,
 user_id uuid not null references public.profiles(id) on delete cascade,
 body text not null check(char_length(body) between 1 and 250),
 created_at timestamptz not null default now()
);
create table if not exists public.topic_proposals(
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references public.profiles(id) on delete cascade,
 topic text not null check(char_length(topic) between 2 and 60),
 vote_date date not null,
 challenge_date date not null,
 created_at timestamptz not null default now(),
 unique(user_id,vote_date),
 check(challenge_date=vote_date+1)
);
create table if not exists public.votes(
 user_id uuid not null references public.profiles(id) on delete cascade,
 proposal_id uuid not null references public.topic_proposals(id) on delete cascade,
 vote_date date not null,
 created_at timestamptz not null default now(),
 primary key(user_id,vote_date)
);
create table if not exists public.daily_leaderboard(
 rank_date date not null,
 rank integer not null check(rank between 1 and 10),
 user_id uuid not null references public.profiles(id) on delete cascade,
 username text not null,
 points integer not null default 0,
 post_id uuid references public.posts(id) on delete set null,
 likes_count integer not null default 0,
 primary key(rank_date,rank),
 unique(rank_date,user_id)
);
create table if not exists public.daily_top10(
 rank_date date not null,
 rank integer not null check(rank between 1 and 10),
 user_id uuid not null references public.profiles(id) on delete cascade,
 primary key(rank_date,rank),
 unique(rank_date,user_id)
);
create table if not exists public.reports(
 id uuid primary key default gen_random_uuid(),
 post_id uuid not null references public.posts(id) on delete cascade,
 reporter_id uuid not null references public.profiles(id) on delete cascade,
 reason text not null check(char_length(reason) between 3 and 300),
 status text not null default 'open' check(status in ('open','resolved','dismissed')),
 created_at timestamptz not null default now(),
 resolved_at timestamptz,
 resolved_by uuid references public.profiles(id),
 unique(post_id,reporter_id)
);

-- RLS helper: user is admin. Security definer avoids recursive profile policy evaluation.
create or replace function public.is_admin() returns boolean language sql stable security definer set search_path=public as $$
 select exists(select 1 from public.profiles where id=auth.uid() and is_admin=true and is_banned=false)
$$;
create or replace function public.is_active_user() returns boolean language sql stable security definer set search_path=public as $
 select exists(select 1 from public.profiles where id=auth.uid() and is_banned=false)
$;
revoke all on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated;
revoke all on function public.is_active_user() from public, anon;
grant execute on function public.is_active_user() to authenticated;

alter table public.profiles enable row level security;
alter table public.daily_topics enable row level security;
alter table public.posts enable row level security;
alter table public.likes enable row level security;
alter table public.comments enable row level security;
alter table public.topic_proposals enable row level security;
alter table public.votes enable row level security;
alter table public.daily_leaderboard enable row level security;
alter table public.daily_top10 enable row level security;
alter table public.reports enable row level security;

-- Profiles are public for creator attribution; only owner/admin can update.
create policy profiles_read on public.profiles for select using(true);
create policy profiles_insert_self on public.profiles for insert to authenticated with check(id=auth.uid());
-- Users cannot update role/ban flags themselves. Only admins can change profiles.
create policy profiles_update_admin_only on public.profiles for update to authenticated using(public.is_admin()) with check(public.is_admin());
create policy topics_read on public.daily_topics for select using(true);
create policy topics_admin_all on public.daily_topics for all to authenticated using(public.is_admin()) with check(public.is_admin());

-- Pending posts visible only to their owner and moderators; approved posts are public.
create policy posts_read_approved_or_owner_admin on public.posts for select using(status='approved' or user_id=auth.uid() or public.is_admin());
create policy posts_insert_self on public.posts for insert to authenticated with check(user_id=auth.uid() and public.is_active_user() and status='pending');
create policy posts_admin_update on public.posts for update to authenticated using(public.is_admin()) with check(public.is_admin());
create policy likes_read on public.likes for select using(true);
create policy likes_insert_self on public.likes for insert to authenticated with check(user_id=auth.uid() and public.is_active_user() and exists(select 1 from public.posts p where p.id=post_id and p.status='approved' and p.user_id<>auth.uid()));
create policy likes_delete_self on public.likes for delete to authenticated using(user_id=auth.uid());
create policy comments_read on public.comments for select using(exists(select 1 from public.posts p where p.id=post_id and p.status='approved'));
create policy comments_insert_self on public.comments for insert to authenticated with check(user_id=auth.uid() and public.is_active_user() and exists(select 1 from public.posts p where p.id=post_id and p.status='approved'));
create policy proposals_read on public.topic_proposals for select using(true);
create policy proposals_insert_eligible on public.topic_proposals for insert to authenticated with check(
 user_id=auth.uid() and public.is_active_user() and vote_date=(now() at time zone 'Asia/Kolkata')::date
 and challenge_date=vote_date+1
 and exists(select 1 from public.daily_top10 t where t.rank_date=vote_date-1 and t.user_id=auth.uid())
);
create policy votes_read on public.votes for select using(true);
create policy votes_insert_self_once on public.votes for insert to authenticated with check(
 user_id=auth.uid() and public.is_active_user()
 and vote_date=(now() at time zone 'Asia/Kolkata')::date
 and exists(select 1 from public.topic_proposals p where p.id=proposal_id and p.challenge_date=votes.vote_date+1 and p.user_id<>auth.uid())
);
create policy leaderboard_read on public.daily_leaderboard for select using(true);
create policy top10_read on public.daily_top10 for select using(true);
create policy reports_insert_self on public.reports for insert to authenticated with check(reporter_id=auth.uid() and public.is_active_user());
create policy reports_admin_read on public.reports for select to authenticated using(public.is_admin());
create policy reports_admin_update on public.reports for update to authenticated using(public.is_admin()) with check(public.is_admin());

-- Private storage bucket. Image paths must begin with the authenticated user's UUID.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('post-images','post-images',false,5242880,array['image/jpeg','image/png','image/webp'])
on conflict(id) do update set public=false,file_size_limit=5242880,allowed_mime_types=array['image/jpeg','image/png','image/webp'];
create policy storage_upload_own_folder on storage.objects for insert to authenticated with check(bucket_id='post-images' and (storage.foldername(name))[1]=auth.uid()::text and public.is_active_user());
create policy storage_read_approved_images on storage.objects for select to authenticated using(
 bucket_id='post-images' and (
  exists(select 1 from public.posts p where p.storage_path=name and p.status='approved')
  or exists(select 1 from public.posts p where p.storage_path=name and p.user_id=auth.uid())
  or public.is_admin()
 )
);
create policy storage_admin_delete on storage.objects for delete to authenticated using(bucket_id='post-images' and public.is_admin());

-- Daily close/rollover: call once shortly after midnight IST with p_closed_date = yesterday.
-- It ranks APPROVED challenge posts by likes, stores top 10, and selects the next day's topic
-- from proposals/votes cast on p_closed_date. Ties break by earliest post then UUID.
create or replace function public.close_daily_cycle(p_closed_date date)
returns void language plpgsql security definer set search_path=public as $$
declare winner_topic text; winner_desc text;
begin
 delete from public.daily_leaderboard where rank_date=p_closed_date;
 delete from public.daily_top10 where rank_date=p_closed_date;
 insert into public.daily_leaderboard(rank_date,rank,user_id,username,points,post_id,likes_count)
 select p_closed_date, ranked.rn, ranked.user_id, ranked.username, ranked.like_count, ranked.post_id, ranked.like_count
 from (
  select p.user_id,pr.username,p.id post_id,count(l.user_id)::int like_count,
   row_number() over(order by count(l.user_id) desc,p.created_at asc,p.user_id asc) rn
  from public.posts p join public.profiles pr on pr.id=p.user_id left join public.likes l on l.post_id=p.id
  where p.status='approved' and p.post_type='challenge'
   and (p.created_at at time zone 'Asia/Kolkata')::date=p_closed_date
  group by p.user_id,pr.username,p.id
 ) ranked where ranked.rn<=10;
 insert into public.daily_top10(rank_date,rank,user_id)
 select rank_date,rank,user_id from public.daily_leaderboard where rank_date=p_closed_date;
 select tp.topic, '' into winner_topic,winner_desc
 from public.topic_proposals tp
 left join public.votes v on v.proposal_id=tp.id and v.vote_date=p_closed_date
 where tp.vote_date=p_closed_date and tp.challenge_date=p_closed_date+1
 group by tp.id,tp.topic,tp.created_at
 order by count(v.user_id) desc,tp.created_at asc,tp.id asc limit 1;
 if winner_topic is not null then
  insert into public.daily_topics(challenge_date,topic,description)
  values(p_closed_date+1,winner_topic,winner_desc)
  on conflict(challenge_date) do nothing;
 end if;
end $$;
revoke all on function public.close_daily_cycle(date) from public,anon,authenticated;
-- Schedule the daily rollover at 00:05 India time (18:35 UTC).
create extension if not exists pg_cron with schema pg_catalog;
do $
begin
 if not exists (select 1 from cron.job where jobname='dailydose-daily-close') then
  perform cron.schedule('dailydose-daily-close','35 18 * * *',
   'select public.close_daily_cycle((now() at time zone ''Asia/Kolkata'')::date - 1);');
 end if;
end $;
-- Only the database owner / scheduled job should run the rollover function.

-- Bootstrap first topic manually after deployment:
-- insert into public.daily_topics(challenge_date,topic,description)
-- values((now() at time zone 'Asia/Kolkata')::date,'A NEW PERSPECTIVE','Show us something ordinary in an unexpected way.');

-- After creating your account, promote YOUR account to admin from SQL editor:
-- update public.profiles set is_admin=true where username='YOUR_EXACT_USERNAME';
