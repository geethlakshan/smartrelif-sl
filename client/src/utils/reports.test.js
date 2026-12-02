import { describe, expect, it } from 'vitest';
import { absenceWeight, buildReport, gini, heuristicInsights } from './reports';
import { createMockDatabase } from '../services/mockData';

describe('gini', () => {
  it('is 0 for an even spread and grows as work concentrates', () => {
    expect(gini([2, 2, 2, 2])).toBe(0);
    expect(gini([0, 0, 0, 8])).toBeCloseTo(0.75);
    expect(gini([])).toBe(0);
    expect(gini([0, 0])).toBe(0);
  });
});

describe('absenceWeight', () => {
  it('counts half-days as 0.5', () => {
    expect(absenceWeight('ABSENT')).toBe(1);
    expect(absenceWeight('MORNING_HALF')).toBe(0.5);
    expect(absenceWeight('PRESENT')).toBe(0);
  });
});

describe('buildReport', () => {
  const ref = new Date(2026, 10, 27); // Fri 27 Nov 2026
  const db = createMockDatabase(ref);
  const report = buildReport(db, new Date(2026, 10, 1), ref);

  it('adds weekday absences up to the KPI total', () => {
    const sum = report.weekday.reduce((s, d) => s + d.days, 0);
    expect(sum).toBe(report.kpis.absenceDays);
    expect(report.weekday.map((d) => d.short)).toEqual(['Mon', 'Tue', 'Wed', 'Thu', 'Fri']);
  });

  it('puts every teacher in exactly one workload band and never over the cap', () => {
    expect(report.bands.reduce((s, b) => s + b.count, 0)).toBe(db.teachers.length);
    expect(report.kpis.overCap).toBe(0);
  });

  it('ranks the most affected classes by relief periods', () => {
    const totals = report.affectedClasses.map((c) => c.reliefPeriods);
    expect(totals).toEqual([...totals].sort((a, b) => b - a));
    expect(report.affectedClasses.length).toBeLessThanOrEqual(4);
  });

  it('ignores records outside the range', () => {
    const empty = buildReport(db, new Date(2025, 0, 1), new Date(2025, 0, 31));
    expect(empty.kpis.absenceDays).toBe(0);
    expect(empty.kpis.reliefsAssigned).toBe(0);
    expect(empty.peakDay).toBeNull();
  });

  it('produces Markdown insight cards', () => {
    const cards = heuristicInsights(report);
    expect(cards.map((c) => c.id)).toEqual(['peak-day', 'grade-reserve', 'equity']);
    expect(cards[0].markdown).toMatch(/\*\*\d+% of all teacher absence days\*\*/);
  });
});
