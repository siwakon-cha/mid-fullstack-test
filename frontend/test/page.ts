// Next.js passes params/searchParams as Promises.
export function pageProps(opts: { params?: Record<string, string>; searchParams?: Record<string, string | string[]> } = {}) {
  return {
    params: Promise.resolve(opts.params ?? {}),
    searchParams: Promise.resolve(opts.searchParams ?? {}),
  } as never;
}
