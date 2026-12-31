# DailyDose — Full MVP starter

This package upgrades the first prototype into a connected MVP structure with:
- Email sign-up / sign-in and unique usernames enforced by the database.
- One image post total per account per India (Asia/Kolkata) calendar day.
- Image posts held as **pending** until an admin approves them.
- Private image bucket and signed image URLs.
- Likes limited to one per user per post by a database primary key.
- Comments, post reports, admin moderation queue.
- Daily topics, top-10 leaderboard and next-topic proposals/voting.
- Guide and community rules built into the website.

## Important honest status
This is a deployable MVP codebase, not a fully audited commercial social network. It still needs live testing in your own Supabase project, legal/privacy pages tailored to your operation, production-grade image scanning, spam/rate limiting, appeals, account deletion, and monitoring. Do not invite the public until you have tested the security policies and moderation process.

The database rollover function calculates the previous day's leaderboard and selects the winning topic. You must schedule it daily. If it is not scheduled, daily leaderboard/topic rotation will not happen automatically.

## A. Create Supabase backend
1. Sign up at https://supabase.com/ and create a project. Keep your account credentials private.
2. In SQL Editor, run `schema.sql` once.
3. In Authentication → URL Configuration, after hosting, set Site URL and add your deployed URL to Redirect URLs.
4. Copy Project URL and anon/public key from Project Settings → API.
5. In `app.js`, replace `YOUR_SUPABASE_PROJECT_URL` and `YOUR_SUPABASE_ANON_KEY`.
6. Create your first account from the site. Confirm your email if email confirmation is enabled.
7. In Supabase SQL Editor, promote your own account:
   `update public.profiles set is_admin=true where username='YOUR_USERNAME';`
8. Add today's first topic in SQL Editor:
   `insert into public.daily_topics(challenge_date,topic,description) values ((now() at time zone 'Asia/Kolkata')::date,'A NEW PERSPECTIVE','Show something ordinary in an unexpected way.');`

## B. Schedule daily automation
Supabase Dashboard → Integrations / Extensions: enable `pg_cron` (if available on your plan/project).
Supabase SQL Editor, run:
```sql
select cron.schedule(
 'dailydose-daily-close',
 '35 18 * * *',
 $$select public.close_daily_cycle((now() at time zone 'Asia/Kolkata')::date - 1);$$
);
```
Supabase pg_cron uses UTC by default: 18:35 UTC is 00:05 in India. Verify your project's cron timezone before relying on this schedule. Check jobs with `select * from cron.job;` and run a manual test:
`select public.close_daily_cycle((now() at time zone 'Asia/Kolkata')::date - 1);`
Do not repeatedly run the same date after new votes unless you intentionally want to recalculate. The close function is designed to be rerunnable for leaderboard rows, but the topic insert will not overwrite a topic already set.

## C. Publish on GitHub Pages for free
1. Sign in/create an account at https://github.com/.
2. Create a public repository, e.g. `dailydose`.
3. Upload `index.html`, `style.css`, `app.js`. You can also upload `schema.sql` and this README, but never upload passwords or secret keys.
4. Open repository Settings → Pages.
5. Under Build and deployment, choose Deploy from a branch; select `main` and `/ (root)`, then Save.
6. Wait for the published URL, usually `https://YOUR-USERNAME.github.io/dailydose/`.
7. Add this exact URL to Supabase Authentication URL Configuration.
8. Open the site and test account signup, email confirmation, post, moderation, likes, comments, voting and daily limit.

## D. Admin controls
- Admin page appears only for accounts with `profiles.is_admin=true`.
- Promote your account using the SQL command above.
- Approve/reject pending posts and resolve reports from Admin.
- Set today's topic from the Admin page.
- Top 10 are not manually assigned; the daily close function computes them from approved challenge posts.
- Never expose Supabase `service_role` key in `app.js`, GitHub, screenshots or messages. The anon key is public by design and relies on RLS.

## E. Safety and operational checklist before public launch
- Add a trusted human moderation rota and publish clear community rules.
- Review every new image before public visibility. This MVP uses pending-by-default moderation.
- Images are stored in a private bucket; signed URLs expire after one hour. Avoid using the public bucket setting.
- Client-side file checks are convenience only; server-side MIME validation, image re-encoding and malware scanning are still recommended.
- Add CAPTCHA / anti-bot signup, rate limits and abuse monitoring.
- Add account deletion and data export workflows, including image deletion.
- Decide how to handle copyright complaints, appeals and repeat offenders.
- Add a privacy policy and terms of service suitable for your jurisdiction and audience.
- Be especially careful with images of minors and personal information.
- Free-tier quotas, pauses, storage limits and bandwidth limits can change; check provider dashboards.

## Rules implemented
- One image post per user per IST calendar day (database unique index). A community post uses the same daily allowance as a challenge post.
- One like per user per post (primary key); a user can like many posts.
- Only approved daily challenge posts count for the top 10.
- Comments do not affect leaderboard rank.
- Each top-10 user from yesterday can submit one topic proposal today for tomorrow's challenge.
- Every signed-in active user can vote once for tomorrow's challenge.
- Topic vote ties are resolved by earliest proposal timestamp, then proposal ID.
- Post edits/deletion are intentionally unavailable in the user interface after posting.
