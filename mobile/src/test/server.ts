// The server for the tests: answers prepared with respond(). A request without one fails the test.
//   respond('POST /auth/login', 200, { token, user })
//   respond('GET /auth/me', 'offline')          the request fails, as without a connection
export interface SentRequest {
  route: string;
  body: unknown;
  token: string | null;
}

type Answer = { status: number; body?: unknown } | 'offline';

const answers = new Map<string, Answer>();
/** Every request of the current test, in order. */
export const requests: SentRequest[] = [];

export function respond(route: string, status: number | 'offline', body?: unknown) {
  answers.set(route, status === 'offline' ? 'offline' : { status, body });
}

export function installFakeServer() {
  answers.clear();
  requests.length = 0;
  globalThis.fetch = (async (url: string, init: RequestInit = {}) => {
    const headers = (init.headers ?? {}) as Record<string, string>;
    const path = String(url).replace(/^https?:\/\/[^/]+/, '');
    const route = `${init.method ?? 'GET'} ${path}`;
    requests.push({
      route,
      body: typeof init.body === 'string' ? JSON.parse(init.body) : init.body,
      token: headers.Authorization?.replace('Bearer ', '') ?? null,
    });
    const answer = answers.get(route);
    if (!answer) {
      // The client turns every failure into NetworkError, so the reason is printed too.
      console.error(`No answer prepared for ${route}`);
      throw new Error(`No answer prepared for ${route}`);
    }
    if (answer === 'offline') throw new TypeError('Network request failed');
    return {
      ok: answer.status >= 200 && answer.status < 300,
      status: answer.status,
      // A text (e.g. a CSV file) is sent as it is, anything else as JSON.
      text: async () => (typeof answer.body === 'string' ? answer.body : (JSON.stringify(answer.body) ?? '')),
    };
  }) as unknown as typeof fetch;
}
