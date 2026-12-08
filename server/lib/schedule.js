const { requireInput } = require('./request');

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const SCHOOL_DAYS = WEEKDAYS.slice(1, 6);
const PERIODS = [1, 2, 3, 4, 5, 6, 7, 8];
const WEEKLY_RELIEF_CAP = 4;
const ATTENDANCE_PERIODS = new Map([
  ['PRESENT', []],
  ['ABSENT', PERIODS],
  ['MORNING_HALF', PERIODS.slice(0, 4)],
  ['AFTERNOON_HALF', PERIODS.slice(4)],
]);
const dayFormatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Colombo', year: 'numeric', month: '2-digit', day: '2-digit',
});

function calendarDate(value) {
  requireInput(typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value), 'Use a date in YYYY-MM-DD format.');
  const date = new Date(`${value}T00:00:00.000Z`);
  requireInput(!Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value, 'Use a valid calendar date.');
  return date;
}

function addDays(date, days) {
  const result = new Date(date);
  result.setUTCDate(result.getUTCDate() + days);
  return result;
}

function schoolDate(instant) {
  return calendarDate(dayFormatter.format(instant));
}

function lastSchoolDay(instant = new Date()) {
  const date = schoolDate(instant);
  while (!SCHOOL_DAYS.includes(WEEKDAYS[date.getUTCDay()])) {
    date.setUTCDate(date.getUTCDate() - 1);
  }
  return date;
}

function dayRange(date, days = 1) {
  // Include rows already stored at local midnight as well as UTC date-only rows.
  const midnight = (day) => new Date(`${day.toISOString().slice(0, 10)}T00:00:00+05:30`);
  return { gte: midnight(date), lt: midnight(addDays(date, days)) };
}

function weekRange(date) {
  return dayRange(addDays(date, -((date.getUTCDay() + 6) % 7)), 7);
}

module.exports = {
  SCHOOL_DAYS, WEEKDAYS, PERIODS, WEEKLY_RELIEF_CAP, ATTENDANCE_PERIODS,
  calendarDate, schoolDate, lastSchoolDay, addDays, dayRange, weekRange,
};
