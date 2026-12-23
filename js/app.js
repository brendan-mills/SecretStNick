import { startSnow } from "./scene.js";
import { h, explain } from "./ui.js";

startSnow(document.getElementById("snow"));
addEventListener("hashchange", () => location.reload());

const root = document.getElementById("app");
const local = ["localhost", "127.0.0.1"].includes(location.hostname);
const demo = local && new URLSearchParams(location.search).has("demo");

// Invite links look like #e=<exchange>. Private links add &p=<player>.
const params = new URLSearchParams(location.hash.slice(1));
try {
  const store = await (demo ? import("./demo-store.js") : import("./store.js"));
  if (params.get("e")) (await import("./friend.js")).start(root, store, params.get("e"), params.get("p"));
  else (await import("./admin.js")).start(root, store);
} catch (e) {
  explain(e);
  root.replaceChildren(h("div", { class: "stack center" },
    h("h1", {}, "Secret St. Nick"),
    h("p", {}, "The page couldn't load. Check your connection and try again."),
    h("button", { onclick: () => location.reload() }, "Try again")));
}
