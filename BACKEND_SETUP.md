# Univexa Backend Setup & Operations Guide

Univexa uses a modular **Express + TypeScript** API server (`server.ts` and `server/`) backed by **Supabase PostgreSQL**, **Supabase Auth**, **Supabase Storage**, **Supabase Realtime**, and the **Google Gemini API** (`@google/genai`).

---

## 1. Environment Variables

Copy `.env.example` to `.env` (or configure secrets in your hosting dashboard). Never prefix server-only secrets with `VITE_`.

| Variable | Scope | Description |
| :--- | :--- | :--- |
| `VITE_SUPABASE_URL` | Client + Server | Your Supabase project URL (`https://<ref>.supabase.co`) |
| `VITE_SUPABASE_ANON_KEY` | Client + Server | Supabase publishable / anon key |
| `SUPABASE_URL` | Server only | Same Supabase project URL |
| `SUPABASE_ANON_KEY` | Server only | Supabase publishable / anon key |
| `SUPABASE_SERVICE_ROLE_KEY` | Server only | Supabase service-role key (never expose to browser) |
| `GEMINI_API_KEY` | Server only | Google Gemini API key for CareerPilot AI |
| `ADMIN_BOOTSTRAP_EMAIL` | Server only | Super Admin email for first-time `/api/auth/admin-bootstrap` |
| `ADMIN_BOOTSTRAP_PASSWORD` | Server only | Super Admin password (min 8 chars + special char) |
| `APP_URL` | Server only | Deployed origin URL (for CORS & OAuth reference) |
| `PORT` | Server only | Server port (defaults to `3000`) |

---

## 2. Database & Storage Migrations (Supabase SQL Editor)

Execute the SQL migration scripts in order inside your **Supabase Dashboard -> SQL Editor**:

1. `supabase/migrations/001_initial_schema.sql`
   - Creates normalized tables, foreign keys, search indexes, updated-at triggers, auth signup trigger, and Realtime publication entries across:
     - **Auth & Institutions**: `profiles`, `colleges`, `college_verification_requests`, `college_memberships`, `student_profiles`, `staff_profiles`, `authorized_students`, `authorized_staff`, `student_skills`, `career_goals`
     - **Study Materials**: `study_materials`, `material_bookmarks`, `material_downloads`
     - **Community**: `community_groups`, `community_members`, `community_join_requests`, `community_posts`, `community_comments`, `community_post_likes`, `community_reports`
     - **Projects & Teams**: `projects`, `project_members`, `project_join_requests`
     - **Events & Placements**: `events`, `event_registrations`, `placements`, `placement_applications`
     - **Faculty & Moderation**: `class_student_records`, `mentor_notes`, `college_announcements`, `suspicious_opportunities`, `platform_settings`, `notifications`, `audit_logs`, `contact_inquiries`
     - **CareerPilot AI**: `career_pilot_sessions`, `career_pilot_messages`

2. `supabase/migrations/002_rls_and_functions.sql`
   - Enables Row Level Security (`RLS`) across all tables and installs helper functions (`is_admin()`, `user_college_ids()`, `is_college_admin()`, `is_staff_in_college()`, `is_active_account()`).

3. `supabase/migrations/003_storage_buckets.sql`
   - Provisions three Supabase Storage buckets and access policies:
     - `study-materials` (private — PDF/DOC/DOCX/PPT/PPTX via signed upload/download URLs)
     - `community-uploads` (public read, authenticated signed upload for post attachments)
     - `event-images` (public read, authenticated signed upload for event/hackathon banners)

---

## 3. Supabase Authentication & Google OAuth Setup

1. In **Supabase Dashboard -> Authentication -> URL Configuration**:
   - Set **Site URL** to your active application URL (e.g., `http://localhost:3000` locally or your production URL).
   - Add your local and production origins (including `/**` wildcard) under **Redirect URLs**.
2. In **Authentication -> Providers -> Google**:
   - Enable Google OAuth and configure your Google Cloud OAuth Client ID & Secret with the Supabase callback URL (`https://<project-ref>.supabase.co/auth/v1/callback`).
