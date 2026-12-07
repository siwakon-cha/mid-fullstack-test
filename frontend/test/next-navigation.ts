export class RedirectError extends Error {
  constructor(readonly url: string) {
    super(`NEXT_REDIRECT:${url}`);
  }
}
export class NotFoundError extends Error {
  constructor() {
    super("NEXT_NOT_FOUND");
  }
}

// Like the real ones, redirect()/notFound() throw to stop execution.
export const redirect = jest.fn((url: string): never => {
  throw new RedirectError(url);
});
export const notFound = jest.fn((): never => {
  throw new NotFoundError();
});

let pathname = "/";
export const usePathname = jest.fn(() => pathname);
export const setPathname = (p: string) => {
  pathname = p;
};

export const useRouter = jest.fn(() => ({
  push: jest.fn(),
  replace: jest.fn(),
  refresh: jest.fn(),
  back: jest.fn(),
  forward: jest.fn(),
  prefetch: jest.fn(),
}));
export const useSearchParams = jest.fn(() => new URLSearchParams());
