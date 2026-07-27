const BACKEND_PLACEHOLDER = "REPLACE_WITH_YOUR_APPS_SCRIPT_WEB_APP_URL";
let callbackSequence = 0;

export function validateBackendUrl(value) {
  if (!value || value === BACKEND_PLACEHOLDER) {
    throw new Error("Add the Apps Script web app URL to config.js.");
  }

  const url = new URL(value);
  if (
    url.protocol !== "https:" ||
    url.hostname !== "script.google.com" ||
    !url.pathname.startsWith("/macros/s/") ||
    !url.pathname.endsWith("/exec")
  ) {
    throw new Error(
      "The backend URL must be a deployed Apps Script /exec URL.",
    );
  }
  return url;
}

export function buildRequestUrl(backendUrl, action, username, callbackName) {
  const url = validateBackendUrl(backendUrl);
  url.searchParams.set("action", action);
  url.searchParams.set("username", String(username ?? "").trim());
  url.searchParams.set("callback", callbackName);
  url.searchParams.set("_", String(Date.now()));
  return url.toString();
}

export function createJsonpTransport({
  documentImpl = document,
  globalImpl = globalThis,
  timeoutMs = 10_000,
} = {}) {
  return (url) =>
    new Promise((resolve, reject) => {
      callbackSequence += 1;
      const callbackName =
        `__sheetToggleCallback_${Date.now()}_${callbackSequence}`;
      const script = documentImpl.createElement("script");
      const cleanup = () => {
        clearTimeout(timeout);
        script.remove();
        delete globalImpl[callbackName];
      };

      globalImpl[callbackName] = (payload) => {
        cleanup();
        resolve(payload);
      };

      script.onerror = () => {
        cleanup();
        reject(new Error("The spreadsheet service could not be reached."));
      };
      script.src = url(callbackName);

      const timeout = setTimeout(() => {
        cleanup();
        reject(new Error("The spreadsheet service timed out."));
      }, timeoutMs);

      documentImpl.head.append(script);
    });
}

export class BackendClient {
  constructor({ backendUrl, transport = createJsonpTransport() }) {
    this.backendUrl = backendUrl;
    this.transport = transport;
  }

  status(username) {
    return this.#request("status", username);
  }

  toggle(username) {
    return this.#request("toggle", username);
  }

  async #request(action, username) {
    const normalizedUsername = String(username ?? "").trim();
    if (!normalizedUsername) {
      throw new Error("Enter a username.");
    }

    const payload = await this.transport((callbackName) =>
      buildRequestUrl(
        this.backendUrl,
        action,
        normalizedUsername,
        callbackName,
      )
    );

    if (!payload?.ok) {
      throw new Error(payload?.error?.message ?? "The request failed.");
    }
    if (typeof payload.enabled !== "boolean") {
      throw new Error("The backend returned an invalid Boolean value.");
    }

    return {
      username: String(payload.username),
      enabled: payload.enabled,
    };
  }
}
