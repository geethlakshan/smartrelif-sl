import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { waitForServer } from '../../services/serverStartup';
import ServerStartup from './ServerStartup';

vi.mock('../../services/serverStartup', () => ({ waitForServer: vi.fn() }));

describe('ServerStartup', () => {
  afterEach(() => vi.resetAllMocks());

  it('shows the startup skeleton until the API is ready', async () => {
    const startup = Promise.withResolvers();
    waitForServer.mockReturnValue(startup.promise);

    render(<ServerStartup><p>Sign-in form</p></ServerStartup>);

    expect(screen.getByRole('status')).toHaveTextContent('Starting SmartRelief SL');
    expect(screen.queryByText('Sign-in form')).toBeNull();
    await act(async () => startup.resolve());
    expect(screen.getByText('Sign-in form')).toBeInTheDocument();
  });

  it('lets the user retry a failed startup', async () => {
    waitForServer
      .mockRejectedValueOnce(new Error('The server took too long to start.'))
      .mockResolvedValueOnce(undefined);

    render(<ServerStartup><p>Sign-in form</p></ServerStartup>);

    expect(await screen.findByRole('alert')).toHaveTextContent('The server took too long');
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('Sign-in form')).toBeInTheDocument();
    expect(waitForServer).toHaveBeenCalledTimes(2);
  });
});
