export const TASKS = Object.freeze([
  Object.freeze({ key: "morning_revival", label: "晨興" }),
  Object.freeze({ key: "night_life_study", label: "晚上生命讀經" }),
  Object.freeze({ key: "morning_life_study", label: "早上生命讀經" }),
  Object.freeze({ key: "home_meeting", label: "家聚會" }),
  Object.freeze({ key: "preach", label: "傳福音" }),
  Object.freeze({ key: "sunday_meeting", label: "主日_僅限小羊" }),
]);

export const PROPERTIES = Object.freeze([
  "brother",
  "sister",
  "male",
  "female",
]);

export function parseRoute(locationLike, projectPath = "/discord_bot/") {
  const normalizedProjectPath = projectPath.endsWith("/")
    ? projectPath
    : `${projectPath}/`;
  const pathname = decodeURIComponent(locationLike.pathname);

  if (
    pathname === normalizedProjectPath ||
    pathname === `${normalizedProjectPath}index.html`
  ) {
    return { mode: "register" };
  }

  if (!pathname.startsWith(normalizedProjectPath)) {
    return { mode: "error", message: "userID not founded" };
  }

  const route = pathname.slice(normalizedProjectPath.length).replace(/\/$/, "");
  const match = /^userID=(\d+)$/.exec(route);
  if (!match || Number(match[1]) < 2) {
    return { mode: "error", message: "userID not founded" };
  }

  const hash = new URLSearchParams(
    String(locationLike.hash ?? "").replace(/^#/, ""),
  );
  const taskKey = hash.get("task");
  const task = TASKS.find((candidate) => candidate.key === taskKey);
  if (!task) {
    return { mode: "error", message: "task not founded" };
  }

  return {
    mode: "check",
    userID: Number(match[1]),
    task: task.key,
    taskLabel: task.label,
  };
}

export function buildTaskLinks(siteBaseUrl, userID) {
  const base = String(siteBaseUrl).replace(/\/?$/, "/");
  return TASKS.map(({ key, label }) => ({
    task: key,
    label,
    url: `${base}userID=${userID}#task=${key}`,
  }));
}

export function formatTaskOutput(links) {
  return links
    .map(({ label, url }) => `${label}\n${url}`)
    .join("\n\n");
}
