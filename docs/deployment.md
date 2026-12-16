# Deploy SmartRelief SL (SRSL-44)

Use the team's Supabase project and confirm the `public` schema matches [schema.prisma](../server/prisma/schema.prisma). From `server`, run `npx prisma db pull --print` with the team's development connection to inspect its schema. This command leaves the database schema as it is. For a new, empty development database, `npx prisma db push` creates the tables. Coordinate any schema changes on shared databases with their owner.

For an existing database, run [relief-responses.sql](../server/prisma/relief-responses.sql) and then [relief-rejection-reason.sql](../server/prisma/relief-rejection-reason.sql) in the Supabase SQL Editor before deploying the teacher response feature. If the responses table is already installed, apply only `relief-rejection-reason.sql` before deploying this update. Keep the private `relief_internal` schema outside the Supabase Data API's exposed schemas. The backend's Prisma connection uses the database owner role for this table.

## Render API

1. Create a Blueprint from this repository and the branch to deploy. [render.yaml](../render.yaml) configures a Node web service rooted at `server` and uses `/api/health` as its health check.
2. Enter the team's `DATABASE_URL` and `DIRECT_URL` from Supabase. An IPv4-compatible Session pooler URI (port 5432) works for both values for a long-running Express service. Store the values in Render's environment settings.
3. Set `CLIENT_ORIGINS` to the Vercel origin. Use comma-separated origins if you also want to allow a team preview. Enter the frontend origin when it is known.
4. After deploying, open `https://YOUR-API.onrender.com/api/health`. Use an existing team test account to verify `POST /api/auth/login` and a protected API such as `GET /api/teachers`.
5. To enable Gemini insights, add `GEMINI_API_KEY` to the Render service's environment. Set `GEMINI_MODEL` if your account uses a different model. The Node.js SDK sends an allowlisted JSON summary of aggregate counts, weekday patterns, and workload to Gemini. Teacher records, names, emails, IDs, class and subject labels, and specific dates stay on the server. The Reports page labels the insights source and shows rule-based suggestions when Gemini is unavailable.

## Vercel frontend

1. Import the same repository and select `client` as Root Directory and Vite as the framework. Use Node 22. The default build command is `npm run build` and the output directory is `dist`.
2. Set `VITE_API_URL` to the Render origin and `VITE_USE_MOCKS` to `false`. The [Vercel rewrite](../client/vercel.json) supports direct links, including `/login` and `/attendance`.
3. Open the frontend after the Render service has been idle. The startup skeleton stays visible while the health check wakes the API and shows a retry button if the check times out. Once the sign-in page appears, sign in as a test admin. Import a valid timetable CSV into free slots, save a test teacher's attendance, open **Relief Assignments**, and confirm a ranked substitute. Refresh to verify the saved assignment.

## API and import behavior

The CRUD routes are `/api/teachers`, `/api/subjects`, `/api/classes`, and `/api/timetable`. Admins can manage individual lessons from **Master Timetable** or import a CSV. Attendance uses `/api/attendance`. The relief view loads `/api/relief/pending` by date and `/api/reliefs` by range. Candidate ranking uses `/api/relief/:id/candidates`, and confirmation uses `POST /api/relief/assign`.

Upload the timetable template as the multipart `file` to `POST /api/timetable/import`. The import adds new timetable slots in one transaction. Invalid rows or overlaps reject the entire file with row-level errors.

Ranking uses a weekly cap of four, awards zero special-duty points on a conflict, and follows the mock's present-by-default rule for teachers whose attendance is unmarked.

Sign in as the assigned teacher and open **My dashboard** to see the relief duty highlighted in the daily timetable. `GET /api/teacher/today` derives the teacher ID from the session and shows the latest Sri Lankan school day. An admin can open **Reports & AI Insights** and choose a date range that includes the test data. `GET /api/reports` and `GET /api/reports/insights` accept inclusive `from` and `to` values in `YYYY-MM-DD` format for ranges up to 366 days.

Open **Notifications** as the assigned teacher to accept the duty or reject it with a PDF, JPEG, PNG, or WebP file up to 5 MB and an optional written reason of up to 500 characters. The inbox polls every 30 seconds while the app is open. On rejection, the duty returns to **Pending Relief** so the admin can reassign it. From the admin queue, **Rejection evidence** shows the reason and lets the admin download the attachment. The teacher who rejected the duty is excluded from its next candidate list.
