# Cake Studios Client Portal setup

The portal needs a Supabase project before accounts and tickets can work. Supabase handles password storage; Cloudflare Pages continues hosting the site.

## 1. Create the database
1. Create a project at https://supabase.com/dashboard (use an account controlled by you/your guardian).
2. Open SQL Editor → New query.
3. Paste and run the full contents of supabase/schema.sql.

The schema enables Row Level Security. Customers can only read their own tickets; staff permissions are checked in the database.

## 2. Connect the website
1. In Supabase, open Project Settings → API.
2. Copy the Project URL and the publishable key (or legacy anon public key).
3. Replace the placeholders in portal-config.js and commit the file.

Only the publishable/anon key belongs in browser code. Never put a service-role or secret key in this repository.

## 3. Configure email authentication
1. Open Authentication → URL Configuration.
2. Set Site URL to https://cakestudios.pages.dev.
3. Add https://cakestudios.pages.dev/portal.html to allowed redirect URLs.
4. Keep email confirmation enabled. Configure an SMTP provider for reliable verification and password-reset delivery; Supabase's default email service is limited.

## 4. Make your account a staff account
1. Register at https://cakestudios.pages.dev/portal.html and verify your email.
2. In Authentication → Users, copy your user's UUID.
3. Run this in SQL Editor, replacing the UUID:

    insert into public.staff_members (user_id)
    values ('YOUR-USER-UUID-HERE')
    on conflict (user_id) do nothing;

Only add trusted staff accounts.

## 5. Test
Create a test customer account, submit a ticket, then verify a second customer cannot see it. Add your own UUID to staff_members and confirm the staff inbox can see and reply.

The portal includes in-app replies. Email notifications for new replies are not configured yet; those can be added through a server-side email provider later. Never ask customers to send passwords or payment-card details in tickets.
