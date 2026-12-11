/**
 * For optional page sections (suggestions, upgrades, social proof): give the
 * work a time limit and a fallback, so a slow or failing query can never
 * break or stall a product page, the cart or checkout.
 */
export async function settleWithin<T>(work: Promise<T>, timeoutMs: number, fallback: T, label: string): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<T>((resolve) => {
    timer = setTimeout(() => {
      console.warn(`${label} took longer than ${timeoutMs}ms; showing the page without it`);
      resolve(fallback);
    }, timeoutMs);
  });
  const guarded = work.catch((error: unknown) => {
    console.error(`${label} failed; showing the page without it`, error);
    return fallback;
  });
  try {
    return await Promise.race([guarded, timeout]);
  } finally {
    clearTimeout(timer);
  }
}
