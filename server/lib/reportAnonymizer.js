const { SCHOOL_DAYS, WEEKLY_RELIEF_CAP } = require('./schedule');

const METRICS = [
  'absenceDays', 'fullDays', 'halfDays', 'reliefsAssigned', 'pending',
  'teacherCount', 'weeks', 'coverage', 'avgReliefLoad', 'equityScore', 'overCap',
];
const WORKLOAD_BANDS = ['light', 'balanced', 'ceiling', 'over'];

function anonymizeReport(report) {
  // Construct the provider payload from approved aggregate fields only.
  const totals = Object.fromEntries(METRICS
    .map((key) => [key, report.kpis[key]])
    .filter(([, value]) => Number.isFinite(value)));
  const absencesByWeekday = SCHOOL_DAYS.flatMap((day) => {
    const days = report.weekday.find((row) => row.day === day)?.days;
    return Number.isFinite(days) ? [{ day, days }] : [];
  });
  const workload = WORKLOAD_BANDS.flatMap((band) => {
    const teachers = report.bands.find((row) => row.id === band)?.count;
    return Number.isFinite(teachers) ? [{ band, teachers }] : [];
  });
  const { grade, share } = report.topGrade ?? {};
  const hasTopGrade = Number.isInteger(grade) && grade >= 1 && grade <= 13
    && Number.isFinite(share) && share >= 0 && share <= 1;

  return {
    totals,
    absencesByWeekday,
    workload,
    weeklyReliefLimit: WEEKLY_RELIEF_CAP,
    topGrade: hasTopGrade ? { grade, share } : null,
  };
}

module.exports = { anonymizeReport };
