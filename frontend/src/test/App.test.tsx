import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '@/App';

describe('ArthGuard V2 Workspace', () => {
  it('collapses the sidebar, expands the workspace, and restores navigation with focus', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByRole('button', { name: 'ArthEquity' }));
    await user.click(screen.getByRole('button', { name: 'Close sidebar' }));
    expect(screen.queryByRole('complementary', { name: 'Workspace sidebar' })).not.toBeInTheDocument();
    expect(screen.getByRole('main').parentElement).toHaveClass('sidebar-collapsed');
    const reopen = screen.getByRole('button', { name: 'Open sidebar' });
    expect(reopen).toHaveFocus();
    expect(screen.getByRole('heading', { level: 1, name: 'Language equity' })).toBeVisible();
    await user.keyboard('{Enter}');
    expect(screen.getByRole('complementary', { name: 'Workspace sidebar' })).toBeVisible();
    expect(screen.getByRole('button', { name: 'Close sidebar' })).toHaveFocus();
    expect(screen.getByRole('main').parentElement).not.toHaveClass('sidebar-collapsed');
    expect(screen.getByRole('button', { name: 'ArthEquity' })).toHaveAttribute('aria-current', 'page');
  });
  it('shows contextual help on hover and hides it when the pointer leaves', async () => {
    const user = userEvent.setup();
    render(<App />);
    const help = screen.getByRole('button', { name: 'About Matched clauses' });
    await user.hover(help);
    expect(screen.getByRole('region', { name: 'Matched clauses' })).toBeVisible();
    await user.unhover(help);
    expect(screen.queryByRole('region', { name: 'Matched clauses' })).not.toBeInTheDocument();
  });
  it('opens contextual help by keyboard and dismisses it with Escape or an outside click', async () => {
    const user = userEvent.setup();
    render(<App />);
    const help = screen.getByRole('button', { name: 'About Matched clauses' });
    expect(help).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByRole('region', { name: 'Matched clauses' })).not.toBeInTheDocument();
    help.focus();
    await user.keyboard('{Enter}');
    expect(screen.getByRole('region', { name: 'Matched clauses' })).toHaveTextContent('A match may still contain different amounts');
    await user.keyboard('{Escape}');
    expect(help).toHaveFocus();
    expect(help).toHaveAttribute('aria-expanded', 'false');
    await user.click(help);
    await user.click(screen.getByRole('heading', { name: 'Document review', level: 1 }));
    expect(help).toHaveAttribute('aria-expanded', 'false');
  });
  it('filters evidence through the visual priority cards and toggles back', async () => {
    const user = userEvent.setup();
    render(<App />);

    const priority = screen.getByRole('button', { name: /High priority.*rows/i });
    expect(priority).toHaveAttribute('aria-pressed', 'false');
    await user.click(priority);
    expect(priority).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByLabelText('Filter by severity')).toHaveValue('high');

    await user.click(priority);
    expect(priority).toHaveAttribute('aria-pressed', 'false');
    expect(screen.getByLabelText('Filter by severity')).toHaveValue('all');
    expect(screen.getByRole('img', { name: '0% of evidence rows reviewed' })).toBeInTheDocument();
  });
  beforeEach(() => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response('Not found', { status: 404 }),
    );
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('displays explicit synthetic demo banner and government findings by default', async () => {
    render(<App />);

    await waitFor(() => {
      expect(
        screen.getByText(/DEMO MODE — LABELLED SYNTHETIC FIXTURES/i),
      ).toBeInTheDocument();
    });
    expect(screen.getAllByText(/Rs\. 50,000/i).length).toBeGreaterThan(0);
    expect(screen.getByText(/50000 INR/i)).toBeInTheDocument();
  });

  it('switches to Wikipedia fixture with knowledge-gap terminology and disables ArthRights', async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(
      screen.getByRole('button', { name: /Sample Wikipedia Extracts/i }),
    );

    expect(
      screen.getByText(/Wikipedia Mode: Gaps ≠ Translation Errors/i),
    ).toBeInTheDocument();
    expect(
      screen.getAllByText(/Knowledge coverage gap/i).length,
    ).toBeGreaterThan(0);

    await user.click(screen.getByRole('button', { name: /ArthRights/i }));
    expect(
      screen.getByText(/ArthRights — Disabled in Wikipedia Mode/i),
    ).toBeInTheDocument();
  });

  it('shows ArthEquity alignment estimate disclaimer and section coverage', async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(screen.getByRole('button', { name: /ArthEquity/i }));

    expect(
      screen.getByText(/Alignment-based coverage estimate — not translation accuracy/i),
    ).toBeInTheDocument();
    expect(screen.getAllByText('60.0%').length).toBe(2);
    expect(screen.getByText('Financial Benefits')).toBeInTheDocument();
  });

  it('shows Evaluation pending in ArthLab when no measured benchmark JSON exists', async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(screen.getByRole('button', { name: /ArthLab/i }));

    await waitFor(() => {
      expect(screen.getAllByText(/Evaluation pending/i).length).toBeGreaterThan(0);
    });
    expect(screen.getByText('0.99792')).toBeInTheDocument();
  });

  it('does not silently fall back to Demo mode when Live API audit fails', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(
      new TypeError('Network error'),
    );
    const user = userEvent.setup();
    render(<App />);

    await user.click(screen.getByRole('button', { name: /Live API/i }));
    await user.click(
      screen.getByRole('button', { name: /Analyse via Live API/i }),
    );

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(
        /Unable to reach ArthGuard backend/i,
      );
    });
    expect(screen.getByText(/LIVE API MODE:/i)).toBeInTheDocument();
  });
});
