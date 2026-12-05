import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import Markdown from './Markdown';

describe('Markdown (SRSL-73)', () => {
  it('renders bold text and lists', () => {
    render(<Markdown>{'Peak on **Monday**\n\n- one\n- two'}</Markdown>);
    expect(screen.getByText('Monday').tagName).toBe('STRONG');
    expect(screen.getAllByRole('listitem')).toHaveLength(2);
  });

  it('never renders raw HTML from the AI response', () => {
    const { container } = render(<Markdown>{'Hi <img src=x onerror="alert(1)"> <script>alert(1)</script>'}</Markdown>);
    expect(container.querySelector('img')).toBeNull();
    expect(container.querySelector('script')).toBeNull();
  });

  it('drops javascript: links but keeps web links', () => {
    render(<Markdown>{'[bad](javascript:alert(1)) and [good](https://moe.gov.lk)'}</Markdown>);
    expect(screen.getByText('bad').getAttribute('href')).toBe('');
    expect(screen.getByText('good')).toHaveAttribute('href', 'https://moe.gov.lk');
    expect(screen.getByText('good')).toHaveAttribute('rel', 'noopener noreferrer');
  });
});
