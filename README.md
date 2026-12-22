# ClassRescue

> **Smarter Scheduling. Faster Recovery. Zero Clashes.**

ClassRescue is an AI-powered college timetable recovery platform built for timetable coordinators. Describe unexpected disruptions (faculty leave, room unavailability, or laboratory equipment outages) in natural language — ClassRescue extracts the intent, identifies affected lectures, computes conflict-free replacements through an **independent deterministic scheduling engine**, commits approved changes transactionally, highlights the updated timetable, and drafts student announcements.

## Key Features

- **Natural Language Disruption Reporting** — Understands paraphrased messages (e.g., *"Patil sir is on leave after 11."*, *"Patil sir won't be there post 11."*, *"Lab 2 PCs are down today."*) via optional Gemini/OpenAI API or built-in deterministic NLP parser. Asks clarifying questions when time/resource is ambiguous instead of guessing.
- **Independent Conflict Detection Engine** — Validates all 8 rules programmatically before any update is saved: teacher clash, class clash, room clash, teacher qualification, teacher availability, room availability, room suitability, and laboratory equipment verification.
- **Honest Dataset Handling** — Does not assume unverified qualifications for `Deshmukh` or `Joshi`, and never assigns ordinary classrooms (e.g., Room 303) to practical/lab sessions.
- **Multi-Disruption Transactional Recovery** — Subsequent disruptions run against the latest saved timetable, preserving prior valid changes inside ACID database transactions.
- **Student Notice Generator** — Automatically drafts concise, editable announcements strictly from saved database changes.
- **Full Management Suite** — Dashboard, Today's Timetable (Daily & Weekly + filters + original vs. revised diff), Report Disruption, Recovery Suggestions, Conflict Checker, Faculty Management, Room Management, Notifications, Incident History, and Settings.

## Tech Stack

- **Frontend:** React 19, TypeScript, Tailwind CSS v4, Vite, Lucide Icons
- **Backend:** Node.js, Express 5, TypeScript, Zod
- **Database:** Local ACID transactional SQLite (`node:sqlite` -> `data/classrescue.db`) out of the box, plus ready-to-run **Supabase PostgreSQL** schema (`supabase/schema.sql` & `supabase/seed.sql`)

## Quick Start

```bash
npm install
npm run dev
```

- Frontend: `http://localhost:5173`
- Backend API: `http://localhost:3001`

### Optional Environment Variables

Copy `.env.example` to `.env`:

- `GEMINI_API_KEY` or `OPENAI_API_KEY` — enables live LLM natural language disruption extraction (falls back gracefully to the built-in deterministic parser).
- `SUPABASE_URL` & `SUPABASE_SERVICE_ROLE_KEY` — connects Supabase PostgreSQL after running `supabase/schema.sql` and `supabase/seed.sql`.

## Tests & Build

```bash
npm test
npm run typecheck
npm run build
```
