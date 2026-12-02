import { lazy, Suspense, type ComponentType } from 'react';
import { Skeleton } from '../ui/Async.tsx';

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const RELOADED = 'medvault:reloaded-at';

/** The code for a screen could not be fetched: no connection, or the server is restarting. */
export class PartUnavailable extends Error {}

/**
 * Fetching a screen's code can fail on a weak connection, and always fails in a tab that was open while a new version
 * was installed, because the old file is gone. So: try again, then load the page afresh once, and only then give up.
 */
export async function fetchPart<T>(load: () => Promise<T>, reload = () => window.location.reload(), pause = wait): Promise<T> {
  for (const delay of [400, 1500, 0]) {
    try {
      return await load();
    } catch {
      if (delay) await pause(delay);
    }
  }
  if (navigator.onLine && Date.now() - Number(sessionStorage.getItem(RELOADED) ?? 0) > 20_000) {
    sessionStorage.setItem(RELOADED, String(Date.now()));
    reload();
    await pause(10_000); // the page is going away; keep showing the placeholder until it does
  }
  throw new PartUnavailable();
}

/** Each area is its own download: a patient never fetches the administrator's screens. */
export function part<K extends string>(load: () => Promise<{ [key in K]: ComponentType }>, name: K) {
  const Screen = lazy(async () => ({ default: (await fetchPart(load))[name] as ComponentType }));
  return (
    <Suspense
      fallback={
        <div className="page">
          <Skeleton rows={3} />
        </div>
      }
    >
      <Screen />
    </Suspense>
  );
}
