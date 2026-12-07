import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import App from '../../App';
import MasterTimetablePage from './MasterTimetablePage';

describe('Master Timetable (SRSL-99)', () => {
  it('renders periods 1-8 across Mon-Fri with the interval row', async () => {
    render(<MemoryRouter initialEntries={['/timetable']}><App /></MemoryRouter>);
    expect(screen.getByRole('button', { name: 'Upload Timetable CSV' })).toBeInTheDocument();
    expect(await screen.findByText('Period 8')).toBeInTheDocument();
    for (const day of ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday']) {
      expect(screen.getByRole('columnheader', { name: new RegExp(day) })).toBeInTheDocument();
    }
    expect(screen.getByText('INTERVAL')).toBeInTheDocument();
    expect(screen.getByText(/11:00 AM – 11:40 AM/)).toBeInTheDocument();
    expect(screen.getByText('Passed')).toBeInTheDocument();
  });

  it('switches to Teacher View', async () => {
    const user = userEvent.setup();
    render(<MemoryRouter initialEntries={['/timetable']}><MasterTimetablePage /></MemoryRouter>);
    await screen.findByText('Period 8');
    await user.click(screen.getByRole('button', { name: 'Teacher View' }));
    expect(screen.getByRole('combobox', { name: 'Teacher' })).toBeInTheDocument();
  });
});
