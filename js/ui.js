// Small DOM helpers. Text always goes in as text, never as HTML.
export function h(tag, props = {}, ...children) {
  const el = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (value === undefined || value === null || value === false) continue;
    if (key.startsWith("on") || key === "value" || key === "checked") el[key] = value;
    else el.setAttribute(key, value === true ? "" : value);
  }
  return fill(el, ...children);
}

/** Replaces an element's contents, skipping empty slots like null and false. */
export function fill(el, ...children) {
  el.replaceChildren(...children.flat().filter((c) => c !== null && c !== undefined && c !== false));
  return el;
}

let toastTimer;
export function toast(text) {
  document.getElementById("toast")?.remove();
  const el = h("div", { id: "toast", role: "status" }, text);
  document.body.append(el);
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.remove(), 4000);
}

export function explain(error) {
  console.error(error);
  const messages = {
    "permission-denied": "That isn't allowed right now. The group may be closed.",
    "unavailable": "Can't reach the server. Check your connection and try again.",
    "auth/unauthorized-domain": "This web address isn't on the Firebase authorized domains list yet.",
    "auth/popup-blocked": "Your browser blocked the sign-in window. Allow pop-ups and try again.",
    "auth/network-request-failed": "Can't reach Google. Check your connection and try again.",
  };
  if (error.code === "auth/popup-closed-by-user" || error.code === "auth/cancelled-popup-request") return;
  toast(messages[error.code] ?? (error.code ? "Something went wrong. Please try again." : error.message));
}

/** Runs an async action with the button disabled, reporting any failure. */
export const action = (fn) => async (event) => {
  const el = event.currentTarget;
  const btn = el.tagName === "FORM" ? el.querySelector("button[type=submit]") : el;
  event.preventDefault();
  btn.disabled = true;
  try { await fn(event); } catch (e) { explain(e); } finally { btn.disabled = false; }
};

export function confirmBox(title, body, yes) {
  return new Promise((resolve) => {
    const box = h("dialog", {}, h("form", { method: "dialog", class: "stack" },
      h("h2", {}, title), h("p", {}, body),
      h("div", { class: "row" }, h("button", { value: "no" }, "Cancel"), h("button", { value: "yes", class: "primary" }, yes))));
    box.onclose = () => { resolve(box.returnValue === "yes"); box.remove(); };
    document.body.append(box);
    box.showModal();
  });
}

/** Asks for one line of text. Resolves to the trimmed text, or null if cancelled. */
export function askText(title, value, maxlength, yes) {
  return new Promise((resolve) => {
    const input = h("input", { value, maxlength, required: true, pattern: ".*\\S.*", "aria-label": title });
    const box = h("dialog", {}, h("form", { method: "dialog", class: "stack" },
      h("h2", {}, title), input,
      h("div", { class: "row" },
        h("button", { type: "button", onclick: () => box.close("no") }, "Cancel"),
        h("button", { value: "yes", class: "primary" }, yes))));
    box.onclose = () => { resolve(box.returnValue === "yes" ? input.value.trim() : null); box.remove(); };
    document.body.append(box);
    box.showModal();
    input.select();
  });
}

export async function copy(text, done) {
  try { await navigator.clipboard.writeText(text); toast(done); }
  catch { prompt("Copy this link:", text); }
}

/** The name + interests form, used by friends and by the organizer. */
export function playerForm({ values = {}, submit, onSave, onCancel }) {
  const name = h("input", { name: "name", required: true, maxlength: 40, autocomplete: "name", value: values.name ?? "" });
  const interests = h("textarea", { name: "interests", maxlength: 500, value: values.interests ?? "", placeholder: "Coffee, mystery novels, fuzzy socks…" });
  return h("form", {
    class: "stack",
    onsubmit: action(async () => {
      const clean = { name: name.value.trim(), interests: interests.value.trim() };
      if (!clean.name) throw new Error("Please enter your name.");
      await onSave(clean);
    }),
  },
    h("label", {}, "Your name", name),
    h("label", {}, "Gift interests", interests),
    h("button", { type: "submit", class: "primary big" }, submit),
    onCancel && h("button", { type: "button", onclick: onCancel }, "Cancel"));
}
