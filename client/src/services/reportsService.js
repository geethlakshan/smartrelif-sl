/**
 * Reports & AI Insights (SRSL-72 frontend).
 *
 * Expected endpoints (backend):
 *   GET /api/reports?from=YYYY-MM-DD&to=YYYY-MM-DD           -> { success, report }   (same shape as buildReport)
 *   GET /api/reports/insights?from=YYYY-MM-DD&to=YYYY-MM-DD  -> { success, insights: [{ id, title, tag, markdown }] }
 *
 * The insights endpoint is where the backend calls Gemini. The text comes back
 * as Markdown and is shown with the safe <Markdown> renderer (SRSL-73).
 */
import { api, USE_MOCKS } from './api';
import { db, delay, clone } from './mockStore';
import { toISODate } from '../utils/dates';
import { buildReport, heuristicInsights } from '../utils/reports';

const qs = (from, to) => `from=${toISODate(from)}&to=${toISODate(to)}`;

export async function getReport(from, to) {
  if (!USE_MOCKS) return (await api.get(`/api/reports?${qs(from, to)}`)).report;
  await delay();
  return clone(buildReport(db(), from, to));
}

export async function getInsights(from, to) {
  if (!USE_MOCKS) return (await api.get(`/api/reports/insights?${qs(from, to)}`)).insights;
  await delay(600); // AI calls are slower; shows the loading state
  return heuristicInsights(buildReport(db(), from, to));
}
