import { Client, AppwriteException } from "node-appwrite";

/** Preserve SDK service methods while using the runtime HTTP client for data APIs. */
export class NativeAppwriteClient extends Client {
  override async call(...args: Parameters<Client["call"]>): Promise<any> {
    const [method, originalUrl, headers = {}, params = {}, responseType = "json"] = args;
    const url = new URL(originalUrl);
    const verb = method.toUpperCase();
    const requestHeaders = { ...this.headers, ...headers };
    let body: BodyInit | undefined;
    if (headers["content-type"] === "multipart/form-data") {
      const form = new FormData();
      for (const [name, value] of Object.entries(params)) {
        if (value && typeof value.arrayBuffer === "function") {
          form.append(name, new Blob([await value.arrayBuffer()], { type: value.type || "application/octet-stream" }), value.name || "upload");
        } else if (Array.isArray(value)) {
          for (const item of value) form.append(`${name}[]`, String(item));
        } else if (value !== undefined && value !== null) {
          form.append(name, String(value));
        }
      }
      for (const name of Object.keys(requestHeaders)) if (name.toLowerCase() === "content-type") delete requestHeaders[name];
      body = form;
    } else if (verb !== "GET" && verb !== "HEAD") {
      body = JSON.stringify(params);
    }
    if (verb === "GET") {
      for (const [key, value] of Object.entries(Client.flatten(params))) url.searchParams.append(key, String(value));
    }
    const response = await fetch(url, {
      method: verb,
      headers: requestHeaders,
      body,
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(20_000),
    });
    const isJson = response.headers.get("content-type")?.includes("application/json");
    const data = response.status === 204 ? {} : isJson ? await response.json() : responseType === "arrayBuffer" && response.ok ? await response.arrayBuffer() : { message: await response.text() };
    if (!response.ok) throw new AppwriteException(isJson ? data.message : "Appwrite service returned an unexpected response", response.status, isJson ? data.type : "unexpected_response");
    return data;
  }
}
