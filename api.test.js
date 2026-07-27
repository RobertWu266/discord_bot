import {
  assertEquals,
  assertRejects,
  assertThrows,
} from "https://deno.land/std@0.224.0/assert/mod.ts";
import { BackendClient, buildRequestUrl, validateBackendUrl } from "./api.js";
import { copyText } from "./clipboard.js";
import {
  buildTaskLinks,
  formatTaskOutput,
  parseRoute,
  TASKS,
} from "./routes.js";

const BACKEND_URL =
  "https://script.google.com/macros/s/example-deployment-id/exec";
const SITE_URL = "https://robertwu266.github.io/discord_bot/";

Deno.test("accepts only deployed Apps Script URLs", () => {
  assertEquals(validateBackendUrl(BACKEND_URL).hostname, "script.google.com");
  assertThrows(
    () => validateBackendUrl("https://example.com/backend"),
    Error,
    "Apps Script",
  );
});

Deno.test("parses root as register mode", () => {
  assertEquals(
    parseRoute(new URL(SITE_URL)),
    { mode: "register" },
  );
});

Deno.test("parses the required task URL", () => {
  assertEquals(
    parseRoute(
      new URL(`${SITE_URL}userID=12#task=morning_revival`),
    ),
    {
      mode: "check",
      userID: 12,
      task: "morning_revival",
      taskLabel: "晨興",
    },
  );
});

Deno.test("prints the required six task links", () => {
  const links = buildTaskLinks(SITE_URL, 12);
  assertEquals(links.length, 6);
  assertEquals(
    links.map((item) => item.task),
    TASKS.map((task) => task.key),
  );
  assertEquals(
    links.map((item) => item.label),
    [
      "晨興",
      "晚上生命讀經",
      "早上生命讀經",
      "家聚會",
      "傳福音",
      "主日_僅限小羊",
    ],
  );
  assertEquals(
    links[5].url,
    `${SITE_URL}userID=12#task=sunday_meeting`,
  );
});

Deno.test("reports invalid URL items as not founded", () => {
  assertEquals(
    parseRoute(new URL(`${SITE_URL}userID=1#task=preach`)),
    { mode: "error", message: "userID not founded" },
  );
  assertEquals(
    parseRoute(new URL(`${SITE_URL}userID=12#task=unknown`)),
    { mode: "error", message: "task not founded" },
  );
});

Deno.test("builds a safely encoded check request", () => {
  const url = new URL(
    buildRequestUrl(
      BACKEND_URL,
      "check",
      { userID: 12, task: "home_meeting" },
      "callback_1",
    ),
  );
  assertEquals(url.searchParams.get("action"), "check");
  assertEquals(url.searchParams.get("userID"), "12");
  assertEquals(url.searchParams.get("task"), "home_meeting");
  assertEquals(url.searchParams.get("callback"), "callback_1");
});

Deno.test("checks a task without a second confirmation action", async () => {
  let action;
  const client = new BackendClient({
    backendUrl: BACKEND_URL,
    transport: (makeUrl) => {
      action = new URL(makeUrl("callback_2")).searchParams.get("action");
      return Promise.resolve({
        ok: true,
        name: "luna_river",
        task: "preach",
        enabled: true,
      });
    },
  });

  assertEquals(await client.check(2, "preach"), {
    ok: true,
    name: "luna_river",
    task: "preach",
    enabled: true,
  });
  assertEquals(action, "check");
});

Deno.test("registers a name and property", async () => {
  let requestUrl;
  const client = new BackendClient({
    backendUrl: BACKEND_URL,
    transport: (makeUrl) => {
      requestUrl = new URL(makeUrl("callback_3"));
      return Promise.resolve({
        ok: true,
        name: "New Person",
        property: "brother",
        userID: 12,
      });
    },
  });

  assertEquals(await client.register("New Person", "brother"), {
    ok: true,
    name: "New Person",
    property: "brother",
    userID: 12,
  });
  assertEquals(requestUrl.searchParams.get("action"), "register");
  assertEquals(requestUrl.searchParams.get("name"), "New Person");
  assertEquals(requestUrl.searchParams.get("property"), "brother");
});

Deno.test("surfaces backend validation errors", async () => {
  const client = new BackendClient({
    backendUrl: BACKEND_URL,
    transport: () =>
      Promise.resolve({
        ok: false,
        error: { code: "USER_NOT_FOUND", message: "userID not founded" },
      }),
  });

  await assertRejects(
    () => client.check(999, "preach"),
    Error,
    "userID not founded",
  );
});

Deno.test("copies all task labels and URLs as one output", async () => {
  let copiedValue = "";
  const output = formatTaskOutput(buildTaskLinks(SITE_URL, 12));
  await copyText(output, {
    navigatorImpl: {
      clipboard: {
        writeText: (value) => {
          copiedValue = value;
          return Promise.resolve();
        },
      },
    },
    documentImpl: {},
  });
  assertEquals(
    copiedValue,
    [
      "晨興",
      `${SITE_URL}userID=12#task=morning_revival`,
      "",
      "晚上生命讀經",
      `${SITE_URL}userID=12#task=night_life_study`,
      "",
      "早上生命讀經",
      `${SITE_URL}userID=12#task=morning_life_study`,
      "",
      "家聚會",
      `${SITE_URL}userID=12#task=home_meeting`,
      "",
      "傳福音",
      `${SITE_URL}userID=12#task=preach`,
      "",
      "主日_僅限小羊",
      `${SITE_URL}userID=12#task=sunday_meeting`,
    ].join("\n"),
  );
});
