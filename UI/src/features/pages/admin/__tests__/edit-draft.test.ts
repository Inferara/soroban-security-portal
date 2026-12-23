import { describe, it, expect, beforeEach } from 'vitest';
import { clearEditDraft, loadEditDraft, saveEditDraft } from '../edit-draft';

describe('edit draft', () => {
  beforeEach(() => sessionStorage.clear());

  it('returns what was saved for the same item and version', () => {
    saveEditDraft('report_1', 'v1', { name: 'A' });
    expect(loadEditDraft('report_1', 'v1')).toEqual({ name: 'A' });
  });

  it('works for an item without a change date', () => {
    saveEditDraft('report_1', undefined, { name: 'A' });
    expect(loadEditDraft('report_1', undefined)).toEqual({ name: 'A' });
  });

  it('returns nothing for another item, a changed item or a cleared draft', () => {
    saveEditDraft('report_1', 'v1', { name: 'A' });
    expect(loadEditDraft('report_2', 'v1')).toBeNull();
    expect(loadEditDraft('report_1', 'v2')).toBeNull();
    clearEditDraft('report_1');
    expect(loadEditDraft('report_1', 'v1')).toBeNull();
  });

  it.each(['not json', 'null', '"text"', '{"name":"A"}'])('ignores an unreadable draft: %s', (raw) => {
    sessionStorage.setItem('report_1', raw);
    expect(loadEditDraft('report_1', undefined)).toBeNull();
  });
});
