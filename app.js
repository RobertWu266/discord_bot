import { BackendClient, validateBackendUrl } from "./api.js?v=4";
import { copyText } from "./clipboard.js?v=4";
import { buildTaskLinks, parseRoute } from "./routes.js?v=4";
import { CONFIG } from "./config.js?v=4";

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
  for (const { label, url } of buildTaskLinks(CONFIG.siteBaseUrl, userID)) {
    const item = document.createElement("div");
    item.className = "task-link";

    const name = document.createElement("strong");
    name.textContent = label;

    const controls = document.createElement("div");
    controls.className = "task-link-controls";

    const link = document.createElement("a");
    link.href = url;
    link.textContent = url;

    const copy = document.createElement("button");
    copy.type = "button";
    copy.className = "copy-button";
    copy.textContent = "Copy";
    copy.addEventListener("click", async () => {
      copy.disabled = true;
      try {
        await copyText(url);
        copy.textContent = "Copied";
      } catch (error) {
        copy.disabled = false;
        setStatus(error.message, "error");
      }
    });

    controls.append(link, copy);
    item.append(name, controls);
    elements.links.append(item);
  }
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
