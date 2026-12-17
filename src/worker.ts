interface AssetsBinding {
  fetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response>;
}

/**
 * Thin Worker in front of the static export in ./out.
 * Real files are served as-is; unknown paths fall back to the SPA shell.
 */
export default {
  async fetch(request: Request, env: { ASSETS: AssetsBinding }): Promise<Response> {
    const url = new URL(request.url);
    const response = await env.ASSETS.fetch(request);
    if (response.status !== 404 || url.pathname.startsWith("/_next/")) {
      return response;
    }
    const fallback = await env.ASSETS.fetch(new Request(new URL("/", url).toString(), request));
    return new Response(fallback.body, {
      status: 200,
      headers: fallback.headers,
    });
  },
};
