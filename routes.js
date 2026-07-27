export const TASKS = Object.freeze([
  "morning_revival",
  "night_life_study",
  "morning_life_study",
  "home_meeting",
  "preach",
  "sunday_meeting",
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
  const task = hash.get("task");
  if (!task || !TASKS.includes(task)) {
    return { mode: "error", message: "task not founded" };
  }

  return {
    mode: "check",
    userID: Number(match[1]),
    task,
  };
}

export function buildTaskLinks(siteBaseUrl, userID) {
  const base = String(siteBaseUrl).replace(/\/?$/, "/");
  return TASKS.map((task) => ({
    task,
    url: `${base}userID=${userID}#task=${task}`,
  }));
}
