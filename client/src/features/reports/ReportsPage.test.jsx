import { beforeEach, describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import ReportsPage from './ReportsPage';
import { resetMockDatabase } from '../../services/mockStore';

describe('Reports & AI Insights (SRSL-72)', () => {
  beforeEach(() => resetMockDatabase(new Date(2026, 10, 27)));

  it('shows KPIs, workload bands, affected classes and AI insights', async () => {
    render(
      <MemoryRouter initialEntries={['/reports?from=2026-11-01&to=2026-11-27']}>
        <ReportsPage />
      </MemoryRouter>,
    );
    expect(await screen.findByText('Teacher absences')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /Faculty workload distribution/ })).toBeInTheDocument();
    expect(screen.getAllByRole('progressbar')).toHaveLength(4);
    expect(screen.getByRole('table', { name: 'Absence days by weekday' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Export Official Report (PDF)' })).toBeEnabled();
    expect(await screen.findByRole('heading', { name: 'Workload equity check' })).toBeInTheDocument();
  });

  it('shows an empty state for a range with no records', async () => {
    render(
      <MemoryRouter initialEntries={['/reports?from=2025-01-01&to=2025-01-31']}>
        <ReportsPage />
      </MemoryRouter>,
    );
    expect(
      await screen.findByText('No attendance or relief records in this range', {}, { timeout: 5000 }),
    ).toBeInTheDocument();
  });
});
