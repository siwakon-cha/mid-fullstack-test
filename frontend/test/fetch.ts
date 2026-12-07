export const fetchMock = jest.fn<Promise<Response>, [string, RequestInit]>();
global.fetch = fetchMock as unknown as typeof fetch;

// A Response body can be read once, so create a new one per call.
export const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });

export function lastCall() {
  const [url, init] = fetchMock.mock.calls.at(-1)!;
  return {
    url: new URL(url),
    method: init.method ?? "GET",
    body: init.body ? JSON.parse(String(init.body)) : undefined,
  };
}
