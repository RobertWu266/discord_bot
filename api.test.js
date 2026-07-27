import {
  assertEquals,
  assertRejects,
  assertThrows,
} from "https://deno.land/std@0.224.0/assert/mod.ts";
import { BackendClient, buildRequestUrl, validateBackendUrl } from "./api.js";

const BACKEND_URL =
  "https://script.google.com/macros/s/example-deployment-id/exec";

Deno.test("accepts only deployed Apps Script URLs", () => {
  assertEquals(validateBackendUrl(BACKEND_URL).hostname, "script.google.com");
  assertThrows(
    () => validateBackendUrl("https://example.com/backend"),
    Error,
    "Apps Script",
  );
  assertThrows(
    () => validateBackendUrl("REPLACE_WITH_YOUR_APPS_SCRIPT_WEB_APP_URL"),
    Error,
    "config.js",
  );
});

Deno.test("builds a safely encoded anonymous status request", () => {
  const url = new URL(
    buildRequestUrl(BACKEND_URL, "status", " luna_river ", "callback_1"),
  );
  assertEquals(url.searchParams.get("action"), "status");
  assertEquals(url.searchParams.get("username"), "luna_river");
  assertEquals(url.searchParams.get("callback"), "callback_1");
});

Deno.test("reads a username status through the backend", async () => {
  let requestUrl;
  const client = new BackendClient({
    backendUrl: BACKEND_URL,
    transport: (makeUrl) => {
      requestUrl = new URL(makeUrl("callback_2"));
      return Promise.resolve({
        ok: true,
        username: "luna_river",
        enabled: true,
      });
    },
  });

  assertEquals(await client.status("luna_river"), {
    username: "luna_river",
    enabled: true,
  });
  assertEquals(requestUrl.searchParams.get("action"), "status");
});

Deno.test("toggles through the restricted backend action", async () => {
  let action;
  const client = new BackendClient({
    backendUrl: BACKEND_URL,
    transport: (makeUrl) => {
      action = new URL(makeUrl("callback_3")).searchParams.get("action");
      return Promise.resolve({
        ok: true,
        username: "cedar_fox",
        enabled: true,
      });
    },
  });

  assertEquals(await client.toggle("cedar_fox"), {
    username: "cedar_fox",
    enabled: true,
  });
  assertEquals(action, "toggle");
});

Deno.test("surfaces backend validation errors", async () => {
  const client = new BackendClient({
    backendUrl: BACKEND_URL,
    transport: () =>
      Promise.resolve({
        ok: false,
        error: { code: "NOT_FOUND", message: "Username not found." },
      }),
  });

  await assertRejects(
    () => client.status("missing"),
    Error,
    "Username not found.",
  );
  await assertRejects(() => client.status("  "), Error, "Enter a username.");
});

Deno.test("rejects malformed backend responses", async () => {
  const client = new BackendClient({
    backendUrl: BACKEND_URL,
    transport: () =>
      Promise.resolve({
        ok: true,
        username: "luna_river",
        enabled: "TRUE",
      }),
  });

  await assertRejects(
    () => client.status("luna_river"),
    Error,
    "invalid Boolean",
  );
});
