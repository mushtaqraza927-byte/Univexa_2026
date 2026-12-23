# Univexa 2026

**Connect. Collaborate. Create.**

Univexa is a full-stack, multi-college student management and career development platform uniting **Students**, **Faculty Staff**, **Colleges**, and **Platform Administrators** in a single verified academic ecosystem.

- **Production Frontend:** https://univexa-2026-two.vercel.app
- **Production API:** https://univexa-2026.onrender.com

---

## Table of Contents

1. [Overview](#overview)
2. [Key Features](#key-features)
3. [Security & Authorization Model](#security--authorization-model)
4. [Tech Stack](#tech-stack)
5. [Project Structure](#project-structure)
6. [API Overview](#api-overview)
7. [Getting Started](#getting-started)
8. [Environment Variables](#environment-variables)
9. [Deployment](#deployment)
10. [Scripts & Testing](#scripts--testing)
11. [Contact](#contact)

---

## Overview

Students, faculty, and college administrators frequently operate across disconnected tools for study notes, events, hackathons, project collaboration, placement drives, and career readiness. Univexa consolidates these workflows inside a role-based, institution-verified platform featuring:

- An **Intercollege Community** for cross-campus discussions, groups, and knowledge sharing
- **CareerPilot AI**, a server-side Gemini-powered career guidance and resume optimization studio
- Strict **institution verification** across College, Staff, and Student portals
- Both **Inter-College** and **Intra-College** scoping for events, hackathons, and placement drives

---

## Key Features

### Public Home & Explorer
- Dynamic orbital ecosystem showcase and live platform directory overview
- Browse public intercollege community activity and featured platform capabilities
- **Contact Us Inquiry Form** with optional institution verification document upload (PDF, JPG, or PNG up to 10 MB via signed private storage upload)
- Unified portal role selector (`Student`, `College`, `Staff`, and dedicated `Admin` portal)

### Role-Based Dashboards

#### Student Portal
- Profile management, technical skills, academic details, and career goals
- Access, bookmark, download, and contribute study materials
- Join intercollege communities, publish posts/comments, and preview/download shared images
- **Projects & Teams**: create projects, request to join teams, and browse **Registered Students** (strictly student accounts only)
- Discover and register for Inter-College and Intra-College events/hackathons with flyer lightbox preview and download
- Browse and apply to campus placement and internship opportunities
- Use **CareerPilot AI** for readiness tracking, skill-gap roadmaps, coaching chat, and resume improvement

#### Staff Portal
- **Students Class Wise** directory filtered strictly to the staff member's verified college (with section filtering)
- Upload and manage faculty-verified study materials
- Track individual student progress (attendance, assignments, CGPA, career readiness) and maintain private mentor notes
- Publish events, hackathons, and college-level announcements
- View aggregate class readiness insights inside CareerPilot

#### College Portal
- Maintain college profile, accreditation details, placement contact, and departments
- Manage **Authorized Staff** and **Authorized Student** allowlists (controls portal login access)
- Review and approve study materials and publish verified events, hackathons, and official announcements
- Track department-wise participation, hackathon capacity, and registrations

#### Admin Portal
- Review, approve, reject, or suspend institution verification requests
- **Interested College** tab: review Contact Us inquiries, preview/download private verification documents via short-lived signed URLs, update statuses, delete inquiries, and pre-fill college authorization
- View platform user directory with **read-only role badges** and **Suspend / Restore** account controls
- Moderate reported posts/comments/resources and review suspicious opportunity listings
- Monitor platform activity logs and configure system settings

### Cross-Cutting Experience
- **Appearance Setting (Dark Mode)** available inside Settings across all four portals (`localStorage`-persisted with pre-paint flash prevention)
- **Mobile-Responsive UI**, including responsive notification popovers and toast notifications
- **Image Preview & Download** lightbox across community posts and event/placement flyers

---

## Security & Authorization Model

- **Server-Side Authentication & RBAC:** Every protected `/api/*` route validates Supabase JWTs and checks user roles and account statuses server-side.
- **Public Self-Registration Disabled:** Accounts are provisioned and governed through authorized institutional workflows and the server-side admin bootstrap endpoint.
- **Strict College-Authorized Student Login:** Students can sign in (Email/Password or Google OAuth) only when their exact email is marked `Active` in their college's **Authorized Student Accounts** and their college name matches that institution. Non-authorized students are blocked and signed out immediately with `"You are not authorized by your institute."`
- **Immutable Roles from Admin UI:** Admin role-change controls are removed in both the UI and backend API (`PATCH /api/admin/users/:id` accepts account status changes only).
- **Clean Student Directories:** Non-student accounts (`staff`, `college`, `admin`, and internal accounts) are excluded from both **Registered Students** and **Students Class Wise**.
- **Database Protection:** Supabase PostgreSQL tables enforce Row Level Security (RLS) and parameterized queries; `SUPABASE_SERVICE_ROLE_KEY` and `GEMINI_API_KEY` remain strictly server-side.
- **Private Document Handling:** Verification documents are uploaded to and served from a private Supabase Storage bucket using short-lived signed URLs and strict path confinement under `inquiries/`.
- **API Hardening:** Helmet security headers, explicit CORS origin allowlists, Zod request validation, and route-level rate limiting.

---

## Tech Stack

| Layer | Technology |
| --- | --- |
| **Frontend** | React 19, TypeScript, Vite 8, Tailwind CSS v4, Lucide React, Motion |
| **Backend** | Node.js (>= 22.14), Express 4, TypeScript (`tsx`), Zod, Helmet, CORS, `express-rate-limit` |
| **Database & Auth** | Supabase (PostgreSQL, Row Level Security, Auth + Google OAuth, Storage, Realtime) |
| **AI Engine** | Google Gemini API (`@google/genai`, server-side only) |
| **Hosting** | Vercel (frontend) & Render (backend API) |

---

## Project Structure

```text
├── server.ts                         # Express + Vite development/production entry point
├── render.yaml                       # Render backend deployment blueprint
├── vercel.json                       # Vercel frontend SPA routing configuration
├── BACKEND_SETUP.md                  # Detailed Supabase SQL, OAuth & Storage setup guide
├── .env.example                      # Safe placeholder environment variables
├── supabase/
│   └── migrations/
│       ├── 001_initial_schema.sql
│       ├── 002_rls_and_functions.sql
│       ├── 003_storage_buckets.sql
│       ├── 004_security_and_auth_hardening.sql
│       ├── 005_inter_intra_college_scope.sql
│       └── 006_contact_inquiry_documents.sql
├── server/
│   ├── app.ts                        # Express app, Helmet, CORS, route mounting
│   ├── middleware/                   # Auth, role guards, Zod validation, rate limiter, errors
│   ├── routes/                       # Modular REST API routers (13 route modules)
│   ├── services/                     # Workspace bootstrap & data aggregation
│   └── utils/                        # Supabase Admin client, formatters, audit logging
├── src/
│   ├── App.tsx                       # Root routing, theme integration, toast stack
│   ├── main.tsx                      # React entry point & ThemeProvider
│   ├── index.css                     # Tailwind CSS v4 styles & dark mode tokens
│   ├── supabaseClient.js             # Public browser Supabase client
│   ├── context/                      # AppStateContext & ThemeContext
│   ├── lib/                          # apiClient.ts & directoryFilters.ts
│   ├── types/univexa.ts              # Shared TypeScript interfaces
│   └── components/                   # Auth, Home, CareerPilot, Community, Projects,
│                                     # Admin, Common UI, Layout & Role Dashboards
└── tests/
    └── api-and-auth.test.ts          # Node test suite for API & auth checks
```

---

## API Overview

| Prefix | Responsibility |
| --- | --- |
| `/api/public` | Health check, public directory, Contact Us submission & signed upload URLs |
| `/api/auth` | Session hydration, workspace bootstrap, onboarding & admin bootstrap |
| `/api/student` | Student profile, skills, and career goals |
| `/api/staff` | Class-wise student records and private mentor notes |
| `/api/college` | Institution profile, authorized staff/student allowlists, bulk authorization |
| `/api/admin` | College approvals, inquiries & signed docs, user status, moderation, audit logs |
| `/api/materials` | Study materials upload, approval, bookmarks, and downloads |
| `/api/community` | Communities, join requests, posts, likes, comments, and reports |
| `/api/projects` | Project listings, updates, join requests, and team membership |
| `/api/events` | Events & hackathons CRUD and registrations (`Inter-College` / `Intra-College`) |
| `/api/placements` | Placement/internship drives and student applications |
| `/api/notifications` | User notifications and college announcements |
| `/api/career` | Server-side Gemini CareerPilot chat, resume extraction, and improvement |

---

## Getting Started

### Prerequisites
- **Node.js** `>= 22.14.0`
- **npm**
- A **Supabase** project (PostgreSQL, Auth, and Storage enabled)
- A **Google Gemini API key** (for CareerPilot AI features)

### Setup Steps

1. **Install dependencies**
   ```bash
   npm install
   ```

2. **Configure environment variables**
   ```bash
   cp .env.example .env
   ```
   Populate the values in `.env` (see [Environment Variables](#environment-variables) below). Never commit `.env` or real secrets to version control.

3. **Run Supabase database & storage migrations**
   Execute the SQL files in `supabase/migrations/` in numerical order (`001` through `006`) inside the **Supabase SQL Editor**:
   1. `001_initial_schema.sql`
   2. `002_rls_and_functions.sql`
   3. `003_storage_buckets.sql`
   4. `004_security_and_auth_hardening.sql`
   5. `005_inter_intra_college_scope.sql`
   6. `006_contact_inquiry_documents.sql`

   See [`BACKEND_SETUP.md`](./BACKEND_SETUP.md) for Google OAuth callback configuration and storage bucket verification.

4. **Start the local full-stack server**
   ```bash
   npm run dev
   ```
   Both the frontend and API are served at `http://localhost:3000`.

---

## Environment Variables

Copy `.env.example` and configure the following variables:

| Variable | Scope | Description |
| --- | --- | --- |
| `VITE_API_BASE_URL` | Frontend | Base URL of the deployed backend API (e.g., Render URL) |
| `VITE_SUPABASE_URL` | Frontend | Supabase project URL |
| `VITE_SUPABASE_ANON_KEY` | Frontend | Supabase public/publishable anon key |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | Frontend | Alternate public/publishable anon key alias |
| `SUPABASE_URL` | Server | Supabase project URL |
| `SUPABASE_ANON_KEY` | Server | Supabase anon key |
| `SUPABASE_SERVICE_ROLE_KEY` | Server only | Supabase service-role key (**never** expose to frontend) |
| `GEMINI_API_KEY` | Server only | Google Gemini API key for CareerPilot AI routes |
| `APP_URL` | Server | Primary frontend origin for CORS allowlist |
| `ALLOWED_ORIGINS` | Server | Comma-separated list of allowed frontend origins |
| `VERCEL_PREVIEW_ORIGINS` | Server | Optional preview origins to allow |
| `PORT` | Server | HTTP port (defaults to `3000`) |
| `ADMIN_BOOTSTRAP_EMAIL` | Server only | Platform Super Admin email used by `/api/auth/admin-bootstrap` |
| `ADMIN_BOOTSTRAP_PASSWORD` | Server only | Platform Super Admin password (**use a strong secret in production**) |

---

## Deployment

Univexa supports split production hosting:

- **Frontend (Vercel):** Uses `vercel.json` for SPA routing. Configure all `VITE_*` variables in Vercel project settings.
- **Backend (Render):** Uses `render.yaml` (`univexa-backend`). Configure server-only Supabase, Gemini, CORS (`APP_URL`, `ALLOWED_ORIGINS`), and Admin bootstrap secrets in Render environment settings.
- **Health Verification:** Confirm deployment readiness at `GET /api/public/health`.

---

## Scripts & Testing

```bash
npm run dev      # Start full-stack Express + Vite development server
npm run lint     # Run TypeScript type-checking (tsc --noEmit)
npm run test     # Run Node.js test suite (tests/*.test.ts)
npm run build    # Build production frontend bundle into dist/
npm run start    # Start production Express server (node server.ts)
npm run clean    # Remove dist/ and compiled server artifacts
```

---

## Contact

- **Email:** [jessicathomas0206@gmail.com](mailto:jessicathomas0206@gmail.com)
- **Admin:** [admin.univexa@gmail.com](mailto:admin.univexa@gmail.com)

© 2026 Univexa. All rights reserved.
