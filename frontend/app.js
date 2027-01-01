"use strict";
// Rendering and events.

const STORAGE_KEY = "briefready-v1";
const TABS = ["review", "brief", "checklist", "questions"];
const $ = (id) => document.getElementById(id);
const state = { message: "", reviewed: "", result: null, partial: false, brief: "", checklist: [], questions: "", edited: false };
let busy = false;

function el(tag, className = "", text = "") {
  const node = document.createElement(tag);
  node.className = className;
  node.textContent = text;
  return node;
}

function save() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    $("saveStatus").textContent = "Saved";
  } catch {
    $("saveStatus").textContent = "Not saved: browser storage is unavailable";
  }
}

function load() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (!saved) return;
    for (const key of ["message", "reviewed", "brief", "questions"]) {
      if (typeof saved[key] === "string") state[key] = saved[key];
    }
    if (saved.result) state.result = cleanResult(saved.result).result;
    if (Array.isArray(saved.checklist)) state.checklist = saved.checklist.filter((i) => typeof i?.text === "string");
    state.partial = saved.partial === true;
    state.edited = saved.edited === true;
  } catch {
    state.result = null;
  }
}

function showError(text, canRetry) {
  $("error").hidden = !text;
  $("errorText").textContent = text;
  $("retryBtn").hidden = !canRetry;
}

function showTab() {
  const name = TABS.find((tab) => location.hash === "#tab-" + tab) || "review";
  for (const tab of TABS) {
    const active = tab === name;
    $("t-" + tab).setAttribute("aria-selected", String(active));
    $("t-" + tab).tabIndex = active ? 0 : -1;
    $("panel-" + tab).hidden = !active;
  }
}

function renderCards() {
  const groups = [
    ["confirmed", "Confirmed", (c) => [c.text, `“${c.quote}”`]],
    ["unclear", "Unclear", (u) => [`“${u.quote}”`, u.note || "Needs a definition."]],
    ["missing", "Missing", (m) => [m.item, m.question]]
  ];
  $("panel-review").replaceChildren(...groups.map(([key, title, describe]) => {
    const section = el("section", key);
    section.append(el("h2", "", `${title} (${state.result[key].length})`));
    if (!state.result[key].length) section.append(el("p", "", "Nothing in this group."));
    for (const [index, item] of state.result[key].entries()) {
      const card = el(item.quote ? "button" : "div", "card");
      card.style.setProperty("--i", index);
      card.append(...describe(item).map((text) => el("span", "", text)));
      if (item.quote) {
        card.type = "button";
        card.addEventListener("click", () =>
          document.dispatchEvent(new CustomEvent("briefready:select", { detail: item.quote })));
      }
      section.append(card);
    }
    return section;
  }));
}

function renderChecklist() {
  $("checklist").replaceChildren(...state.checklist.map((item, index) => {
    const row = el("li");
    const box = Object.assign(el("input"), { type: "checkbox", checked: item.done === true });
    const field = Object.assign(el("input"), { type: "text", value: item.text });
    const remove = Object.assign(el("button", "", "Remove"), { type: "button" });
    box.setAttribute("aria-label", "Done");
    field.setAttribute("aria-label", "Deliverable");
    box.addEventListener("change", () => { item.done = box.checked; markEdited(); });
    field.addEventListener("input", () => { item.text = field.value; markEdited(); });
    remove.addEventListener("click", () => {
      state.checklist.splice(index, 1);
      markEdited();
      renderChecklist();
      $("addItemBtn").focus();
    });
    row.append(box, field, remove);
    return row;
  }));
}

function render() {
  $("skeleton").hidden = !busy;
  $("empty").hidden = busy || Boolean(state.result);
  $("results").hidden = busy || !state.result;
  if (busy || !state.result) return;

  const score = Number.isFinite(state.result.score) ? Math.min(100, Math.max(0, Math.round(state.result.score))) : null;
  $("score").textContent = score === null ? "Not available" : score + "%";
  $("meter").value = score ?? 0;
  $("partial").hidden = !state.partial;
  $("stale").hidden = state.message.trim() === state.reviewed;
  $("brief").value = state.brief;
  $("questions").value = state.questions;
  renderCards();
  renderChecklist();
  showTab();
}

