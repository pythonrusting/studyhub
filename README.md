# StudyHub — Free Student & Teacher Workspace

StudyHub is a 100% free, clean, distraction-free web application built with **Next.js**, **TypeScript**, **Tailwind CSS**, and **SQLite** (`node:sqlite`).

## Features

- **Email + OTP Authentication**: Passwordless 6-digit one-time passcode login with HMAC-hashed OTPs, rate limiting, attempt limits, and `HttpOnly` sessions.
- **Sticky Notes**: Create, pin, edit, search, and color-code quick study reminders.
- **Syllabus & Backlog Tracker**: Organize subjects and chapters (`Covered`, `In Progress`, `Backlog Pending`) with completion progress and priority levels.
- **AI Quiz & Chapter Problems**: Generate interactive 5-question quizzes or 4 step-by-step practice problems powered by the **Google Gemini Free Tier** (with an automatic built-in offline fallback).
- **Presentation Prep Board**: Multi-slide canvas with freehand pen, boxes, text labels, undo, and full-screen Present Mode.
- **Books & PDF Library**: Upload PDFs (up to 25 MB) with magic-byte validation and read them in the built-in viewer.

## Getting Started

1. Install dependencies:
   ```bash
   npm install
   ```
2. (Optional) Copy `.env.example` to `.env.local` to add your free `GEMINI_API_KEY` or SMTP credentials:
   ```bash
   cp .env.example .env.local
   ```
   Without any `.env` configuration, StudyHub runs out of the box using **Dev Preview OTP** and the **built-in offline quiz/problem engine**.
3. Run the development server:
   ```bash
   npm run dev
   ```
4. Open [http://localhost:3000](http://localhost:3000).
