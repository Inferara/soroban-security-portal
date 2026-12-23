// Keeps an unfinished edit in the browser tab, so it survives a reload or a new sign-in.
// The key must include the item's id, or one item's edit shows up in another item's form.
// `changedAt` is the item's lastActionAt: once the item has changed on the server, the draft
// is out of date, and restoring it would let the next save undo that change.

export const loadEditDraft = <T extends object>(key: string, changedAt?: string): T | null => {
  try {
    const draft = JSON.parse(sessionStorage.getItem(key) ?? 'null');
    return draft?.data && draft.changedAt === changedAt ? (draft.data as T) : null;
  } catch {
    return null;
  }
};

export const saveEditDraft = (key: string, changedAt: string | undefined, data: object): void =>
  sessionStorage.setItem(key, JSON.stringify({ changedAt, data }));

export const clearEditDraft = (key: string): void => sessionStorage.removeItem(key);
