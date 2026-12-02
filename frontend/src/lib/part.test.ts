// @vitest-environment node
import { beforeEach, expect, it, vi } from 'vitest';
import { fetchPart, PartUnavailable } from './part.tsx';

const store = new Map<string, string>();
beforeEach(() => {
  store.clear();
  vi.stubGlobal('sessionStorage', {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => store.set(k, v),
  });
  vi.stubGlobal('navigator', { onLine: true });
});
const now = () => Promise.resolve();

it('survives a hiccup', async () => {
  const load = vi.fn().mockRejectedValueOnce(new Error()).mockResolvedValue('screen');
  expect(await fetchPart(load, vi.fn(), now)).toBe('screen');
});
it('reloads once for a new version, and does not loop', async () => {
  const reload = vi.fn();
  const load = () => Promise.reject(new Error('gone'));
  await expect(fetchPart(load, reload, now)).rejects.toBeInstanceOf(PartUnavailable);
  await expect(fetchPart(load, reload, now)).rejects.toBeInstanceOf(PartUnavailable);
  expect(reload).toHaveBeenCalledTimes(1);
});
it('does not reload when offline, which would lose the page', async () => {
  vi.stubGlobal('navigator', { onLine: false });
  const reload = vi.fn();
  await expect(fetchPart(() => Promise.reject(new Error()), reload, now)).rejects.toBeInstanceOf(PartUnavailable);
  expect(reload).not.toHaveBeenCalled();
});
