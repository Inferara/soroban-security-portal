import { beforeEach, describe, expect, it, vi } from 'vitest';
import axios from 'axios';
import RestApi, { ApiError } from '../rest-api';
import { showError } from '../../features/dialog-handler/dialog-handler';

vi.mock('axios');
vi.mock('../../features/dialog-handler/dialog-handler', () => ({ showError: vi.fn() }));

const fail = (status: number | undefined, data?: unknown) =>
  vi.mocked(axios.request).mockRejectedValueOnce({ message: 'it failed', response: status && { status, data } });

const shown = async () => {
  const error = await new RestApi('http://portal.example', '').request('api/v1/reports/1').catch(e => e);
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
});
