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

- **Framework**: React 19 + TypeScript
- **Build Tool**: Vite 8
- **Styling**: Tailwind CSS v4
- **Icons**: Lucide React
- **State Persistence**: React Context + `localStorage` (front-end only)

---

## Project Structure

```text
├── index.html
├── package.json
├── public/
│   └── assets/aistudio/          # Brand logo & static media assets
└── src/
    ├── App.tsx                   # Top-level view routing and toast notifications
    ├── index.css                 # Tailwind v4 configuration and typography tokens
    ├── main.tsx
    ├── types/
    │   └── univexa.ts            # TypeScript interfaces across all roles
    ├── data/
    │   └── seedData.ts           # Initial seed records for students, colleges, staff, and admin
    ├── context/
    │   └── AppStateContext.tsx   # Shared client-side state & localStorage persistence
    └── components/
        ├── auth/
        │   └── AuthFlow.tsx      # Role selector, Login, and Registration screens
        ├── career/
        │   └── CareerPilotView.tsx
        ├── common/
        │   └── BrandMark.tsx     # Univexa logo & DynamicEcosystemLogo
        ├── community/
        │   └── CommunityView.tsx
        ├── dashboards/
        │   ├── AdminDashboard.tsx
        │   ├── CollegeDashboard.tsx
        │   ├── StaffDashboard.tsx
        │   └── StudentDashboard.tsx
        ├── home/
        │   └── HomePage.tsx
        └── layout/
            └── DashboardShell.tsx
```

---

## Getting Started

1. **Install dependencies**:
   ```bash
   npm install
   ```

2. **Start the development server**:
   ```bash
   npm run dev
   ```
   The app runs on `http://localhost:3000`.

3. **Type-check and build for production**:
   ```bash
   npm run lint
   npm run build
   ```

---

## Contact

- **Email**: mushtaqraza927@gmail.com
- **Phone**: +91 9480125192

© 2026 Univexa. All rights reserved.
