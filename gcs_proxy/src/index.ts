import GoogleAuth, { type GoogleKey } from "cloudflare-workers-and-google-oauth";

export interface Env {
  GCS_BUCKET: string;
  GCP_SERVICE_ACCOUNT: string;
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);


    if (request.method !== "GET" && request.method !== "HEAD") {
      return new Response("Method not allowed", { status: 405 });
    }

    const objectPath = url.searchParams
    const season = objectPath.get("season")
    const gw = objectPath.get("gw")

    if (!objectPath) {
      return new Response("Not found", { status: 404 });
    }

    let serviceAccount: GoogleKey;

    try {
      serviceAccount = JSON.parse(env.GCP_SERVICE_ACCOUNT) as GoogleKey;
    } catch {
      return new Response("Invalid service account configuration", {
        status: 500,
      });
    }

    const auth = new GoogleAuth(serviceAccount, [
      "https://www.googleapis.com/auth/devstorage.read_only",
    ]);

    const accessToken = await auth.getGoogleAuthToken();

    const gcsUrl = `https://storage.googleapis.com/${env.GCS_BUCKET}/${season}/${gw}.json`;

    const upstream = await fetch(gcsUrl, {
      method: request.method,
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    });

    const headers = new Headers();

    const contentType = upstream.headers.get("content-type");
    if (contentType) headers.set("Content-Type", contentType);

    const contentLength = upstream.headers.get("content-length");
    if (contentLength) headers.set("Content-Length", contentLength);

    const etag = upstream.headers.get("etag");
    if (etag) headers.set("ETag", etag);

    const cacheControl = upstream.headers.get("cache-control");
    if (cacheControl) headers.set("Cache-Control", cacheControl);

    return new Response(upstream.body, {
      status: upstream.status,
      statusText: upstream.statusText,
      headers,
    });
  },
};

