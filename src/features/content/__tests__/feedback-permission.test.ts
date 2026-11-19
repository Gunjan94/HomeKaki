import { can } from '@/core/session/permissions';
import { canReviewFeedback } from '../domain/feedback';

jest.mock('@/core/session/permissions', () => ({ ...jest.requireActual('@/core/session/permissions'), can: jest.fn(() => true) }));

describe('feedback review permission', () => {
  it('follows the permissions table (content.reviewFeedback) instead of hard-coded roles', () => {
    expect(canReviewFeedback('helper')).toBe(true);
    expect(can).toHaveBeenCalledWith('helper', 'content.reviewFeedback');
  });
});
