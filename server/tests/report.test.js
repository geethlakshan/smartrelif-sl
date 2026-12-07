const { test } = require('node:test');
const assert = require('node:assert/strict');
const { buildReport } = require('../lib/report');
const { getReportInsights } = require('../lib/reportInsights');
const { calendarDate } = require('../lib/schedule');

const from = calendarDate('2026-12-07');
const to = calendarDate('2026-12-14');
const localMonday = new Date('2026-12-06T18:30:00Z');
const timetable = {
  class_id: 1,
  class_room: { grade: 10, section: 'A' },
  subject: { subject_name: 'Example Science' },
};
const report = buildReport({
  teachers: [{ user_id: 11 }, { user_id: 99 }],
  attendance: [
    { user_id: 11, date: localMonday, status: 'ABSENT' },
    { user_id: 11, date: from, status: 'MORNING_HALF' },
    { user_id: 99, date: to, status: 'ABSENT' },
  ],
  reliefs: [
    { user_id: 11, date: localMonday, status: 'ASSIGNED', timetable },
    { user_id: null, date: to, status: 'PENDING', timetable },
  ],
}, from, to);

test('reports school-calendar absences and coverage without counting duplicate attendance', () => {
  assert.equal(report.kpis.absenceDays, 1.5);
  assert.equal(report.kpis.weeks, 2);
  assert.equal(report.kpis.avgReliefLoad, 0.25);
  assert.equal(report.kpis.coverage, 0.5);
  assert.equal(report.weekday[0].day, 'Monday');
  assert.equal(report.weekday[0].days, 1.5);
  assert.equal(report.affectedClasses[0].label, '10-A');
});

test('sends aggregate data to Gemini and falls back on provider errors', async (t) => {
  const previousKey = process.env.GEMINI_API_KEY;
  process.env.GEMINI_API_KEY = 'test-only';
  t.after(() => {
    if (previousKey === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = previousKey;
  });

  const fetchMock = t.mock.method(globalThis, 'fetch', async (url, options) => {
    assert.equal(new URL(url).hostname, 'generativelanguage.googleapis.com');
    assert.equal(options.headers['x-goog-api-key'], 'test-only');
    assert.doesNotMatch(options.body, /10-A|Example Science|user_id|affectedClasses/);
    return Response.json({ candidates: [{ content: { parts: [{ text: 'Keep one standby teacher on Mondays.' }] } }] });
  });
  const generated = await getReportInsights(report);
  assert.equal(fetchMock.mock.callCount(), 1);
  assert.equal(generated.source, 'gemini');
  assert.match(generated.insights[0].markdown, /standby/);

  fetchMock.mock.mockImplementation(async () => new Response(null, { status: 503 }));
  t.mock.method(console, 'warn', () => {});
  const fallback = await getReportInsights(report);
  assert.equal(fallback.source, 'rules');
  assert.match(fallback.insights[0].title, /Monday/);
});
