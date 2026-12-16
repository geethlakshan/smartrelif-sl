import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import ReliefAssignmentsPage from './ReliefAssignmentsPage';
import DashboardPage from './DashboardPage';
import { db, resetMockDatabase } from '../../services/mockStore';
import * as reliefService from '../../services/reliefService';

describe('Relief Assignments (SRSL-59)', () => {
  beforeEach(() => resetMockDatabase());

  it('ranks candidates with five score pills and assigns the chosen teacher', async () => {
    const user = userEvent.setup();
    render(<MemoryRouter initialEntries={['/relief']}><ReliefAssignmentsPage /></MemoryRouter>);

    const pendingTab = await screen.findByRole('tab', { name: /Pending Relief/ });
    const before = Number(within(pendingTab).getByText(/^\d+$/).textContent);

    await user.click(screen.getAllByRole('button', { name: 'Find Relief' })[0]);
    const options = await screen.findAllByRole('option');
    expect(options.length).toBeGreaterThan(0);
    expect(within(options[0]).getAllByText(/\/ (30|15|10) pts/)).toHaveLength(5);

    await user.click(options[0]);
    await user.click(screen.getByRole('button', { name: 'Confirm & Notify Teacher' }));

    expect(await screen.findByRole('dialog', { name: 'Relief Assigned Successfully' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Done' }));
    expect(await within(screen.getByRole('tab', { name: /Pending Relief/ })).findByText(String(before - 1))).toBeInTheDocument();
  });

  it('uses email to distinguish candidates with the same name and verify the assignee', async () => {
    const user = userEvent.setup();
    const teachers = db().teachers.slice(0, 2);
    for (const teacher of teachers) teacher.full_name = 'Same Staff Name';
    vi.spyOn(reliefService, 'getCandidates').mockResolvedValueOnce(teachers.map((teacher) => ({
      teacher: { user_id: teacher.user_id, full_name: teacher.full_name },
      total: 55,
      weeklyReliefs: 0,
      breakdown: { availability: 30, subject: 0, grade: 0, workload: 15, specialDuty: 10 },
    })));

    render(<MemoryRouter><ReliefAssignmentsPage /></MemoryRouter>);
    await user.click((await screen.findAllByRole('button', { name: 'Find Relief' }))[0]);

    const options = await screen.findAllByRole('option', { name: /Same Staff Name/ });
    expect(within(options[0]).getByText(teachers[0].email)).toBeInTheDocument();
    await user.click(within(options[1]).getByText(teachers[1].email));
    const confirmation = screen.getByRole('region', { name: 'Confirm assignment' });
    expect(within(confirmation).getByText(teachers[1].email)).toBeInTheDocument();
    await user.click(within(confirmation).getByRole('button', { name: 'Confirm & Notify Teacher' }));

    await screen.findByRole('dialog', { name: 'Relief Assigned Successfully' });
    await user.click(screen.getByRole('button', { name: 'Done' }));
    await user.click(screen.getByRole('tab', { name: /Assigned Today/ }));
    expect(await screen.findByText(teachers[1].email)).toBeInTheDocument();
  });
});

describe('Dashboard pending widget (SRSL-60)', () => {
  beforeEach(() => resetMockDatabase());

  it('lists pending reliefs with Find Relief buttons', async () => {
    render(<MemoryRouter><DashboardPage /></MemoryRouter>);
    expect(await screen.findByRole('heading', { name: /Pending Relief Assignments/ })).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: 'Find Relief' }).length).toBeGreaterThan(0);
  });
});

describe('Empty substitute arrays (SRSL-76)', () => {
  beforeEach(() => {
    resetMockDatabase();
    vi.restoreAllMocks();
  });

  it('shows empty state when no substitute candidates are available', async () => {
    const user = userEvent.setup();
    vi.spyOn(reliefService, 'getCandidates').mockResolvedValueOnce([]);

    render(<MemoryRouter initialEntries={['/relief']}><ReliefAssignmentsPage /></MemoryRouter>);
    await user.click((await screen.findAllByRole('button', { name: 'Find Relief' }))[0]);

    expect(await screen.findByText(/No teacher is free for this period/i)).toBeInTheDocument();
  });
});
