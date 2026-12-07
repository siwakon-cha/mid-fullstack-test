type CookieOptions = Record<string, unknown>;

// In-memory cookie jar.
const store = new Map<string, { value: string; options?: CookieOptions }>();

export const cookieStore = {
  get: jest.fn((name: string) => (store.has(name) ? { name, value: store.get(name)!.value } : undefined)),
  has: jest.fn((name: string) => store.has(name)),
  set: jest.fn((name: string, value: string, options?: CookieOptions) => {
    store.set(name, { value, options });
  }),
  delete: jest.fn((name: string) => {
    store.delete(name);
  }),
};

export const cookies = jest.fn(async () => cookieStore);

export const mockCookies = {
  set: (name: string, value: string) => store.set(name, { value }),
  get: (name: string) => store.get(name),
  clear: () => store.clear(),
};
