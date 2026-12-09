const { test } = require('node:test');
const assert = require('node:assert/strict');
const { buildReport } = require('../lib/report');
const { anonymizeReport } = require('../lib/reportAnonymizer');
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

const privateReport = {
  ...report,
  attendance: [{ user_id: 11, full_name: 'Private Teacher', email: 'private@example.test' }],
  kpis: { ...report.kpis, school_id: 54123, staff: ['Private Teacher'] },
  weekday: report.weekday.map((row) => ({ ...row, user_id: 11, date: '2026-12-07' })),
  bands: [...report.bands, { id: 'private@example.test', count: 1 }],
  topGrade: { ...report.topGrade, class_name: 'Private Section' },
};

test('anonymizer keeps only approved aggregate fields and labels', () => {
  const input = {
    ...privateReport,
    kpis: { ...privateReport.kpis, overCap: 'Private Teacher' },
    weekday: [...privateReport.weekday, { day: 'Private Section', days: 1 }],
  };
  assert.deepEqual(anonymizeReport(input), {
    totals: {
      absenceDays: 1.5, fullDays: 1, halfDays: 1, reliefsAssigned: 1, pending: 1,
      teacherCount: 2, weeks: 2, coverage: 0.5, avgReliefLoad: 0.25, equityScore: 0.5,
    },
    absencesByWeekday: [
      { day: 'Monday', days: 1.5 }, { day: 'Tuesday', days: 0 }, { day: 'Wednesday', days: 0 },
      { day: 'Thursday', days: 0 }, { day: 'Friday', days: 0 },
    ],
    workload: [
      { band: 'light', teachers: 2 }, { band: 'balanced', teachers: 0 },
      { band: 'ceiling', teachers: 0 }, { band: 'over', teachers: 0 },
    ],
    weeklyReliefLimit: 4,
    topGrade: { grade: 10, share: 1 },
  });
  assert.equal(anonymizeReport({ ...input, topGrade: { grade: 'Private Section', share: 1 } }).topGrade, null);
});

test('reports school-calendar absences and coverage without counting duplicate attendance', () => {
  assert.equal(report.kpis.absenceDays, 1.5);
  assert.equal(report.kpis.weeks, 2);
  assert.equal(report.kpis.avgReliefLoad, 0.25);
  assert.equal(report.kpis.coverage, 0.5);
  assert.equal(report.weekday[0].day, 'Monday');
  assert.equal(report.weekday[0].days, 1.5);
  assert.equal(report.affectedClasses[0].label, '10-A');
});

test('sends the prompt and anonymized JSON through the SDK and falls back on provider errors', async (t) => {
  const previousKey = process.env.GEMINI_API_KEY;
  const previousModel = process.env.GEMINI_MODEL;
  process.env.GEMINI_API_KEY = 'test-only';
  process.env.GEMINI_MODEL = 'gemini-test-model';
  t.after(() => {
    if (previousKey === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = previousKey;
    if (previousModel === undefined) delete process.env.GEMINI_MODEL;
    else process.env.GEMINI_MODEL = previousModel;
  });

  let request;
  const fetchMock = t.mock.method(globalThis, 'fetch', async (url, options) => {
    request = new Request(url, options);
    return Response.json({ candidates: [{ content: { parts: [{ text: 'Keep one standby teacher on Mondays.' }] } }] });
  });
  const generated = await getReportInsights(privateReport);
  assert.equal(fetchMock.mock.callCount(), 1);
  assert.equal(generated.source, 'gemini');
  assert.match(generated.insights[0].markdown, /standby/);
  assert.equal(new URL(request.url).hostname, 'generativelanguage.googleapis.com');
  assert.match(request.url, /\/models\/gemini-test-model:generateContent$/);
  assert.equal(request.headers.get('x-goog-api-key'), 'test-only');
  const body = await request.json();
  assert.match(body.systemInstruction.parts[0].text, /up to three practical timetable/);
  assert.deepEqual(JSON.parse(body.contents[0].parts[0].text), anonymizeReport(privateReport));
  assert.doesNotMatch(JSON.stringify(body), /Private Teacher|private@example\.test|Private Section|2026-12-07|10-A|Example Science|user_id|school_id|affectedClasses/);

  fetchMock.mock.mockImplementation(async () => Response.json({ error: { message: 'Unavailable' } }, { status: 503 }));
  t.mock.method(console, 'warn', () => {});
  const fallback = await getReportInsights(report);
  assert.equal(fallback.source, 'rules');
  assert.match(fallback.insights[0].title, /Monday/);

  delete process.env.GEMINI_API_KEY;
  const withoutKey = await getReportInsights(report);
  assert.deepEqual(withoutKey, fallback);
  assert.equal(fetchMock.mock.callCount(), 2);
});