3. **Admin First-Time Bootstrap**:
   - Configure `ADMIN_BOOTSTRAP_EMAIL` and `ADMIN_BOOTSTRAP_PASSWORD` in server secrets.
   - Sign in on the **Admin Panel** login screen; if the account is not yet in Supabase Auth, `POST /api/auth/admin-bootstrap` automatically provisions and verifies the `admin` role in `profiles`.

---

## 4. API Route Overview

All API endpoints are mounted under `/api` in `server.ts`:

- **Public (`/api/public`)**: `GET /health`, `GET /colleges`, `GET /settings`, `POST /contact`, `POST /suspicious-opportunities`
- **Auth (`/api/auth`)**: `GET /me`, `GET /bootstrap`, `POST /admin-bootstrap`, `POST /complete-onboarding`
- **Student (`/api/student`)**: `PUT /profile`, `POST /skills`, `DELETE /skills/:id`, `POST /goals`, `DELETE /goals/:id`
- **College (`/api/college`)**: `PUT /profile`, `GET/POST/PATCH /authorized-staff`, `POST /authorized-staff/import`, `GET/POST/PATCH /authorized-students`, `POST /authorized-students/import`, `POST /announcements`
- **Staff (`/api/staff`)**: `PUT /profile`, `GET /students`, `POST /class-records`, `POST /mentor-notes`
- **Study Materials (`/api/materials`)**: `GET /`, `POST /upload-url`, `POST /`, `POST /:id/approve`, `DELETE /:id`, `POST /:id/bookmark`, `POST /:id/download-url`
- **Community (`/api/community`)**: `POST /groups`, `DELETE /groups/:id`, `POST /groups/:id/leave`, `POST /groups/:id/requests`, `PATCH /groups/:id/requests/:requestId`, `POST /posts/upload-url`, `POST /posts`, `POST /posts/:id/like`, `POST /posts/:id/share`, `POST /posts/:id/comments`, `POST /reports`
- **Projects (`/api/projects`)**: `GET /`, `POST /`, `PATCH /:id`, `DELETE /:id`, `POST /:id/complete`, `POST /:id/requests`, `PATCH /:id/requests/:requestId`
- **Events (`/api/events`)**: `GET /`, `POST /upload-url`, `POST /`, `PATCH /:id`, `POST /:id/register`
- **Placements (`/api/placements`)**: `GET /`, `POST /`, `POST /:id/apply`
- **Notifications (`/api/notifications`)**: `POST /:id/read`, `POST /read-all`, `DELETE /`
- **Admin (`/api/admin`)**: `POST /colleges`, `POST /colleges/import`, `PATCH /colleges/:id/status`, `PATCH /users/:id`, `PATCH /reports/:id`, `PATCH /suspicious-opportunities/:id`, `PATCH /settings`
- **CareerPilot AI (`/api`)**: `POST /career-chat`, `POST /extract-resume`, `POST /career/resume-improve`, `GET/PUT /career/session`

---

## 5. Security Checklist

- `SUPABASE_SERVICE_ROLE_KEY`, `GEMINI_API_KEY`, and `ADMIN_BOOTSTRAP_PASSWORD` exist exclusively on the Express backend (`process.env`).
- Every protected route validates Supabase JWTs via `authenticate` middleware (`server/middleware/authenticate.ts`) and verifies role & college isolation server-side.
- Study materials live in a private Supabase Storage bucket and are issued short-lived signed download URLs only for approved resources (or owner/staff/college/admin).
- Helmet headers, CORS checks, Zod payload validation, and tiered rate limiters (`apiRateLimiter`, `authRateLimiter`, `aiRateLimiter`) are active on `/api`.

---

## 6. Local Run & Production Build

```bash
npm install
npm run dev      # Starts Express + Vite SSR middleware on http://localhost:3000
npm run lint     # Runs TypeScript type-checking (tsc --noEmit)
npm run build    # Builds Vite frontend bundle into dist/
```
