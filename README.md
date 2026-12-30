# Attendance Manager — Smart Student Attendance & Academic Planning Portal

![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-5.7-3178C6?logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-8-646CFF?logo=vite&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind%20CSS-4-06B6D4?logo=tailwindcss&logoColor=white)
![Node.js](https://img.shields.io/badge/Node.js-ESM-339933?logo=node.js&logoColor=white)
![Express](https://img.shields.io/badge/Express-4.21-000000?logo=express&logoColor=white)
![MongoDB](https://img.shields.io/badge/MongoDB%20Atlas-Mongoose%209-47A248?logo=mongodb&logoColor=white)
![Gmail API](https://img.shields.io/badge/Email-Gmail%20API%20OAuth2-EA4335?logo=gmail&logoColor=white)
![Render](https://img.shields.io/badge/Backend-Render-46E3B7?logo=render&logoColor=black)

**Attendance Manager** is a full-stack academic productivity web application built for students at **IIITDM Kancheepuram**. It pairs passwordless college-email OTP authentication and revocable server-side JWT sessions with recurring timetable management, one-time extra classes, pending attendance reminders, cancelled-class-aware analytics, and a safe bunk calculator with interactive what-if simulations.

---

## Table of Contents

- [Project Overview](#project-overview)
- [Live Deployment](#live-deployment)
- [Key Features](#key-features)
- [Technology Stack](#technology-stack)
- [System Architecture](#system-architecture)
- [Project Folder Structure](#project-folder-structure)
- [Database Design](#database-design)
- [Authentication Workflow](#authentication-workflow)
- [API Documentation](#api-documentation)
- [Attendance Calculation Logic](#attendance-calculation-logic)
- [Frontend and User Interface](#frontend-and-user-interface)
- [Installation and Local Setup](#installation-and-local-setup)
- [Environment Variables](#environment-variables)
- [Deployment Architecture](#deployment-architecture)
- [Testing and Verification](#testing-and-verification)
- [Security Considerations](#security-considerations)
- [Challenges and Technical Decisions](#challenges-and-technical-decisions)
- [Future Enhancements](#future-enhancements)
- [Project Information](#project-information)
- [Connect With Me](#connect-with-me)

---

## Project Overview

### What Attendance Manager Is
Attendance Manager (presented in the UI as **Attendance Portal**) is a secure, multi-user, student-centric web application for tracking daily class attendance, managing weekly academic schedules, logging one-time extra or cancelled classes, and planning attendance targets across a semester.

### Why It Was Developed & The Problem It Solves
College students must continuously maintain minimum attendance thresholds (such as 75%) across multiple independent subjects. Tracking attendance manually in notebooks or spreadsheets leads to common academic friction:
- Counting **cancelled classes** incorrectly inside totals and distorting percentages.
- Forgetting to mark **previous days' classes**, leaving records stale until mid-semester review.
- Mixing **one-time extra lectures** into recurring weekly schedules.
- Estimating **safe bunks** or recovery requirements using rough guesses rather than remaining semester classes.
- Using unweighted averages of subject percentages instead of true conducted-class totals.

### Primary Objectives
1. **Accurate, student-isolated records:** Store each student's subjects, timetables, extra classes, attendance logs, settings, and sessions strictly scoped to their verified account.
2. **Low-friction passwordless access:** Eliminate password management with domain-restricted (`@iiitdm.ac.in`) one-time password verification delivered via Gmail API OAuth2.
3. **Mathematical clarity:** Exclude cancelled classes from both numerator and denominator, compute weighted overall attendance across conducted classes, and calculate exact recovery and safe-bunk counts from remaining scheduled classes.
4. **Proactive academic planning:** Surface unmarked classes from prior days, shortfall alerts, live ongoing-class highlighting, and an interactive what-if planner.

### Target Users
Undergraduate and postgraduate students at **IIITDM Kancheepuram** with official `@iiitdm.ac.in` email addresses who want structured, accurate, self-managed attendance tracking and semester planning.

---

## Live Deployment

Attendance Manager is live and deployed as separate frontend and backend services on Render. For production configuration details, see [Deployment Architecture](#deployment-architecture).

### Frontend Application

This is the live application interface where students sign in, manage subjects and timetables, track daily attendance, view history, and run attendance calculations.

- **URL:** `https://attendance-manager-v2fu.onrender.com/`
- **Launch:** [Open Attendance Manager](https://attendance-manager-v2fu.onrender.com/)

### Backend API

This is the deployed backend server providing API services, authentication, attendance tracking, and analytics to the frontend application.

- **URL:** `https://attendance-manager-backend-imlp.onrender.com`
- **Access:** [Backend API](https://attendance-manager-backend-imlp.onrender.com)

### Architecture

```text
User
  ↓
React Frontend (Render)
  ↓
Node.js / Express Backend (Render)
  ↓
MongoDB Atlas
```

---

## Key Features

### Authentication and Security
- **Unified OTP Registration & Sign-In:** Existing students authenticate with email and OTP; new email addresses are automatically detected (`requiresName: true`) and prompted for their full name before OTP dispatch.
- **College Email Domain Validation:** Enforced on both client and server using `/^[^\s@]+@iiitdm\.ac\.in$/` with whitespace trimming and lowercase normalization.
- **6-Digit Cryptographic OTP Delivery:** Generated via `crypto.randomInt(100000, 1000000)`, hashed with HMAC-SHA256 (`OTP_SECRET`), stored in MongoDB, and delivered over HTTPS through the **Gmail API v1 (OAuth2)**.
- **Constant-Time Verification:** Submitted OTPs are compared against stored hashes using `crypto.timingSafeEqual`.
- **5-Minute OTP Expiration:** Enforced both in controller logic and automatically purged by a MongoDB TTL index (`expires: 0` on `expiresAt`).
- **Single-Use OTP Enforcement:** Verified OTP records are atomically consumed with `findOneAndDelete` conditioned on `_id`, `otpHash`, unexpired `expiresAt`, and `attempts < 5`, preventing reuse or race conditions.
- **Attempt Limiting & Resend Cooldown:** Maximum 5 incorrect attempts per OTP (record deleted upon exhaustion), 60-second server-enforced resend cooldown returning HTTP `429` with `Retry-After`, and mirrored frontend countdown timer.
- **Sliding-Window Rate Limiting:** Dedicated per-route memory limiters on OTP send (by IP and email) and verify (by IP) with `Retry-After` headers.
- **JWT + Server-Side Session Tracking:** Every login issues an `HS256`-signed JWT carrying a unique UUID `jti` backed by a MongoDB `Session` document, allowing immediate server-side revocation on logout and automatic TTL cleanup.
- **Remember Me & Storage Strategy:**
  - **Checked:** 7-day JWT, 7-day MongoDB `Session`, persisted in `localStorage`.
  - **Unchecked:** 12-hour JWT, 12-hour MongoDB `Session`, persisted in `sessionStorage`.
  - Sessions are never mixed across `localStorage` and `sessionStorage`, expired tokens are purged client-side on boot, and any non-auth `401` response clears stored auth and returns the user to the login screen.
- **Student-Level Data Isolation:** Every database read, creation, update, and deletion scopes queries by `student: req.user.id` derived strictly from the verified JWT and active server session.

### Timetable & Subject Management
- **Subject CRUD:** Add, edit, and delete courses with name, uppercase-normalized course code (unique per student), and non-negative credit values (`0.5` step supported in the UI).
- **Recurring Weekly Timetable (Monday–Sunday):** Full CRUD for recurring slots validated to `HH:mm` 24-hour format with `startTime < endTime`, optional classroom, and verified subject ownership.
- **One-Time Extra Classes:** Dedicated scheduling for makeup lectures, labs, or special sessions on specific dates without modifying the recurring weekly timetable. Includes editing, cancellation (`PATCH /api/extra-classes/:id/cancel`), and deletion (which also removes linked attendance entries).
- **Current-Day & Live Class Highlighting:** Highlights today's column and day tab, tracks elapsed/ongoing/upcoming/cancelled phases in real time (`useNow` hook), and toggles between **Week** matrix and **Day** agenda views.
- **Cancelled Class Handling:** Both regular timetable slots and one-time extra classes can be marked `Cancelled`. Cancelling an extra class syncs `isCancelled: true` and upserts a `Cancelled` attendance record for auditability.

### Attendance Management
- **Individual Class Marking:** Mark or update any scheduled regular slot or extra class for today with `Present`, `Absent`, or `Cancelled` status via an accessible radio-group control.
- **Duplicate Prevention:** Compound partial unique MongoDB indexes prevent duplicate records for the same `(student, timetable, date)` or `(student, extraClass, date)`.
- **Attendance & Absence History:** Dedicated paginated history view (12 rows per page) covering `Present`, `Absent`, and `Cancelled` records with inline status updates and record deletion inside a details modal.
- **Multi-Dimensional Filtering:** Filter history by **Month** (clickable monthly summary cards or dropdown), **From / To date range**, **Subject**, and **Status** (`All`, `Present`, `Absent`, `Cancelled`), with live filtered counts and conducted percentage. The backend API additionally supports `timetableId`, `extraClassId`, `date`, and `classType` query filters.

### Attendance Analytics & Planning
- **Overall Attendance Percentage:** Authoritative weighted calculation computed across all conducted classes (`totalAttended / totalConducted × 100`), excluding cancelled classes.
- **Subject-Wise Analytics:** Per-subject conducted, attended, absent, cancelled, remaining classes, percentage, progress ring indicator, and reachability status against both required and safe targets.
- **Configurable Targets:** Per-student settings persisted in MongoDB for `requiredPercentage` (`1`–`100`), `safetyMargin` (`0`–`99`, with `requiredPercentage + safetyMargin ≤ 100`), and `semesterEndDate`.
- **Safe Bunk Calculator:** Backend calculation of maximum future classes that can be missed while finishing at or above `safeTarget` (`requiredPercentage + safetyMargin`), bounded by remaining scheduled classes.
- **Remaining Classes Forecast:** Counts future unfinalized regular timetable occurrences and non-cancelled extra classes from the current moment through `semesterEndDate`, excluding calendar exceptions (`HOLIDAY` / `CANCELLED`) and already-marked records.
- **Interactive What-If Simulator:** Client-side stepper and slider controls to simulate attending or missing upcoming classes for all subjects or an individual subject, complete with threshold markers on the progress bar.

### Additional Features
- **Next-Day & Historical Pending Reminders:** `GET /api/attendance/pending` checks unmarked regular classes (from each slot's creation date up to yesterday, bounded to a 180-day lookback) and unmarked non-cancelled past extra classes, skipping holidays/cancellations. Grouped on the Dashboard into **Yesterday's Attendance Pending** and **Older Pending Classes** for one-click resolution.
- **Notification Bell & Shortfall Alerts:** Header notification popover combines pending reminder counts with below-threshold subject alerts.
- **Responsive Interface:** Dark charcoal interface with sticky header, live local clock, right-side desktop navigation rail, and slide-over mobile navigation drawer.
- **Validation & Structured Error Handling:** Client- and server-side input validation, `ObjectId` checks, centralized Axios error normalization, production-safe Express error handling (no stack trace leaks), and startup checks for required environment variables.

---

## Technology Stack

| Layer | Technology | Version | Responsibility |
| :--- | :--- | :--- | :--- |
| **Frontend Framework** | React | `^19.0.0` | Component architecture, state orchestration, SPA views |
| **Language (Frontend)** | TypeScript | `^5.7.0` | Static typing across components, services, and API contracts |
| **Build Tooling** | Vite | `^8.1.7` | Dev server, HMR, environment injection, production bundling |
| **Styling** | Tailwind CSS (`@tailwindcss/vite`) | `4.3.5` | Utility-first styling, dark theme design tokens (`@theme`) |
| **HTTP Client (Frontend)** | Axios | `^1.23.0` | REST client, Bearer token injection, `401` interceptor |
| **Icons** | `lucide-react` | `^1.89.0` | Consistent vector UI iconography |
| **Typography** | Geist & Geist Mono | Google Fonts | Primary UI typography and tabular numeric displays |
| **Backend Runtime** | Node.js (ES Modules) | — | Server runtime (`"type": "module"`) |
| **Backend Framework** | Express.js | `^4.21.2` | REST API routing, JSON parsing, CORS, error middleware |
| **Database** | MongoDB Atlas | — | Managed cloud NoSQL document store |
| **ODM** | Mongoose | `^9.13.7` | Schema definitions, TTL/unique/partial indexes, queries |
| **Authentication** | `jsonwebtoken` | `^9.0.3` | `HS256` JWT signing and verification with `jti` claims |
| **Email Delivery** | Gmail API v1 (OAuth2) via `axios` | `^1.23.0` | HTTPS OTP email delivery with OAuth2 token refresh & caching |
| **Additional Backend Deps** | `dotenv`, `cors`, `bcryptjs`, `nodemailer` | Listed in `server/package.json` | Env loading (`dotenv`), origin filtering (`cors`), and installed utility packages (`nodemailer` and `bcryptjs` remain in `server/package.json` from earlier iterations; current OTP delivery uses Gmail API OAuth2 via `axios`, and OTP hashing uses Node's built-in `crypto` HMAC-SHA256) |
| **Hosting** | Render (Backend) & Static Site Host (Frontend) | — | Separate cloud deployments connected via `VITE_API_URL` and CORS env vars |

---

## System Architecture

### Request Flow Overview

Every authenticated request travels through a predictable, layered pipeline:


Student Browser
   │
   ▼
React 19 + TypeScript Frontend (Vite)
   │  Axios request interceptor attaches: Authorization: Bearer <JWT>
   ▼
Express.js Backend (CORS → express.json → Route Matcher)
   │
   ├── Public Auth Routes (/api/auth/send-otp, /verify-otp)
   │       └── Sliding-Window Rate Limiter → authController → Gmail API OAuth2 / MongoDB
   │
   └── Protected API Routes (/api/auth/me, /logout, /subjects, /timetable, /extra-classes, /attendance)
           └── authMiddleware (JWT HS256 verify + active Session lookup)
                   └── Controller (validation + req.user.id scoping)
                           └── Mongoose Models → MongoDB Atlas
   │
   ▼
JSON API Response → Axios response interceptor (401 clears auth) → React State Update


### Architecture Diagram

flowchart TB
    Student["Student Browser"]

    subgraph Frontend["Frontend (React 19 + TypeScript + Vite + Tailwind CSS v4)"]
        UI["Pages: Login / Dashboard / ScheduleManager / Calculator / History"]
        Services["Service Layer: auth, subject, timetable, extraClass, attendance"]
        Axios["Axios Instance (src/services/api.ts)<br/>Bearer Token + 401 Handler"]
        Storage["Browser Storage<br/>localStorage (7d) | sessionStorage (12h)"]
    end

    subgraph Backend["Backend (Node.js + Express 4 — server/src/server.js)"]
        CORS["CORS Policy + JSON Parser"]
        Rate["Rate Limiters<br/>(IP & Email Sliding Window)"]
        AuthMW["authMiddleware<br/>(HS256 JWT + Session Lookup)"]
        Controllers["Controllers:<br/>auth, subject, timetable, extraClass,<br/>attendance, attendanceAnalytics"]
        MailSvc["Email Service (emailConfig.js)<br/>OAuth2 Token Cache + MIME Builder"]
        Err["Global Error Handler<br/>(CORS / Invalid JSON / 500)"]
    end

    subgraph External["External Services"]
        Mongo[("MongoDB Atlas<br/>9 Mongoose Collections")]
        GoogleOAuth["Google OAuth2 Token Endpoint<br/>(oauth2.googleapis.com)"]
        GmailAPI["Gmail API v1<br/>(gmail.googleapis.com)"]
    end

    Student --> UI
    UI --> Services
    Services --> Axios
    Storage <--> Axios
    Axios -- "HTTPS REST + Bearer JWT" --> CORS
    CORS --> Rate
    CORS --> AuthMW
    Rate --> Controllers
    AuthMW --> Controllers
    AuthMW -- "Verify jti & revokedAt" --> Mongo
    Controllers <--> Mongo
    Controllers --> MailSvc
    MailSvc -- "Refresh Access Token" --> GoogleOAuth
    MailSvc -- "Send MIME OTP" --> GmailAPI
    CORS -. "Error" .-> Err
    Err -. "Safe JSON" .-> Axios
 

### Key Architectural Layers
- **Frontend architecture:** State and session orchestration live in `src/App.tsx`, while domain calls are isolated in typed modules under `src/services/`. Pure date/formatting helpers reside in `src/lib/`.
- **Backend architecture:** Follows a modular route → middleware → controller → model structure using ES modules. Startup (`server/src/server.js`) validates `MONGO_URI`, `JWT_SECRET`, and `OTP_SECRET` before connecting to MongoDB and listening on `0.0.0.0:${PORT}`.
- **Authentication & API security:** Public OTP endpoints pass through sliding-window rate limiters. Protected routes verify both cryptographic JWT validity (`HS256`) and active server-side session state (`revokedAt: null`, `expiresAt > now`).
- **Database communication:** Independent queries inside analytics and pending-reminder endpoints run concurrently with `Promise.all` to reduce round-trip latency.
- **Error-handling mechanism:** Express terminates malformed JSON payloads (`400`) and disallowed CORS origins (`403`) cleanly without exposing stack traces. Unhandled errors log server-side and return sanitized JSON responses.

---

## Project Folder Structure

Verified directory structure of the repository:

```text
Attendance_Manager/
├── index.html                                    # Vite HTML shell
├── package.json                                  # Frontend dependencies & scripts
├── pnpm-lock.yaml                                # Frontend lockfile
├── tsconfig.json                                 # TypeScript configuration
├── vite.config.ts                                # Vite configuration (Tailwind v4, @ alias, port 8443)
├── README.md                                     # Project documentation
├── public/
│   └── favicon.png                               # Application favicon
├── .figma/make/
│   ├── deploy.json                               # Static deployment adapter config
│   └── site.json                                 # Site metadata (description, robots, accessibility)
├── src/
│   ├── main.tsx                                  # React 19 entry point
│   ├── App.tsx                                   # Auth gate, global live state, page routing & handlers
│   ├── index.css                                 # Tailwind CSS v4 import, dark theme @theme tokens & utilities
│   ├── vite-env.d.ts                             # Vite TypeScript env declarations
│   ├── components/
│   │   ├── Shell.tsx                             # Sticky header, live clock, alerts bell, profile menu, nav rail & drawer
│   │   ├── ui.tsx                                # Reusable UI primitives (Card, Button, Modal, Pill, ProgressRing, etc.)
│   │   └── dashboard/
│   │       ├── PendingReminders.tsx              # Yesterday & older pending attendance resolution cards
│   │       ├── TodaysClasses.tsx                 # Today's regular + extra classes with Present/Absent/Cancelled controls
│   │       └── WeeklyTimetable.tsx               # Monday–Sunday Week grid & Day agenda toggle with extra-class overlay
│   ├── pages/
│   │   ├── Login.tsx                             # Two-step @iiitdm.ac.in OTP login & new-user registration UI
│   │   ├── Dashboard.tsx                         # Summary KPI cards, reminders, today's classes, weekly grid, shortfalls
│   │   ├── ScheduleManager.tsx                   # CRUD modals for subjects, regular weekly slots, and extra classes
│   │   ├── AttendanceCalculator.tsx              # Analytics dashboard, settings editor, subject cards & What-If simulator
│   │   └── AbsenceHistory.tsx                    # Monthly cards, multi-filter table, pagination & record update/delete modal
│   ├── services/
│   │   ├── api.ts                                # Axios instance, VITE_API_URL normalization, Bearer & 401 interceptors
│   │   ├── authService.ts                        # Storage policy, JWT expiry check, OTP send/verify, /me, logout
│   │   ├── subjectService.ts                     # /api/subjects CRUD client
│   │   ├── timetableService.ts                   # /api/timetable CRUD client
│   │   ├── extraClassService.ts                  # /api/extra-classes CRUD & cancel client
│   │   └── attendanceService.ts                  # /api/attendance, settings, analytics, pending & overall helper
│   ├── lib/
│   │   ├── attendance.ts                         # Shared percentage formatting and status/tone types
│   │   ├── dates.ts                              # Weekday mapping, ISO normalization, locale formatting helpers
│   │   └── useNow.ts                             # Interval clock hook driving live class phases & header time
│   ├── types/
│   │   └── api.ts                                # TypeScript interfaces matching backend request/response shapes
│   └── data/
│       ├── academic.ts                           # Sample academic dataset retained from early UI prototyping
│       └── applications.ts                       # Sample leave-application dataset retained from early UI prototyping
└── server/
    ├── package.json                              # Backend dependencies & start/dev scripts
    ├── package-lock.json                         # Backend lockfile
    ├── auth.http                                 # Early REST Client scratch file (legacy sample)
    ├── test.js                                   # Quick OTP generator console script
    └── src/
        ├── server.js                             # Express app, CORS, route mounting, env checks & listener
        ├── db.js                                 # Mongoose connection helper (MONGO_URI)
        ├── config/
        │   └── emailConfig.js                    # Gmail API v1 OAuth2 client, token cache, MIME builder & diagnostics
        ├── middleware/
        │   ├── authMiddleware.js                 # HS256 JWT verification + active Session DB validation
        │   └── rateLimitMiddleware.js            # Dependency-free sliding-window rate limiters for auth routes
        ├── models/
        │   ├── User.js                           # Student/admin account schema
        │   ├── Session.js                        # Revocable server-side session schema with TTL index
        │   ├── OTPVerification.js                # Hashed OTP record with attempt counter & TTL index
        │   ├── Subject.js                        # Student-scoped subject catalog schema
        │   ├── Timetable.js                      # Recurring Monday–Sunday class slot schema
        │   ├── ExtraClass.js                     # One-time extra class occurrence schema
        │   ├── Attendance.js                     # Individual attendance record with partial unique indexes
        │   ├── AttendanceSettings.js             # Per-student required %, safety margin & semester end date
        │   └── CalendarException.js              # Holiday / cancelled-date exception schema
        ├── controllers/
        │   ├── authController.js                 # sendLoginOTP, verifyStudentOTP, getCurrentSession, logoutStudent
        │   ├── subjectController.js              # Subject CRUD handlers
        │   ├── timetableController.js            # Timetable CRUD handlers
        │   ├── extraClassController.js           # Extra class CRUD + cancel sync handlers
        │   ├── attendanceController.js           # Attendance CRUD + pending-reminder engine
        │   └── attendanceAnalyticsController.js  # Settings persistence, remaining classes, safe bunks & analytics
        ├── routes/
        │   ├── authRoutes.js                     # /api/auth endpoints
        │   ├── subjectRoutes.js                  # /api/subjects endpoints
        │   ├── timetableRoutes.js                # /api/timetable endpoints
        │   ├── extraClassRoutes.js               # /api/extra-classes endpoints
        │   └── attendanceRoutes.js               # /api/attendance endpoints
        ├── utils/
        │   ├── otpUtils.js                       # crypto.randomInt OTP gen, HMAC-SHA256 hash & timingSafeEqual verify
        │   ├── otpGenerator.js                   # Standalone OTP generator helper used by test scripts
        │   └── sendOTPEmail.js                   # HTML OTP email template wrapper calling sendGmailEmail
        ├── testEmail.js                          # Manual Gmail API OTP email verification script
        ├── testModels.js                         # Early model import verification script
        ├── testOtherModels.js                    # Early Timetable/Attendance model persistence test script
        └── testPersistance.js                    # Manual MongoDB Subject upsert/read verification script
```

---

## Database Design

All persistent data is stored in **MongoDB Atlas** using 9 **Mongoose** schemas (`timestamps: true` enabled across all collections). Student data isolation is enforced at both the schema level (via required `student` references to `User`) and the query level (every query scopes by `student: req.user.id`).

### Entity-Relationship Diagram

```mermaid
erDiagram
    USER ||--o{ SESSION : "owns"
    USER ||--o{ SUBJECT : "enrolls in"
    USER ||--o{ TIMETABLE : "schedules"
    USER ||--o{ EXTRA_CLASS : "schedules"
    USER ||--o{ ATTENDANCE : "records"
    USER ||--o| ATTENDANCE_SETTINGS : "configures"
    USER ||--o{ CALENDAR_EXCEPTION : "has"
    SUBJECT ||--o{ TIMETABLE : "referenced by"
    SUBJECT ||--o{ EXTRA_CLASS : "referenced by"
    SUBJECT ||--o{ ATTENDANCE : "tracked in"
    SUBJECT o|--o{ CALENDAR_EXCEPTION : "optional target"
    TIMETABLE o|--o{ ATTENDANCE : "REGULAR occurrence"
    EXTRA_CLASS o|--o{ ATTENDANCE : "EXTRA occurrence"

    USER {
        ObjectId _id PK
        string name "required"
        string email "required, unique, lowercase"
        string role "student | admin"
        boolean isEmailVerified "default true"
    }

    SESSION {
        ObjectId _id PK
        string jti "required, unique, indexed"
        ObjectId student FK "ref User, indexed"
        boolean rememberMe "default false"
        date revokedAt "nullable"
        date expiresAt "required, TTL expires: 0"
    }

    OTP_VERIFICATION {
        ObjectId _id PK
        string name "pending new-user name"
        string email "required, unique, lowercase"
        string otpHash "required, HMAC-SHA256"
        date expiresAt "required, TTL expires: 0"
        number attempts "default 0"
    }

    SUBJECT {
        ObjectId _id PK
        ObjectId student FK "ref User"
        string name "required"
        string code "required, uppercase"
        number credits "default 0, min 0"
    }

    TIMETABLE {
        ObjectId _id PK
        ObjectId student FK "ref User"
        ObjectId subject FK "ref Subject"
        string day "Monday..Sunday"
        string startTime "required, HH:mm"
        string endTime "required, HH:mm"
        string classroom "optional"
    }

    EXTRA_CLASS {
        ObjectId _id PK
        ObjectId student FK "ref User, indexed"
        ObjectId subject FK "ref Subject"
        date date "required, UTC midnight"
        string startTime "required, HH:mm"
        string endTime "required, HH:mm"
        string classroom "optional"
        string classType "EXTRA"
        boolean isCancelled "default false"
    }

    ATTENDANCE {
        ObjectId _id PK
        ObjectId student FK "ref User"
        ObjectId subject FK "ref Subject"
        string classType "REGULAR | EXTRA"
        ObjectId timetable FK "ref Timetable, nullable"
        ObjectId extraClass FK "ref ExtraClass, nullable"
        date date "required, UTC midnight"
        string status "Present | Absent | Cancelled"
    }

    ATTENDANCE_SETTINGS {
        ObjectId _id PK
        ObjectId student FK "ref User, unique"
        number requiredPercentage "1..100"
        number safetyMargin "0..99"
        date semesterEndDate "required"
    }

    CALENDAR_EXCEPTION {
        ObjectId _id PK
        ObjectId student FK "ref User"
        date date "required"
        string type "HOLIDAY | CANCELLED"
        ObjectId subject FK "ref Subject, nullable"
        string reason "optional"
    }
```

### Collection Details & Indexes

| Model (Mongoose Collection) | Key Fields & Constraints | Indexes | Isolation & Role |
| :--- | :--- | :--- | :--- |
| **`User`** (`users`) | `name` (String, req, trim), `email` (String, req, lowercase, trim), `role` (`"student" \| "admin"`, default `"student"`), `isEmailVerified` (Boolean, default `true`) | `email` (unique) | Root identity document; auto-created upon first verified OTP. |
| **`Session`** (`sessions`) | `jti` (String, req), `student` (ObjectId → `User`, req), `rememberMe` (Boolean, default `false`), `revokedAt` (Date, default `null`), `expiresAt` (Date, req) | `jti` (unique), `student`, `expiresAt` (TTL `expires: 0`) | Tracks every issued JWT server-side for instant logout revocation and automatic expiry cleanup. |
| **`OTPVerification`** (`otpverifications`) | `name` (String, default `""`), `email` (String, req, lowercase), `otpHash` (String, req), `expiresAt` (Date, req), `attempts` (Number, default `0`) | `email` (unique), `expiresAt` (TTL `expires: 0`) | Holds one active hashed OTP per email; atomically deleted on verify or auto-purged after 5 minutes. |
| **`Subject`** (`subjects`) | `name` (String, req, trim), `code` (String, req, uppercase, trim), `student` (ObjectId → `User`, req), `credits` (Number, default `0`, min `0`) | `{ student: 1, code: 1 }` (unique) | Prevents duplicate course codes within a student's own catalog while letting different students share the same code. |
| **`Timetable`** (`timetables`) | `student` (ObjectId → `User`, req), `subject` (ObjectId → `Subject`, req), `day` (`Monday`–`Sunday`), `startTime` (String, req), `endTime` (String, req), `classroom` (String, default `""`) | `_id` (default) | Defines recurring weekly schedule; `createdAt` bounds historical pending-reminder lookbacks. |
| **`ExtraClass`** (`extraclasses`) | `student` (ObjectId → `User`, req), `subject` (ObjectId → `Subject`, req), `date` (Date, req), `startTime` (String, req), `endTime` (String, req), `classroom` (String, default `""`), `classType` (`"EXTRA"`), `isCancelled` (Boolean, default `false`) | `student`, `{ student: 1, date: 1, startTime: 1 }` | One-time scheduled classes kept isolated from the recurring `Timetable`. |
| **`Attendance`** (`attendances`) | `student` (ObjectId → `User`, req), `subject` (ObjectId → `Subject`, req), `classType` (`"REGULAR" \| "EXTRA"`, default `"REGULAR"`), `timetable` (ObjectId → `Timetable`, default `null`), `extraClass` (ObjectId → `ExtraClass`, default `null`), `date` (Date, req), `status` (`"Present" \| "Absent" \| "Cancelled"`, req) | `{ student: 1, timetable: 1, date: 1 }` (unique where `timetable` is `objectId`); `{ student: 1, extraClass: 1, date: 1 }` (unique where `extraClass` is `objectId`) | Partial unique indexes guarantee one record per class occurrence per date while supporting both regular and extra classes in one collection. |
| **`AttendanceSettings`** (`attendancesettings`) | `student` (ObjectId → `User`, req), `requiredPercentage` (`1`–`100`), `safetyMargin` (`0`–`99`), `semesterEndDate` (Date, req) | `{ student: 1 }` (unique) | Stores exactly one target configuration per student. |
| **`CalendarException`** (`calendarexceptions`) | `student` (ObjectId → `User`, req), `date` (Date, req), `type` (`"HOLIDAY" \| "CANCELLED"`, req), `subject` (ObjectId → `Subject`, default `null`), `reason` (String, trim) | `_id` (default) | Queried by `getPendingAttendance` and `calculateRemainingClasses` to exclude holidays and subject-level cancellations. |

---

## Authentication Workflow

Attendance Manager uses a passwordless, two-step **Email OTP + Revocable Server-Side JWT Session** flow.

```mermaid
sequenceDiagram
    autonumber
    actor S as Student
    participant FE as React Frontend
    participant BE as Express Backend
    participant RL as Rate Limiter
    participant DB as MongoDB Atlas
    participant GM as Gmail API (OAuth2)

    S->>FE: Enter @iiitdm.ac.in email (+ Remember Me)
    FE->>BE: POST /api/auth/send-otp { email, name? }
    BE->>RL: Check IP (10/15m) & Email (5/15m)
    BE->>BE: Normalize & validate @iiitdm.ac.in domain
    BE->>DB: Check User exists
    alt New user without name
        BE-->>FE: 400 { requiresName: true }
        FE->>S: Prompt for Full Name
        S->>FE: Submit email + name
        FE->>BE: POST /api/auth/send-otp { email, name }
    end
    BE->>DB: Enforce 60s cooldown on active OTPVerification
    BE->>BE: Generate 6-digit OTP + HMAC-SHA256 hash (OTP_SECRET)
    BE->>DB: Upsert OTPVerification (expiresAt = now + 5m, attempts = 0)
    BE->>GM: Send MIME HTML email via OAuth2 HTTPS API
    alt Email delivery fails
        BE->>DB: Delete created OTPVerification record
        BE-->>FE: 500 Unable to send verification email
    else Email sent
        BE-->>FE: 200 { success: true, isNewUser }
    end

    S->>FE: Enter 6-digit OTP
    FE->>BE: POST /api/auth/verify-otp { email, otp, rememberMe }
    BE->>RL: Check verify IP limit (20/15m)
    BE->>DB: Load OTPVerification & check expiry / attempts < 5
    BE->>BE: timingSafeEqual(HMAC(otp), storedHash)
    alt OTP invalid
        BE->>DB: Increment attempts (delete if >= 5)
        BE-->>FE: 400 / 429 with remainingAttempts
    else OTP valid
        BE->>DB: Atomically consume OTPVerification (findOneAndDelete)
        BE->>DB: Find or create User (isEmailVerified: true)
        BE->>DB: Create Session (UUID jti, rememberMe, expiresAt)
        BE->>BE: Sign HS256 JWT (id, role, jti, rememberMe)
        BE-->>FE: 200 { token, expiresAt, rememberMe, user }
        FE->>FE: Store in localStorage (7d) or sessionStorage (12h)
    end

    FE->>BE: Protected API Request (Authorization: Bearer JWT)
    BE->>BE: Verify HS256 JWT + query active Session (revokedAt: null)
    BE-->>FE: 200 Student-scoped JSON data

    S->>FE: Click Logout
    FE->>BE: POST /api/auth/logout
    BE->>DB: Set Session.revokedAt = now
    FE->>FE: Clear localStorage & sessionStorage
```

### Step-by-Step Breakdown
1. **College Email Entry:** The student enters their `@iiitdm.ac.in` address and chooses whether to stay signed in for 7 days (`rememberMe`).
2. **Domain Validation & Account Lookup:** The backend trims, lowercases, and validates the email strictly against `/^[^\s@]+@iiitdm\.ac\.in$/`. If no `User` exists and `name` was not supplied, the API responds with `400` and `{ requiresName: true }` so the UI reveals the **Full Name** input.
3. **Cooldown & OTP Generation:** If an unexpired OTP was updated within the last 60 seconds, the server returns `429` with `Retry-After` and `retryAfterSeconds`. Otherwise, a 6-digit code is created using `crypto.randomInt(100000, 1000000)`, hashed via HMAC-SHA256 with `OTP_SECRET`, and upserted with `expiresAt = now + 5 min` and `attempts = 0`.
4. **Gmail API OAuth2 Delivery:** `sendOTPEmail` builds a CRLF-sanitized UTF-8 MIME HTML message and sends it over HTTPS through `https://gmail.googleapis.com/gmail/v1/users/me/messages/send` using an in-memory cached OAuth2 access token (auto-refreshed 60 seconds before expiry, retried once on `401`). If sending fails, the freshly stored OTP record is deleted.
5. **OTP Verification:** `verifyStudentOTP` verifies non-expiration, enforces `attempts < 5`, and compares hashes with `crypto.timingSafeEqual`. Failed guesses atomically increment `attempts` and delete the record on the 5th failure.
6. **Atomic Consumption & User Provisioning:** On match, `findOneAndDelete` consumes the OTP atomically so it can never be replayed. If the student is new, a `User` document is created with `role: "student"` and `isEmailVerified: true`.
7. **Session & JWT Issuance:** A UUID `jti` creates a MongoDB `Session` document (`7 days` if `rememberMe` is `true`, else `12 hours`), and a matching `HS256` JWT is signed containing `{ id, role, jti, rememberMe }`.
8. **Session Management & Protected Access:** The frontend saves `{ token, user }` exclusively in `localStorage` (`rememberMe = true`) or `sessionStorage` (`rememberMe = false`). On boot, `App.tsx` checks client-side `exp`/`jti` and calls `GET /api/auth/me`. Every protected endpoint runs `authMiddleware`, attaching `req.user` only if both the JWT signature and the active, unrevoked MongoDB `Session` are valid.

---

## API Documentation

All endpoints are served under the Express backend base URL (`http://localhost:5000` in local development). Protected endpoints require the header:

```http
Authorization: Bearer <jwt_token>
```

### Health Check

| Method | Endpoint | Description | Authentication |
| :--- | :--- | :--- | :--- |
| `GET` | `/` | Returns `"Attendance Manager API is running!"` (`200 text/html`) | None |

---

### Authentication APIs (`/api/auth`)

| Method | Endpoint | Description | Authentication |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/auth/send-otp` | Validates `@iiitdm.ac.in` email, detects new user, generates & emails 6-digit OTP | None (rate-limited) |
| `POST` | `/api/auth/verify-otp` | Verifies OTP, provisions new user if needed, creates `Session`, issues JWT | None (rate-limited) |
| `GET` | `/api/auth/me` | Returns current authenticated student profile and session expiry metadata | Bearer JWT + Session |
| `POST` | `/api/auth/logout` | Immediately revokes the active server-side session (`revokedAt = now`) | Bearer JWT + Session |

#### `POST /api/auth/send-otp`
- **Rate Limits:** 10 req / 15 min per IP; 5 req / 15 min per email; 60s cooldown per active OTP.
- **Request Body:** `{ "email": "cs24b1001@iiitdm.ac.in", "name": "Student Name (required for new accounts)" }`
- **Success (`200`):** `{ "success": true, "isNewUser": false, "message": "OTP sent successfully. Please check your college email." }`
- **Errors:**
  - `400`: Missing email, invalid domain (`@iiitdm.ac.in` required), or `{ "success": false, "requiresName": true, "message": "..." }`
  - `429`: Cooldown active or rate limit exceeded (includes `retryAfterSeconds` and `Retry-After` header)
  - `500`: Email dispatch failure or server error

#### `POST /api/auth/verify-otp`
- **Rate Limits:** 20 req / 15 min per IP; max 5 wrong guesses per OTP.
- **Request Body:** `{ "email": "cs24b1001@iiitdm.ac.in", "otp": "123456", "rememberMe": true }`
- **Success (`200`):**
  ```json
  {
    "success": true,
    "message": "Authentication successful",
    "token": "<jwt>",
    "expiresAt": "2026-01-06T12:00:00.000Z",
    "rememberMe": true,
    "user": {
      "id": "<userId>",
      "name": "Student Name",
      "email": "cs24b1001@iiitdm.ac.in",
      "role": "student",
      "isEmailVerified": true
    }
  }
  ```
- **Errors:** `400` (missing fields, invalid domain, expired OTP, wrong OTP with `remainingAttempts`), `404` (OTP not found / already consumed), `409` (duplicate account conflict), `429` (too many attempts or IP rate limit), `500` (server error).

#### `GET /api/auth/me` *(Student Profile & Session)*
- **Success (`200`):** `{ "success": true, "rememberMe": true, "expiresAt": "<ISO>", "user": { "id", "name", "email", "role", "isEmailVerified" } }`
- **Errors:** `401` (missing/invalid/expired/revoked token or user not found), `500` (server error).

#### `POST /api/auth/logout`
- **Success (`200`):** `{ "success": true, "message": "Logged out successfully. Session revoked." }`
- **Errors:** `401` (unauthorized), `500` (server error).

---

### Subject APIs (`/api/subjects`)

| Method | Endpoint | Description | Authentication |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/subjects` | Create a subject for the authenticated student | Bearer JWT + Session |
| `GET` | `/api/subjects` | List all subjects belonging to the authenticated student (newest first) | Bearer JWT + Session |
| `PUT` | `/api/subjects/:id` | Update `name`, `code`, and/or `credits` of an owned subject | Bearer JWT + Session |
| `DELETE` | `/api/subjects/:id` | Delete an owned subject | Bearer JWT + Session |

- **Body (`POST` / `PUT`):** `{ "name": "Data Structures", "code": "CS201", "credits": 4 }` (`code` normalized uppercase; `credits` defaults to `0`, must be finite and `>= 0`).
- **Responses:**
  - `POST`: `201 { success: true, message, data: subject }`
  - `GET`: `200 { success: true, count, data: [subjects] }`
  - `PUT` / `DELETE`: `200 { success: true, message, data: subject }`
- **Errors:** `400` (missing/invalid fields, invalid `ObjectId`, empty update payload), `401` (unauthorized), `404` (subject not found), `409` (`Subject code already exists`), `500` (server error).

---

### Timetable APIs (`/api/timetable`)

| Method | Endpoint | Description | Authentication |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/timetable` | Create a recurring weekly timetable slot | Bearer JWT + Session |
| `GET` | `/api/timetable` | Get all recurring slots for the student (populates `subject: name code credits`) | Bearer JWT + Session |
| `PUT` | `/api/timetable/:id` | Update an owned recurring timetable slot | Bearer JWT + Session |
| `DELETE` | `/api/timetable/:id` | Delete an owned recurring timetable slot | Bearer JWT + Session |

- **Body (`POST` / `PUT`):** `{ "subjectId": "<id>", "day": "Monday", "startTime": "09:00", "endTime": "09:55", "classroom": "LH-101" }` (`day`: `Monday`–`Sunday`; times: `HH:mm` with `startTime < endTime`; `classroom` optional).
- **Responses:**
  - `POST`: `201 { success: true, message, data: timetable }`
  - `GET`: `200 { success: true, count, data: [timetable] }` (sorted by `day`, `startTime`)
  - `PUT`: `200 { success: true, message, data: timetable }`
  - `DELETE`: `200 { success: true, message }`
- **Errors:** `400` (missing fields or invalid time format/range), `401` (unauthorized), `404` (owned subject or timetable entry not found), `500` (server error).

---

### Extra Class APIs (`/api/extra-classes`)

| Method | Endpoint | Description | Authentication |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/extra-classes` | Schedule a one-time extra class on a specific date | Bearer JWT + Session |
| `GET` | `/api/extra-classes` | List extra classes (optional query params: `date`, `from`, `to`) | Bearer JWT + Session |
| `PUT` | `/api/extra-classes/:id` | Update extra class details and keep linked `Attendance` aligned | Bearer JWT + Session |
| `PATCH` | `/api/extra-classes/:id/cancel` | Cancel an extra class and upsert a `Cancelled` attendance record | Bearer JWT + Session |
| `DELETE` | `/api/extra-classes/:id` | Delete an extra class and remove linked `Attendance` records | Bearer JWT + Session |

- **Body (`POST` / `PUT`):** `{ "subjectId": "<id>", "date": "2026-10-15", "startTime": "14:00", "endTime": "15:00", "classroom": "CC Lab 2" }` (`PUT` also accepts optional `isCancelled`).
- **Query Params (`GET`):** `date=YYYY-MM-DD` or `from=YYYY-MM-DD&to=YYYY-MM-DD`.
- **Responses:** `201` on create, `200` on list/update/cancel/delete with `{ success: true, message?, count?, data }`.
- **Errors:** `400` (missing/invalid fields, `ObjectId`, date, or time range), `401` (unauthorized), `404` (subject or extra class not found), `500` (server error).

---

### Attendance APIs (`/api/attendance`)

| Method | Endpoint | Description | Authentication |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/attendance/pending` | Get unmarked past regular & extra classes (`date < today`, up to 180-day lookback) | Bearer JWT + Session |
| `POST` | `/api/attendance/settings` | Create or update student's target `%`, safety margin, and semester end date | Bearer JWT + Session |
| `GET` | `/api/attendance/settings` | Retrieve student's saved attendance settings | Bearer JWT + Session |
| `GET` | `/api/attendance/analytics` | Compute overall and subject-wise percentages, remaining classes, safe bunks & targets | Bearer JWT + Session |
| `POST` | `/api/attendance` | Mark attendance (`Present`, `Absent`, or `Cancelled`) for a regular or extra class | Bearer JWT + Session |
| `GET` | `/api/attendance` | Query attendance history with optional filters | Bearer JWT + Session |
| `PUT` | `/api/attendance/:id` | Update status of an existing attendance record (syncs `ExtraClass.isCancelled` for extras) | Bearer JWT + Session |
| `DELETE` | `/api/attendance/:id` | Delete an attendance record belonging to the authenticated student | Bearer JWT + Session |

#### Key Request & Response Details
- **`POST /api/attendance`:**
  - Regular class body: `{ "subjectId": "<id>", "classType": "REGULAR", "timetableId": "<id>", "date": "2026-10-15", "status": "Present" }`
  - Extra class body: `{ "subjectId": "<id>", "classType": "EXTRA", "extraClassId": "<id>", "date": "2026-10-15", "status": "Cancelled" }` (syncs `ExtraClass.isCancelled`)
  - Success (`201`): `{ "message": "Attendance marked successfully.", "attendance": { ...populated } }`
  - Errors: `400` (invalid input/status/date/`ObjectId`), `404` (subject/timetable/extraClass not found), `409` (duplicate attendance for occurrence & date), `500` (server error).
- **`GET /api/attendance` Query Filters:** `subjectId`, `timetableId`, `extraClassId`, `classType` (`REGULAR` \| `EXTRA`), `status` (`Present` \| `Absent` \| `Cancelled`), `date` (`YYYY-MM-DD`), `month` (`YYYY-MM`), `from` (`YYYY-MM-DD`), `to` (`YYYY-MM-DD`).
  - Success (`200`): `{ "count": <n>, "attendance": [ ...populated, sorted date desc ] }`
- **`PUT /api/attendance/:id`:** Body `{ "status": "Present" | "Absent" | "Cancelled" }` → `200 { message, attendance }`.
- **`GET /api/attendance/pending`:** Optional query `today=YYYY-MM-DD` (defaults to server UTC date).
  - Success (`200`): `{ "success": true, "today": "YYYY-MM-DD", "count": <n>, "pending": [...], "groupedByDate": [{ "date", "day", "classes": [...] }] }`
- **`POST /api/attendance/settings`:** Body `{ "requiredPercentage": 75, "safetyMargin": 5, "semesterEndDate": "2026-12-15" }`. Validates `1 ≤ required ≤ 100`, `margin ≥ 0`, and `required + margin ≤ 100`.
  - Success (`200`): `{ "success": true, "message": "Attendance settings saved successfully", "data": settings }`
  - `GET /api/attendance/settings` returns `404` when settings have not yet been configured.
- **`GET /api/attendance/analytics`:** Returns `400` (`"Please configure attendance settings first"`) if settings do not exist.
  - Success (`200`):
    ```json
    {
      "success": true,
      "settings": { "requiredPercentage": 75, "safetyMargin": 5, "safeTarget": 80, "semesterEndDate": "..." },
      "overall": { "conducted": 30, "attended": 24, "absent": 6, "cancelled": 4, "remaining": 20, "pct": 80, "requiredPercentage": 75, "safeTarget": 80 },
      "data": [
        {
          "subjectId": "...",
          "subjectName": "Database Management Systems",
          "subjectCode": "CS201",
          "totalConducted": 30,
          "attended": 24,
          "absent": 6,
          "cancelled": 4,
          "currentPercentage": 80,
          "requiredPercentage": 75,
          "safeTarget": 80,
          "remainingClasses": 20,
          "safeBunks": 4,
          "classesToAttendForRequired": 0,
          "classesToAttendForSafeTarget": 0,
          "canReachRequiredTarget": true,
          "canReachSafeTarget": true
        }
      ]
    }
    ```

---

## Attendance Calculation Logic

All authoritative calculations execute in `server/src/controllers/attendanceAnalyticsController.js` (with `computeOverallSummary` in `src/services/attendanceService.ts` returning the backend's `overall` payload directly).

### 1. Core Definitions & Cancelled Class Exclusion

For each subject (and summed across all subjects for overall totals):

- **Attended (`A`):** Count of records with `status === "Present"`
- **Absent (`B`):** Count of records with `status === "Absent"`
- **Cancelled (`C`):** Count of records with `status === "Cancelled"`
- **Total Conducted / Eligible Classes (`T`):**

```text
T = A + B
```

> **Cancelled classes (`C`) are strictly excluded from both the numerator and denominator.** They are tracked and returned separately purely for transparency and auditability.

### 2. Subject-Wise & Overall Attendance Percentage

```text
Subject Percentage = (T > 0) ? round2((A / T) × 100) : 0
Overall Percentage = (ΣT > 0) ? round2((ΣA / ΣT) × 100) : 0
```

Overall attendance is calculated by summing total attended and conducted classes across all subjects—**never** as an unweighted average of subject percentages.

### 3. Configured Targets

```text
Required Percentage = R       (1 ≤ R ≤ 100)
Safety Margin       = M       (M ≥ 0,  R + M ≤ 100)
Safe Target         = S = R + M
```

### 4. Remaining Classes (`Rem`)

`calculateRemainingClasses` iterates day-by-day from today through `semesterEndDate`:
1. Skips dates present in `CalendarException` with `type === "HOLIDAY"`.
2. Skips subject-date pairs present in `CalendarException` with `type === "CANCELLED"`.
3. Skips any regular or extra occurrence that already has an `Attendance` record (`Present`, `Absent`, or `Cancelled`).
4. Skips extra classes where `isCancelled === true`.
5. Counts only scheduled classes whose start time (`date + startTime`) is strictly after the current time (`classStart > now`).

### 5. Classes Needed to Reach a Target (`target` = `R` or `S`)

Let `x` be the number of consecutive future classes the student must attend to satisfy `(A + x) / (T + x) ≥ target / 100`:

- If `T > 0` and `(A / T) × 100 ≥ target` → **`0`** (target already met).
- If `target === 100` → **`0`** if `B === 0`, else **`null`** (unreachable).
- Otherwise:

```text
x = max(0, ceil((target × T − 100 × A) / (100 − target)))
```

Reachability flags compare `x` against remaining classes:

```text
canReachRequiredTarget = (x_R !== null) && (x_R ≤ Rem)
canReachSafeTarget     = (x_S !== null) && (x_S ≤ Rem)
```

### 6. Safe Bunk Calculator (`safeBunks`)

Computed against the configured **safe target** (`S = R + M`), assuming all remaining classes not bunked are attended (`total future = Rem`). Let `b` be the maximum future classes the student can miss while satisfying `(A + Rem − b) / (T + Rem) ≥ S / 100`:

```text
maximumMisses = floor(A + Rem − (S / 100) × (T + Rem) + 1e-9)
safeBunks     = max(0, min(Rem, maximumMisses))
```

The `+ 1e-9` epsilon prevents IEEE-754 floating-point precision artifacts (such as `3.9999999999999996` flooring to `3` instead of `4`).

### Practical Mathematical Examples

#### Example A — Student Above Safe Target (Calculating Safe Bunks)
- Settings: `R = 75%`, `M = 5%` → `S = 80%`
- Records: `Present = 24`, `Absent = 6`, `Cancelled = 4`, `Remaining = 20`
- **Conducted:** `T = 24 + 6 = 30` *(4 cancelled classes excluded)*
- **Current %:** `(24 / 30) × 100 = 80.00%`
- **Safe Bunks (for 80%):**
  ```text
  maximumMisses = floor(24 + 20 − 0.80 × (30 + 20) + 1e-9) = floor(44 − 40) = 4
  safeBunks     = max(0, min(20, 4)) = 4
  ```
- **Verification:** Missing 4 and attending 16 gives `(24 + 16) / (30 + 20) = 40 / 50 = 80.00%`. Missing 5 drops attendance to `39 / 50 = 78.00%`.

#### Example B — Student Below Required Threshold (Recovery & Reachability)
- Settings: `R = 75%`, `M = 5%` → `S = 80%`
- Records: `Present = 18`, `Absent = 12`, `Cancelled = 3`, `Remaining = 15`
- **Conducted:** `T = 18 + 12 = 30` *(3 cancelled classes excluded)*
- **Current %:** `(18 / 30) × 100 = 60.00%`
- **Classes needed for 75% required:**
  ```text
  x_R = ceil((75 × 30 − 100 × 18) / (100 − 75)) = ceil(450 / 25) = 18
  ```
  Since `18 > 15` remaining, `canReachRequiredTarget = false` *(alert shown in UI)*.
- **Classes needed for 80% safe target:**
  ```text
  x_S = ceil((80 × 30 − 100 × 18) / (100 − 80)) = ceil(600 / 20) = 30
  ```
  Since `30 > 15` remaining, `canReachSafeTarget = false`.
- **Safe Bunks:**
  ```text
  maximumMisses = floor(18 + 15 − 0.80 × 45) = floor(33 − 36) = −3 → clamped to 0
  ```

#### Example C — Why Weighted Overall Attendance Matters
- Subject A: `10 / 10` (`100%`)
- Subject B: `10 / 20` (`50%`)
- Simple average (incorrect): `(100 + 50) / 2 = 75%`
- **Actual formula:** `(10 + 10) / (10 + 20) × 100 = 20 / 30 × 100 = 66.67%`

---

## Frontend and User Interface

The frontend uses a dark charcoal palette (`#181a20` canvas, `#20232b` chrome, `#252933` cards, `#6366f1` indigo accent) paired with semantic colors for attendance states (`#22c55e` Present, `#ef4444` Absent, `#f97316` Cancelled), `Geist` / `Geist Mono` typography, and tabular numerals for aligned metrics.

| Screen | Component File | Capabilities |
| :--- | :--- | :--- |
| **Login & OTP Verification** | `src/pages/Login.tsx` | Two-step `@iiitdm.ac.in` sign-in / registration flow, automatic full-name prompt for new accounts, numeric 6-digit OTP input, 60s resend countdown, `Keep me signed in for 7 days` toggle, inline session-expiry & rate-limit alerts. |
| **Application Shell** | `src/components/Shell.tsx` | Sticky top bar with dynamic greeting, live `en-IN` clock, notifications bell (pending reminders + shortfall alerts), user profile dropdown with Logout, persistent right-side desktop navigation rail with overall attendance widget, and slide-over mobile drawer. |
| **Dashboard** | `src/pages/Dashboard.tsx` | Combines **PendingReminders**, 4 live KPI cards (*Overall Attendance*, *Registered Subjects*, *Today's Classes*, *Next Class Today*), **TodaysClasses** (phase pills + radio marking controls), **WeeklyTimetable** (Week grid / Day agenda toggle with extra-class overlay & hatched cancelled styling), and **Attendance Shortfalls**. |
| **Subjects & Timetable** | `src/pages/ScheduleManager.tsx` | Unified modal-driven CRUD workspace for registered subjects, recurring Monday–Sunday timetable slots (with day selector & today indicator), and one-time extra classes (add, edit, cancel, delete). |
| **Attendance Calculator** | `src/pages/AttendanceCalculator.tsx` | First-time settings setup form and settings editor modal, overall summary progress ring & totals, subject-wise analytics cards (ring, conducted/attended/absent/cancelled stats, needed counts, reachability warnings), indicator legend, and interactive **Safe Bunk Planner & What-If Simulator**. |
| **Absence History** | `src/pages/AbsenceHistory.tsx` | Clickable monthly attendance summary cards, multi-filter bar (Month, From, To, Subject, Status), filtered totals strip, paginated table (12/page), and record details modal allowing inline status updates and record deletion. |

### Responsive Behavior
- Desktop (`lg+`): Multi-column KPI grids, side-by-side Today's Classes and Weekly Timetable, persistent right-side `w-64` navigation rail.
- Tablet & Mobile (`< lg`): Fluid grid reflow, horizontal scrolling on the 7-day timetable grid and history table, and slide-over navigation drawer triggered from the header.

---

## Installation and Local Setup

### Prerequisites
- **Node.js** (LTS recommended, ES module support)
- **npm** (or **pnpm** for the frontend, matching `pnpm-lock.yaml`)
- **MongoDB Atlas** account and cluster URI
- **Google Cloud project** with the **Gmail API** enabled and OAuth2 credentials (`GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REFRESH_TOKEN`) for OTP email delivery
- **Git**

### 1. Clone the Repository

```bash
git clone https://github.com/bhanu07052007/Attendance_Manager.git
cd Attendance_Manager
```

### 2. Backend Setup

```bash
cd server
npm install
```

Create `server/.env` with your configuration (see [Environment Variables](#environment-variables)). Start the backend development server:

```bash
npm run dev
```

Or run in standard Node mode:

```bash
npm start
```

The API listens on `http://localhost:5000` (health check at `GET http://localhost:5000/`).

### 3. Frontend Setup

In a second terminal from the repository root:

```bash
npm install
```

*(Optionally create `.env` in the repository root with `VITE_API_URL=http://localhost:5000/api`; if omitted in dev mode, `src/services/api.ts` defaults to `http://localhost:5000/api`.)*

Start the Vite development server:

```bash
npm run dev
```

By default, `vite.config.ts` serves the frontend on port **`8443`** (`http://localhost:8443`).

### 4. Production Build Check (Frontend)

```bash
npm run build
npm run preview
```

### Expected Local Development Workflow
1. Ensure MongoDB Atlas allows network access from your IP.
2. Start the Express backend (`server`: `npm run dev`) — confirm console logs `MongoDB Connected Successfully!` and `Server running on http://0.0.0.0:5000`.
3. Start the Vite frontend (`npm run dev`) and open `http://localhost:8443`.
4. Sign in with an `@iiitdm.ac.in` address, retrieve the 6-digit OTP from Gmail, configure attendance targets in **Attendance Calculator**, create subjects/timetable entries in **Subjects & Timetable**, and track classes on **Dashboard** and **Absence History**.

---

## Environment Variables

> **Never commit `.env` files or expose real secrets, tokens, or database passwords.** All values below are placeholders.

### Frontend (`.env` at repository root)

| Variable | Required | Default | Example Placeholder | Description |
| :--- | :---: | :--- | :--- | :--- |
| `VITE_API_URL` | Yes (Production) | Dev: `http://localhost:5000/api` · Prod: `/api` | `https://<your-backend-service>.onrender.com/api` | Backend base URL. Trailing slashes are stripped and `/api` is appended automatically if omitted. |
| `PORT` | No | `8443` | `8443` | Local Vite dev/preview server port. |

### Backend (`server/.env`)

| Variable | Required | Default | Example Placeholder | Description |
| :--- | :---: | :--- | :--- | :--- |
| `MONGO_URI` | **Yes** | — | `mongodb+srv://<user>:<password>@<cluster-url>/<db>?retryWrites=true&w=majority` | MongoDB Atlas connection string (validated at startup). |
| `JWT_SECRET` | **Yes** | — | `<long-random-hex-secret>` | Secret used to sign and verify `HS256` JWTs (validated at startup). |
| `OTP_SECRET` | **Yes** | — | `<long-random-hex-secret>` | Secret key for HMAC-SHA256 OTP hashing (validated at startup). |
| `GOOGLE_CLIENT_ID` | **Yes (for OTP email)** | — | `<client-id>.apps.googleusercontent.com` | Google Cloud OAuth2 Client ID for Gmail API. |
| `GOOGLE_CLIENT_SECRET` | **Yes (for OTP email)** | — | `<google-client-secret>` | Google Cloud OAuth2 Client Secret. |
| `GOOGLE_REFRESH_TOKEN` | **Yes (for OTP email)** | — | `1//<refresh-token>` | OAuth2 refresh token issued with `gmail.send` scope. |
| `EMAIL_USER` | **Yes (for OTP email)** | — | `<sender@gmail.com>` | Gmail address used as the `From` sender header. |
| `NODE_ENV` | No | `development` | `production` | Controls strict CORS origin enforcement (`production` requires configured origins). |
| `PORT` | No | `5000` | `5000` | HTTP server port bound on `0.0.0.0`. |
| `ALLOWED_ORIGINS` | Yes (Production) | Dev fallback list | `https://<your-frontend-origin>` | Comma-separated allowed CORS origins (trailing slashes normalized automatically). |
| `FRONTEND_URL` | Alternative | — | `https://<your-frontend-origin>` | Combined with `ALLOWED_ORIGINS` when building the CORS allowlist. |

### Variables That Must Match Across Deployments
- `VITE_API_URL` (Frontend) must point to the deployed backend's public URL (`https://<your-backend-service>.onrender.com` or `.../api`).
- `ALLOWED_ORIGINS` and/or `FRONTEND_URL` (Backend) must include the exact deployed frontend origin (`https://<your-frontend-origin>`, matching scheme, host, and port).
- `EMAIL_USER` (Backend) must match the Google account that authorized `GOOGLE_REFRESH_TOKEN` for `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET`.

---

## Deployment Architecture

The project uses a decoupled frontend/backend deployment model:
- **Backend Web Service:** Hosted on **Render** (binds `0.0.0.0:${PORT}`, exposes `GET /` health check, enforces `NODE_ENV=production` strict CORS allowlisting).
- **Frontend Static Site:** Built with `vite build` into `dist/` (`.figma/make/deploy.json` specifies `"adapter": "static"`), consuming the deployed Render API via `VITE_API_URL`.
- **Database & Email:** Connects outbound to **MongoDB Atlas** over TLS (`MONGO_URI`) and sends OTP emails outbound over HTTPS to Google OAuth2 + Gmail API v1 (no SMTP ports required on Render).

```mermaid
flowchart LR
    User["Student Browser"]

    subgraph StaticHost["Frontend Static Site Host"]
        SPA["Built SPA (dist/)<br/>VITE_API_URL → Render Backend"]
    end

    subgraph Render["Render Web Service (server/)"]
        API["Node.js + Express 4<br/>0.0.0.0:$PORT<br/>CORS: ALLOWED_ORIGINS / FRONTEND_URL"]
    end

    subgraph Atlas["MongoDB Atlas"]
        DB[("Database Cluster<br/>MONGO_URI")]
    end

    subgraph Google["Google Cloud APIs (HTTPS)"]
        OAuth["oauth2.googleapis.com/token"]
        Gmail["gmail.googleapis.com/v1/users/me/messages/send"]
    end

    User -- "HTTPS" --> SPA
    SPA -- "HTTPS REST + Bearer JWT" --> API
    API <--> DB
    API -- "OAuth2 Refresh" --> OAuth
    API -- "Send OTP Email" --> Gmail
```

### Production Configuration Checklist
1. **Backend (Render):**
   - Root directory: `server`
   - Build command: `npm install`
   - Start command: `npm start`
   - Environment variables: `NODE_ENV=production`, `MONGO_URI`, `JWT_SECRET`, `OTP_SECRET`, `ALLOWED_ORIGINS` (and/or `FRONTEND_URL`), `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REFRESH_TOKEN`, `EMAIL_USER`.
2. **Frontend (Static Hosting):**
   - Build command: `npm run build`
   - Publish directory: `dist`
   - Environment variable: `VITE_API_URL=https://<your-backend-service>.onrender.com/api`
3. **CORS & Connectivity Verification:**
   - Confirm `GET https://<your-backend-service>.onrender.com/` returns `Attendance Manager API is running!`.
   - Open the deployed frontend, trigger `POST /api/auth/send-otp`, verify email receipt, and inspect browser DevTools to confirm requests pass CORS and carry `Authorization: Bearer <token>`.

---

## Testing and Verification

The repository includes manual verification scripts under `server/` alongside standard build and API verification workflows (no automated unit-test framework is currently configured in `package.json`).

### Included Verification Scripts

| Script | Command | Purpose |
| :--- | :--- | :--- |
| `server/test.js` | `cd server && node test.js` | Verifies standalone 6-digit OTP generation output. |
| `server/src/testEmail.js` | `cd server && node src/testEmail.js <recipient>` | Exercises live Gmail API OAuth2 token refresh and sends a test OTP email without logging the OTP value; logs the Gmail Message ID. |
| `server/src/testPersistance.js` | `cd server && node src/testPersistance.js` | Verifies MongoDB connection and `Subject` upsert/read/populate persistence for an existing student record. |
| `server/src/testModels.js` / `testOtherModels.js` | *(Early scaffolding scripts)* | Early model-import and persistence scripts retained from initial schema setup. |

### Verification Checklist
- **Frontend Production Build:** Run `npm run build` from the root directory and verify clean TypeScript/Vite bundling into `dist/`.
- **API Testing (Postman):** Verify auth routes (`/api/auth/send-otp`, `/verify-otp`, `/me`, `/logout`), subjects, timetable, extra classes (including `PATCH /:id/cancel`), attendance CRUD, `GET /api/attendance/pending`, `POST/GET /api/attendance/settings`, and `GET /api/attendance/analytics`.
- **Authentication & OTP Verification:**
  - Confirm non-`@iiitdm.ac.in` addresses return `400`.
  - Confirm new emails return `{ requiresName: true }` until a name is provided.
  - Confirm resend within 60 seconds returns `429` with `Retry-After`.
  - Confirm an OTP cannot be reused after successful verification (`404`).
  - Confirm logout immediately invalidates the JWT on subsequent `/api/auth/me` calls (`401`).
- **Attendance Calculation Verification:**
  - Mark `Present`, `Absent`, and `Cancelled` records and verify `Cancelled` changes neither numerator nor denominator.
  - Confirm duplicate marks on the same regular slot/date or extra class/date return `409`.
  - Verify `overall.pct` equals `(sum attended / sum conducted) × 100`.
- **Deployment Verification:** Confirm `GET /` on Render responds `200`, CORS accepts the deployed frontend origin, and OTP emails arrive via Gmail API OAuth2.

---

## Security Considerations

- **Passwordless Authentication:** Eliminates stored user passwords and password-reuse/credential-stuffing risks by authenticating every login with a fresh email OTP.
- **Email Domain Restriction:** Strictly validates `@iiitdm.ac.in` addresses on both client and server after trimming and lowercasing.
- **Hashed & Constant-Time OTP Handling:** 6-digit OTPs are generated with `crypto.randomInt`, stored exclusively as HMAC-SHA256 digests (`OTP_SECRET`), and verified using `crypto.timingSafeEqual`.
- **OTP Expiration & Replay Prevention:** Enforces a 5-minute lifetime (application check + MongoDB TTL index), max 5 incorrect guesses, and atomic single-use deletion via `findOneAndDelete`.
- **Rate Limiting & Cooldowns:** Applies sliding-window IP/email limits on `/send-otp` and `/verify-otp` plus a 60-second resend cooldown with `Retry-After` headers.
- **Algorithm-Locked JWT & Revocable Sessions:** Verifies tokens explicitly with `{ algorithms: ["HS256"] }`, requires a valid `jti` backed by an unrevoked, unexpired MongoDB `Session`, and revokes sessions immediately on logout.
- **Strict Student Data Isolation:** Every domain route enforces `authMiddleware` and scopes all queries, updates, and deletes to `student: req.user.id`.
- **Input & Email Header Validation:** Validates `ObjectId` formats, `HH:mm` time ranges, attendance statuses, date strings, and target percentage bounds; sanitizes MIME headers against CRLF injection (`\r` / `\n`).
- **CORS & Error Hygiene:** Strict allowlist enforcement in `NODE_ENV=production`, no stack traces returned in API error responses, startup validation for required secrets, and credential diagnostics in `emailConfig.js` that inspect formatting flags without ever logging secret values.
- **Environment Variable Protection:** `.gitignore` excludes `.env*` files, and backend secrets (`MONGO_URI`, `JWT_SECRET`, `OTP_SECRET`, OAuth credentials) are never prefixed with `VITE_` or exposed to the frontend bundle.

---

## Challenges and Technical Decisions

1. **Switching from Gmail SMTP to Gmail API OAuth2:** Standard SMTP connections can encounter cloud-host port blocks and timeout issues on Render. Commit `1094363` replaced SMTP transport with direct HTTPS calls to the **Gmail API v1** via OAuth2 (`server/src/config/emailConfig.js`), adding in-memory access-token caching (60s expiry buffer), single-flight concurrent refresh deduplication, automatic retry on `401`, and safe credential-format diagnostics.
2. **Instant Logout Revocation with Stateless JWTs:** Pure JWTs remain valid until expiry even after logout. Pairing each `HS256` token with a UUID `jti` stored in a TTL-indexed MongoDB `Session` collection gives the server immediate revocation on `POST /api/auth/logout` while supporting exact 7-day (`localStorage`) vs. 12-hour (`sessionStorage`) session lifetimes.
3. **Preventing OTP Reuse & Brute-Force Races:** Using MongoDB's atomic `findOneAndDelete` with `{ _id, otpHash, expiresAt: { $gt: now }, attempts: { $lt: 5 } }` ensures a single OTP can only succeed once even under concurrent requests, paired with HMAC-SHA256 hashing and `crypto.timingSafeEqual`.
4. **Separating One-Time Extra Classes from Recurring Timetables:** Modeling `ExtraClass` separately from `Timetable` lets students add, cancel, or delete makeup sessions on specific dates without polluting the Monday–Sunday recurring template, while partial unique indexes on `Attendance` guarantee duplicate-free tracking for both class types inside one unified collection.
5. **Cancelled-Class Consistency & Floating-Point Accuracy:** Excluding `Cancelled` records from both `totalConducted` and `attended`, syncing `ExtraClass.isCancelled` whenever attendance is marked/updated, computing weighted overall percentages server-side, and adding a `1e-9` epsilon in `Math.floor(...)` for `safeBunks` keep dashboards, history, and calculators mathematically consistent.
6. **Production CORS & API URL Normalization:** Normalizing trailing slashes on both `VITE_API_URL` (auto-appending `/api` when omitted) and backend `ALLOWED_ORIGINS` / `FRONTEND_URL` values eliminated origin mismatches and connectivity bugs between the static frontend and Render backend.

---

## Future Enhancements

The following capabilities are **not currently implemented** and represent realistic next steps:

- **Calendar Exception Management UI:** Expose CRUD APIs and UI controls for the existing `CalendarException` model so students can add institute holidays and mass cancellations directly from the app.
- **Automated Test Suite & CI:** Add automated unit and integration tests (e.g., Vitest / Jest + Supertest + MongoDB Memory Server) covering OTP flows, attendance math edge cases, and route authorization.
- **Distributed Rate Limiting:** Back the auth rate limiters with Redis for horizontal multi-instance scaling.
- **Subject Deletion Cascade / Safeguards:** Prompt or cascade related timetable, extra-class, and attendance records when deleting a subject.
- **Export & Reporting:** Support CSV/PDF export for filtered attendance history and semester analytics summaries.
- **Per-Subject Minimum Thresholds:** Allow custom required percentages per course (e.g., lab vs. theory courses).
- **Email/Push Notifications:** Scheduled evening or next-day reminders for unmarked classes in addition to the in-app dashboard reminder card.

---

## Project Information

| Attribute | Details |
| :--- | :--- |
| **Project Name** | Attendance Manager (Attendance Portal) |
| **Category** | Full-Stack Web Application |
| **Domain** | Academic Productivity / Student Management |
| **Institution** | Indian Institute of Information Technology, Design and Manufacturing (IIITDM), Kancheepuram |
| **Tech Stack** | React 19, TypeScript, Vite 8, Tailwind CSS v4, Node.js, Express 4, MongoDB Atlas, Mongoose 9, Gmail API OAuth2 |
| **Development Status** | Active / Deployed (Backend on Render, Static Frontend) |
| **Author** | Bhanu Aravapalli (`bhanu07052007` · `bhanuaravapalli1@gmail.com`) |

---

## Connect With Me

- **GitHub:** [https://github.com/bhanu07052007](https://github.com/bhanu07052007)
- **LinkedIn:** [https://www.linkedin.com/in/bhanu-aravapalli/](https://www.linkedin.com/in/bhanu-aravapalli/)
