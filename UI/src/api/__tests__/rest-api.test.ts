import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import axios from 'axios';
import RestApi, { ApiError, AUTH_FAILURE_EVENT } from '../rest-api';
import { showError } from '../../features/dialog-handler/dialog-handler';

vi.mock('axios');
vi.mock('../../features/dialog-handler/dialog-handler', () => ({ showError: vi.fn() }));

const fail = (status: number | undefined, data?: unknown) =>
  vi.mocked(axios.request).mockRejectedValueOnce({ message: 'it failed', response: status && { status, data } });

const request = () => new RestApi('http://portal.example', '').request('api/v1/reports/1').catch(e => e);

const shown = async () => {
  const error = await request();
  expect(error).toBeInstanceOf(ApiError);
  return [vi.mocked(showError).mock.lastCall![0], error.status];
};

describe('RestApi errors', () => {
  beforeEach(() => vi.mocked(axios.request).mockReset());

  it('shows text whatever the server answers', async () => {
    fail(404, { type: 'https://example.com', title: 'Not Found', status: 404 });
    expect(await shown()).toEqual(['Not Found', 404]);
    fail(400, { title: 'Bad Request', detail: 'The name is too long' });
    expect(await shown()).toEqual(['The name is too long', 400]);
    fail(400, { message: 'Try again' });
    expect(await shown()).toEqual(['Try again', 400]);
    fail(400, 'Report data is required.');
    expect(await shown()).toEqual(['Report data is required.', 400]);
    for (const data of ['', null, undefined, {}, [], 7, { message: { nested: true } }]) {
      fail(500, data);
      expect(await shown()).toEqual(['Error: it failed', 500]);
    }
    fail(undefined);
    expect(await shown()).toEqual(['Error: it failed', undefined]);
  });

  describe('that are about the session', () => {
    const onAuthFailure = vi.fn();
    beforeEach(() => window.addEventListener(AUTH_FAILURE_EVENT, onAuthFailure));
    afterEach(() => window.removeEventListener(AUTH_FAILURE_EVENT, onAuthFailure));

    const expectError = async (text: string) => {
      const error = await request();
      expect(error).toBeInstanceOf(Error);
      expect(error).not.toBeInstanceOf(ApiError);
      expect(error.message).toBe(text);
      expect(showError).toHaveBeenCalledExactlyOnceWith(text);
    };

    it('401: says the session has expired, and the app ends it', async () => {
      fail(401, { message: 'not shown' });
      await expectError('Your session has expired. Please log in again.');
      expect(onAuthFailure).toHaveBeenCalledOnce();
    });

    it('403: says access is denied, and the session goes on', async () => {
      fail(403, { message: 'not shown' });
      await expectError('Access denied. You do not have permission for this action.');
      expect(onAuthFailure).not.toHaveBeenCalled();
    });
  });
});
