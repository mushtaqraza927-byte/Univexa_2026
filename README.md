# Univexa

**Connect. Collaborate. Create.**

Univexa is a front-end web application that unites students, faculty staff, colleges, and platform administrators in a single intercollege academic and career ecosystem.

---

## Problem Statement & Proposed Solution

Students across different colleges often lack a centralized platform to collaborate on projects, share study materials, discover events and hackathons, and prepare for internships and placements. Univexa bridges this gap with a role-based campus network featuring an interactive **Intercollege Community** and **CareerPilot AI** career guidance studio.

---

## Key Features

### Home & Explorer Experience
- **Dynamic Ecosystem Logo**: Interactive orbital emblem illustrating the unified intercollege network across community, study resources, projects, and career guidance.
- **Intercollege Community (Explorer & Logged-in)**: Filter posts by `All`, `Colleges`, `Projects`, and `Discussions`, search across campuses, publish posts, reply in threads, and join popular student communities.
- **Career AI / CareerPilot Studio**: Role-based readiness tracker, skill-gap analysis, multi-phase learning roadmaps, interactive career assistant, and ATS resume bullet improver.
- **Role-Based Authentication**: Unified role selector (`Student`, `College`, `Staff`, `Admin`) with dedicated Login, Registration, and instant demo access.

### Role-Wise Dashboards
- **Student Login**:
  - Manage profile, verified skills, and career goals
  - Access, bookmark, download, and share study materials
  - Join intercollege communities and find project teammates
  - Register for hackathons/events and apply to internships & placements
  - Use CareerPilot and the AI Career Assistant
- **College Login**:
  - Maintain college profile, accreditation details, and authorized staff accounts
  - Publish college events and official announcements
  - Approve and share verified study resources
  - Create and manage hackathons, capacities, and registrations
  - View department-wise participation and engagement analytics
- **Staff Login**:
  - View and filter students class-wise
  - Upload faculty-verified study materials
  - Track individual student progress (attendance, assignments, CGPA, career readiness) and save mentor notes
  - Publish events, hackathons, and college-level activities
  - Access CareerPilot class readiness insights
- **Admin Login**:
  - Approve or reject pending college verification requests
  - Manage users, roles, and account statuses (`Active` / `Suspended`)
  - Moderate reported posts and study resources
  - Review suspicious or misleading internship/opportunity listings
  - Monitor platform activity trends and configure system settings

---

## Tech Stack

- **Frontend**: React 19 + TypeScript + Vite 8 + Tailwind CSS v4 + Lucide React
- **Backend**: Express.js + TypeScript (`server.ts` & `server/`) with Zod validation, Helmet, and Rate Limiting
- **Database, Auth, Storage & Realtime**: Supabase (PostgreSQL + RLS + Supabase Auth + Private/Public Storage Buckets + Realtime)
- **AI Engine**: Google Gemini API (`@google/genai`) server-side for CareerPilot Chat, Resume Extraction, and ATS Resume Improver

---

## Project Structure

```text
├── server.ts                     # Express + Vite server entry point
├── BACKEND_SETUP.md              # Supabase SQL migration, OAuth, Storage & API guide
├── supabase/
│   └── migrations/               # PostgreSQL schema, RLS policies & storage buckets
├── server/
│   ├── middleware/               # JWT auth, role guards, Zod validation, rate limiting
│   ├── routes/                   # Modular Express REST endpoints
│   ├── services/                 # Workspace bootstrap & aggregation services
│   └── utils/                    # Supabase Admin client & helpers
└── src/
    ├── App.tsx                   # Top-level view routing and toast notifications
    ├── supabaseClient.js         # Env-configured Supabase browser client
    ├── lib/apiClient.ts          # Authenticated fetch & signed upload helpers
    ├── types/univexa.ts          # Shared TypeScript interfaces
    ├── context/AppStateContext.tsx
    └── components/               # Auth, Home, CareerPilot, Community, Projects & Dashboards
```

---

## Getting Started

1. **Install dependencies**:
   ```bash
   npm install
   ```

2. **Configure environment variables**:
   Copy `.env.example` to `.env` and fill in your Supabase URL, keys, Gemini API key, and Admin bootstrap credentials.

3. **Run database & storage migrations**:
   Execute the SQL files in `supabase/migrations/` (`001`, `002`, `003`) inside your Supabase SQL Editor. See `BACKEND_SETUP.md` for full setup instructions.

4. **Start the full-stack server**:
   ```bash
   npm run dev
   ```
   The app and API run on `http://localhost:3000`.

5. **Type-check and build for production**:
   ```bash
   npm run lint
   npm run build
   ```

---

## Contact

- **Email**: support@univexa.in

© 2026 Univexa. All rights reserved.
