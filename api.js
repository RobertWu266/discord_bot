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

export function buildRequestUrl(
  backendUrl,
  action,
  parameters,
  callbackName,
) {
  const url = validateBackendUrl(backendUrl);
  url.searchParams.set("action", action);
  for (const [key, value] of Object.entries(parameters)) {
    url.searchParams.set(key, String(value ?? "").trim());
  }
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
        `__sheetTaskCallback_${Date.now()}_${callbackSequence}`;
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

  check(userID, task) {
    return this.#request("check", { userID, task });
  }

  register(name, property) {
    return this.#request("register", { name, property });
  }

  async #request(action, parameters) {
    const payload = await this.transport((callbackName) =>
      buildRequestUrl(
        this.backendUrl,
        action,
        parameters,
        callbackName,
      )
    );

    if (!payload?.ok) {
      throw new Error(payload?.error?.message ?? "The request failed.");
    }
    return payload;
  }
}
