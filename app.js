import { CONFIG } from "./config.js";
import { BackendClient, validateBackendUrl } from "./api.js";

const elements = {
  form: document.querySelector("#lookup-form"),
  username: document.querySelector("#username"),
  check: document.querySelector("#check"),
  result: document.querySelector("#result"),
  alter: document.querySelector("#alter"),
  status: document.querySelector("#status"),
};

let selectedUser = null;
let client = null;

function setStatus(message, kind = "info") {
  elements.status.textContent = message;
  elements.status.dataset.kind = kind;
}

function setResult(user) {
  selectedUser = user;
  if (!user) {
    elements.result.textContent = "No matching username.";
    elements.result.dataset.value = "missing";
    elements.alter.hidden = true;
    return;
  }

  elements.result.textContent = String(user.enabled);
  elements.result.dataset.value = String(user.enabled);
  elements.alter.textContent = `Alter to ${String(!user.enabled)}`;
  elements.alter.hidden = false;
}

function initialize() {
  try {
    validateBackendUrl(CONFIG.backendUrl);
    client = new BackendClient({ backendUrl: CONFIG.backendUrl });
    elements.form.hidden = false;
    setStatus("Enter a username.");
    elements.username.focus();
  } catch (error) {
    setStatus(error.message, "error");
  }
}

elements.form.addEventListener("submit", async (event) => {
  event.preventDefault();
  elements.check.disabled = true;
  elements.alter.hidden = true;
  setStatus("Checking…");

  try {
    setResult(await client.status(elements.username.value));
    setStatus("Username found.", "success");
  } catch (error) {
    setResult(null);
    setStatus(error.message, "error");
  } finally {
    elements.check.disabled = false;
  }
});

elements.alter.addEventListener("click", async () => {
  if (!selectedUser) return;

  elements.alter.disabled = true;
  setStatus("Updating…");

  try {
    const updatedUser = await client.toggle(selectedUser.username);
    setResult(updatedUser);
    setStatus("The spreadsheet was updated.", "success");
  } catch (error) {
    setStatus(error.message, "error");
  } finally {
    elements.alter.disabled = false;
  }
});

globalThis.addEventListener("load", initialize);
