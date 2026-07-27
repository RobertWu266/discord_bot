import { BackendClient, validateBackendUrl } from "./api.js?v=5";
import { copyText } from "./clipboard.js?v=5";
import { buildTaskLinks, formatTaskOutput, parseRoute } from "./routes.js?v=5";
import { CONFIG } from "./config.js?v=5";

const elements = {
  title: document.querySelector("#page-title"),
  intro: document.querySelector("#intro"),
  register: document.querySelector("#register-mode"),
  form: document.querySelector("#register-form"),
  name: document.querySelector("#name"),
  property: document.querySelector("#property"),
  submit: document.querySelector("#register-submit"),
  links: document.querySelector("#task-links"),
  check: document.querySelector("#check-mode"),
  checkTask: document.querySelector("#check-task"),
  status: document.querySelector("#status"),
};

let client;

function setStatus(message, kind = "info") {
  elements.status.textContent = message;
  elements.status.dataset.kind = kind;
}

function showError(message) {
  elements.title.textContent = "Not found";
  elements.intro.hidden = true;
  elements.register.hidden = true;
  elements.check.hidden = true;
  setStatus(message, "error");
}

function renderLinks(userID) {
  elements.links.replaceChildren();
  const links = buildTaskLinks(CONFIG.siteBaseUrl, userID);
  for (const { label, url } of links) {
    const item = document.createElement("div");
    item.className = "task-link";

    const name = document.createElement("strong");
    name.textContent = label;

    const link = document.createElement("a");
    link.href = url;
    link.textContent = url;

    item.append(name, link);
    elements.links.append(item);
  }

  const copyAll = document.createElement("button");
  copyAll.type = "button";
  copyAll.className = "copy-all-button";
  copyAll.textContent = "Copy";
  copyAll.addEventListener("click", async () => {
    copyAll.disabled = true;
    try {
      await copyText(formatTaskOutput(links));
      copyAll.textContent = "Copied";
    } catch (error) {
      copyAll.disabled = false;
      setStatus(error.message, "error");
    }
  });
  elements.links.append(copyAll);
}

function showRegistration() {
  elements.title.textContent = "Register";
  elements.intro.textContent = "Enter a name and property.";
  elements.register.hidden = false;
  elements.check.hidden = true;
  setStatus("");
  elements.name.focus();
}

async function runCheck(route) {
  elements.title.textContent = "Task check-in";
  elements.intro.hidden = true;
  elements.register.hidden = true;
  elements.check.hidden = false;
  elements.checkTask.textContent = route.taskLabel;
  setStatus("Checking…");

  try {
    const result = await client.check(route.userID, route.task);
    setStatus(
      `${result.taskLabel ?? route.taskLabel} checked for ${result.name}.`,
      "success",
    );
  } catch (error) {
    showError(error.message);
  }
}

async function initialize() {
  try {
    validateBackendUrl(CONFIG.backendUrl);
    client = new BackendClient({ backendUrl: CONFIG.backendUrl });
  } catch (error) {
    showError(error.message);
    return;
  }

  const route = parseRoute(globalThis.location, CONFIG.projectPath);
  if (route.mode === "register") {
    showRegistration();
    return;
  }
  if (route.mode === "error") {
    showError(route.message);
    return;
  }
  await runCheck(route);
}

elements.form.addEventListener("submit", async (event) => {
  event.preventDefault();
  elements.submit.disabled = true;
  elements.links.replaceChildren();
  setStatus("Registering…");

  try {
    const result = await client.register(
      elements.name.value,
      elements.property.value,
    );
    renderLinks(result.userID);
    elements.form.hidden = true;
    setStatus(`Registered ${result.name}.`, "success");
  } catch (error) {
    setStatus(error.message, "error");
  } finally {
    elements.submit.disabled = false;
  }
});

function start() {
  initialize().catch((error) => {
    showError(
      error instanceof Error ? error.message : "Page initialization failed.",
    );
  });
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", start, { once: true });
} else {
  start();
}
