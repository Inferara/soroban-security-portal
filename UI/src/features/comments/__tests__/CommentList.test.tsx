import { describe, it, expect, vi } from 'vitest';
import { Route, Routes } from 'react-router-dom';
import { render, screen, waitFor, userEvent, createMockAuth } from '../../../__tests__/test-utils';
import { CommentList } from '../CommentList';
import { CommentEntityType } from '../../../api/soroban-security-portal/models/comment';

vi.mock('../../../components/MarkdownEditor', () => ({
  MarkdownEditor: ({ value, onChange, label }: { value: string; onChange: (v: string) => void; label?: string }) => (
    <textarea aria-label={label} value={value} onChange={(e) => onChange(e.target.value)} />
  ),
}));

vi.mock('../../../api/soroban-security-portal/soroban-security-portal-api', () => ({
  getCommentsCall: vi.fn().mockResolvedValue([]),
  getCommentCountCall: vi.fn().mockResolvedValue(0),
  addCommentCall: vi.fn(),
  deleteCommentCall: vi.fn(),
  voteCommentCall: vi.fn().mockResolvedValue({ upvoteCount: 0, downvoteCount: 0, currentUserVote: null }),
  editCommentCall: vi.fn(),
}));

describe('CommentList', () => {
  it('shows empty state when there are no comments', async () => {
    render(<CommentList entityType={CommentEntityType.Report} entityId={9} />);
    await waitFor(() => expect(screen.getByText(/No comments yet/i)).toBeInTheDocument());
  });

  it('shows the login CTA when unauthenticated', async () => {
    render(<CommentList entityType={CommentEntityType.Report} entityId={9} />);
    await waitFor(() => expect(screen.getByRole('button', { name: /log in to comment/i })).toBeInTheDocument());
  });

  it('navigates to the login page when the login CTA is clicked', async () => {
    const auth = createMockAuth();
    render(
      <Routes>
        <Route path="/report/:id" element={<CommentList entityType={CommentEntityType.Report} entityId={9} />} />
        <Route path="/login" element={<div>Login page</div>} />
      </Routes>,
      { auth, useMemoryRouter: true, initialEntries: ['/report/9'] },
    );

    await userEvent.click(await screen.findByRole('button', { name: /log in to comment/i }));

    expect(screen.getByText('Login page')).toBeInTheDocument();
    expect(auth.signinRedirect).not.toHaveBeenCalled();
  });
});
