# SmartRelief SL
**Intelligent Teacher Relief & Timetable Management System**  
*Course: EER4189 – Software Design in Group (BSE Honours)*

---

## Live Demo

- [SmartRelief SL frontend](https://smartrelif-sl-d82m.vercel.app)
- [Backend health check](https://smartrelief-sl-api.onrender.com/api/health)


## Project Overview
**SmartRelief SL** is a localized, web-based administrative and decision-support tool designed for Sri Lankan government schools. It digitizes the standard 8-period school timetable, automates daily teacher attendance tracking, immediately detects unattended classes when a teacher is absent or on half-day leave, and ranks available replacement teachers using a 5-factor weighted heuristic algorithm.

---

## Core Features (Functional Requirements)
- **FR-01 Role-Based Authentication:** Secure JWT & bcrypt login for School Admins/Principals (Desktop Portal) and Teachers (Mobile-First Portal).
- **FR-02 & FR-03 Master Data & CSV Bulk Import:** Full CRUD for Teachers, Subjects, Classes, and the 8-Period Master Timetable with one-click CSV bulk upload.
- **FR-04 & FR-05 Attendance & Automated Relief Trigger:** Logs `Present`, `Absent`, `Morning Half-Day (P1–4)`, and `Afternoon Half-Day (P5–8)`, automatically flagging disrupted periods.
- **FR-06 & FR-07 5-Factor Heuristic Recommendation Engine:** Ranks available teachers in `< 2.0s` based on:
  - **Availability during period:** +30%
  - **Subject expertise match:** +30%
  - **Grade-level experience:** +15%
  - **Weekly relief workload equity:** +15%
  - **No conflicting special duties:** +10%
- **FR-08 Teacher Mobile Dashboard:** A responsive 8-period timetable with relief notifications. Teachers can accept a duty or reject it with evidence and an optional written reason. A rejected duty returns to the admin queue.
- **FR-09 Generative AI Absence Insights:** Uses the **Google Gemini API** to analyze anonymized attendance and relief summaries and recommend timetable adjustments.

---

## Tech Stack & Architecture
| Layer | Technology | Hosting (Rs. 0 Free Tier) |
| :--- | :--- | :--- |
| **Frontend (`/client`)** | React.js (Vite), Tailwind CSS, React Router, Lucide Icons | Vercel |
| **Backend (`/server`)** | Node.js, Express.js, JWT, bcrypt, Multer (`csv-parser`) | Render.com |
| **Database & ORM** | PostgreSQL (Supabase) + Prisma ORM | Supabase |
| **AI Integration** | Google Gemini Node.js SDK (`@google/genai`) | Google AI Studio (Free Tier) |
| **Governance & QA** | Jira Scrum Board, GitHub PR Workflow, Postman | Atlassian Cloud |

---

## Repository Structure
```text
smartrelif-sl/
├── client/                 # React.js + Tailwind CSS Frontend (Admin & Teacher Portals)
├── server/                 # Node.js + Express REST API, Prisma ORM & Heuristic Engine
├── docs/                   # Project Proposal, Progress Report, Chen ERD & UML Diagrams
├── .gitignore              # Ignored build, dependency, and environment files
└── README.md               # Project documentation
```

---

## Local Setup

**Requirements:** Node.js 22.13 or newer, a Supabase (PostgreSQL) database.

### 1. Backend (`/server`)
```bash
cd server
npm install
```
Copy `server/.env.example` to `server/.env` and fill in:

| Variable | What it is |
| :--- | :--- |
| `DATABASE_URL`, `DIRECT_URL` | Supabase PostgreSQL connection strings |
| `JWT_SECRET` | Random string of 32+ characters. The server will not start without it. |
| `GEMINI_API_KEY` | Optional Google AI Studio key for report insights. The app uses rule-based suggestions when Gemini is unavailable. |

Generate a secret with:
```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```
Then create the tables, load demo data and start the API:
```bash
npx prisma generate
npx prisma db push
npm run seed      # 45 teachers, 24 subjects, 18 classes, 1 admin (takes 1-3 minutes)
npm run dev       # http://localhost:5000
```

### 2. Frontend (`/client`)
```bash
cd client
npm install
npm run dev       # http://localhost:5173
```
`client/.env` is optional. With the defaults the UI uses built-in sample data (`VITE_USE_MOCKS=true`). Set it to `false` to call the real API.

### 3. Demo accounts (synthetic data only, change before any real use)
| Role | Email | Password |
| :--- | :--- | :--- |
| Admin | `admin@hemamalimahavidyalaya.sch.lk` | `SecureRelief2025#` |
| Teacher | `n.silva@colombonat.lk` | `Teacher2026#` |

### 4. Tests
```bash
cd client && npm test       # Vitest unit and component tests
cd ../server && npm test    # Report aggregation and Gemini integration tests
```
API tests: import `server/tests/SmartRelief-SL.postman_collection.json` into Postman, start the server, then run the collection.

### 5. Useful scripts (`/server`)
| Command | Purpose |
| :--- | :--- |
| `npm run dev` | Start the API |
| `npm run seed` | Load synthetic demo data (safe to re-run) |
| `npm run db:clean` | Wipe demo data (keeps admin and roles) |

[Render, Vercel and Supabase deployment](docs/deployment.md)
