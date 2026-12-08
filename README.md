# Riaya Care · رعاية — elder-care PWA

Arabic RTL progressive web app for older people and their families: medication and appointment reminders, caregiver linking, SOS with live location, memory games and an admin dashboard. Supabase (Postgres) backend with row-level security and scheduled reminders.

![Riaya Care · رعاية — elder-care PWA preview](docs/preview.png)

**Live:** https://riaya-care.vercel.app

## What it does

- Three roles: patient, caregiver and admin, linked with a six-digit code
- Medication schedules, daily dose log and reminders (pg_cron)
- Doctor appointments, emergency numbers and an SOS button with live location
- Memory games, family photos, large type and speech reading
- Admin dashboard with user management and an activity log

## Stack

`HTML/CSS/JavaScript` · `PWA + service worker` · `Supabase (Postgres, RLS, pg_cron)`

## بالعربي

- تطبيق PWA عربي لكبار السن: تذكير أدوية ومواعيد، ربط مقدم الرعاية بكود، SOS بموقع لحظي، ألعاب ذاكرة، ولوحة إدارة.
- الـbackend على Supabase مع RLS وpg_cron للتذكيرات.

## Notes

The sign-in screen has one-click demo accounts for each role.