function markEdited() {
  state.edited = true;
  save();
}

async function review() {
  if (busy) return;
  const message = state.message.trim();
  if (!message) return showError("Paste the client’s message first.", false);
  if (state.edited && !confirm("Reviewing again will replace your edits. Continue?")) return;

  showError("", false);
  busy = true;
  $("reviewBtn").disabled = $("resetBtn").disabled = true;
  render();
  try {
    const { result, partial } = cleanResult(await requestReview(message));
    Object.assign(state, buildDrafts(result), { result, partial, reviewed: message, edited: false });
    history.replaceState(null, "", "#tab-review");
    save();
  } catch (error) {
    showError(error.message, true);
  } finally {
    busy = false;
    $("reviewBtn").disabled = $("resetBtn").disabled = false;
    render();
    // Stagger the cards in after a review only, not on every tab switch.
    $("panel-review").classList.add("enter");
    setTimeout(() => $("panel-review").classList.remove("enter"), 1200);
  }
}

async function copyText(text, button) {
  const label = button.textContent;
  button.disabled = true;
  try {
    await navigator.clipboard.writeText(text);
    button.textContent = "Copied";
  } catch {
    button.textContent = "Copy failed. Select the text and copy it.";
  }
  setTimeout(() => { button.textContent = label; button.disabled = false; }, 2000);
}

function setMessage(text) {
  state.message = text;
  $("stale").hidden = text.trim() === state.reviewed;
  save();
}

$("message").addEventListener("input", (event) => setMessage(event.target.value));
$("reviewBtn").addEventListener("click", review);
$("retryBtn").addEventListener("click", review);
for (const [id, sample] of [["sampleBtn", SAMPLE], ["bakeryBtn", SAMPLE_BAKERY]]) {
  $(id).addEventListener("click", () => {
    const current = $("message").value;
    if (current.trim() && !DEMOS.has(current) && !confirm("Replace your message with the sample?")) return;
    $("message").value = sample;
    showError("", false);
    setMessage(sample);
  });
}
$("resetBtn").addEventListener("click", () => {
  if (!confirm("Delete this message and all your edits?")) return;
  try { localStorage.removeItem(STORAGE_KEY); } catch { /* nothing stored */ }
  history.replaceState(null, "", location.pathname);
  location.reload();
});
for (const id of ["brief", "questions"]) {
  $(id).addEventListener("input", (event) => { state[id] = event.target.value; markEdited(); });
}
$("addItemBtn").addEventListener("click", () => {
  state.checklist.push({ text: "", done: false });
  markEdited();
  renderChecklist();
  $("checklist").lastElementChild.querySelector('[type="text"]').focus();
});
TABS.forEach((name, index) => {
  $("t-" + name).addEventListener("click", () => { location.hash = "tab-" + name; });
  $("t-" + name).addEventListener("keydown", (event) => {
    const step = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
    if (!step) return;
    const next = TABS[(index + step + TABS.length) % TABS.length];
    location.hash = "tab-" + next;
    $("t-" + next).focus();
  });
});
window.addEventListener("hashchange", showTab);
document.querySelectorAll("[data-copy]").forEach((button) => {
  button.addEventListener("click", () => {
    const list = state.checklist.map((i) => `[${i.done ? "x" : " "}] ${i.text}`).join("\n");
    copyText(button.dataset.copy === "brief" ? `${state.brief}\n\nDeliverables checklist\n${list}` : state.questions, button);
  });
});

// Soft spotlight that follows the pointer across clickable cards.
$("panel-review").addEventListener("pointermove", (event) => {
  const card = event.target.closest("button.card");
  if (!card) return;
  const box = card.getBoundingClientRect();
  card.style.setProperty("--x", `${event.clientX - box.left}px`);
  card.style.setProperty("--y", `${event.clientY - box.top}px`);
});

load();
$("message").value = state.message;
render();
