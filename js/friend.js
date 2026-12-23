// What friends see: join, wait, watch the globe, open the gift.
import { h, fill, explain, copy, playerForm } from "./ui.js";
import { globe, gift } from "./scene.js";
import { inviteLink, privateLink, secret } from "./links.js";

const GLOBE_MS = 4500;

export function start(root, store, id, linkToken) {
  const key = `ssn-${id}`;
  const seenKey = `ssn-seen-${id}`;
  if (linkToken) {
    localStorage.setItem(key, linkToken);
    // Keep the private part out of the address bar in case this page is shared.
    history.replaceState(null, "", inviteLink(id));
  }
  let token = localStorage.getItem(key);
  let info, me, editing = false, removed = false, stopMe;
  let overlay = null, globeStart = 0, shownDraw = null, run = 0;

  // These stay in place for the whole visit, so edits show up on whatever screen is open.
  const title = h("h1", {}, "Secret St. Nick");
  const noteText = h("p", { class: "note-text" });
  const note = h("section", { class: "panel note", hidden: true }, h("h2", {}, "From the organizer"), noteText);

  const page = (...body) => fill(root,
    h("header", { class: "hero" }, title),
    note,
    h("div", { class: "stack" }, ...body));

  const showGlobe = (names) => {
    if (overlay) return;
    overlay = globe(names); globeStart = Date.now();
    document.body.append(overlay);
  };
  const hideGlobe = () => { overlay?.remove(); overlay = null; };

  const keepLink = () => h("div", { class: "stack" },
    h("p", { class: "small muted center" }, "This phone will remember you. To check from another device, save your private link and don't share it."),
    h("button", { onclick: () => copy(privateLink(id, token), "Private link copied") }, "Copy my private link"));

  function follow() {
    stopMe?.();
    me = undefined;
    stopMe = store.watchPlayer(id, token, (p) => {
      if (!p) {
        stopMe?.(); stopMe = null; token = null; me = null; removed = true;
        localStorage.removeItem(key);
      } else me = p;
      render();
    }, explain);
  }

  async function reveal() {
    const mine = ++run;
    const { drawId, names } = info;
    if (shownDraw === drawId) return;
    if (localStorage.getItem(seenKey) !== drawId || overlay) {
      showGlobe(names);
      await new Promise((r) => setTimeout(r, Math.max(0, globeStart + GLOBE_MS - Date.now())));
    }
    try {
      const match = await store.getMatch(id, token);
      if (mine !== run) return; // a redraw or reopen overtook this one
      hideGlobe();
      if (!match) return page(h("p", { class: "center" }, "We couldn't find your match. Ask the organizer to redraw."));
      localStorage.setItem(seenKey, drawId);
      shownDraw = drawId;
      page(gift(match), keepLink());
    } catch (e) {
      if (mine !== run) return;
      hideGlobe(); explain(e);
      page(h("button", { class: "primary big", onclick: reveal }, "Try again"));
    }
  }

  function render() {
    if (info === undefined || (token && me === undefined)) return;
    if (info === null) return page(h("p", { class: "center" }, "This invite link doesn't work. Ask the organizer for a new one."));
    if (info.status !== "open") editing = false;

    if (token && info.status === "drawing") { run++; shownDraw = null; return showGlobe(info.names); }
    if (token && info.status === "drawn") return reveal();
    run++; shownDraw = null; hideGlobe();

    if (info.status !== "open") {
      return page(h("div", { class: "panel stack center" }, h("h2", {}, "Names have been drawn"),
        h("p", {}, "The group is closed. If you already joined, open your private link or ask the organizer to resend it.")));
    }
    if (!token || editing) {
      // Leave a half-filled form alone when something else updates.
      if (root.querySelector("form")) return;
      return page(
        removed && h("p", { class: "panel center" }, "The organizer removed you from the group. If that was a mistake, join again."),
        !editing && h("p", { class: "center" }, "Add your name and a few gift ideas to join."),
        h("div", { class: "panel" }, playerForm({
          values: editing ? me : {},
          submit: editing ? "Save" : "Join",
          onCancel: editing && (() => { editing = false; page(); render(); }),
          onSave: async (values) => {
            if (editing) {
              await store.editPlayer(id, token, values);
              me = { ...me, ...values }; editing = false; page(); render();
            } else {
              const fresh = secret();
              await store.addPlayer(id, fresh, values);
              token = fresh; removed = false;
              localStorage.setItem(key, token);
              page(); follow();
            }
          },
        })));
    }
    page(
      h("div", { class: "panel stack center" },
        h("h2", {}, `You're in, ${me.name}!`),
        h("p", {}, "Keep this page open. Your match will appear here when the organizer draws names."),
        h("p", { class: "muted" }, me.interests ? `Your interests: ${me.interests}` : "You haven't added any gift interests."),
        h("button", { onclick: () => { editing = true; render(); } }, "Edit my details")),
      keepLink());
  }

  if (token) follow();
  store.watchExchange(id, (x) => {
    info = x;
    title.textContent = x?.name ?? "Secret St. Nick";
    noteText.textContent = x?.message ?? "";
    note.hidden = !x?.message;
    render();
  }, (e) => {
    explain(e);
    hideGlobe();
    page(h("p", { class: "center" }, "The exchange couldn't load."),
      h("button", { class: "primary big", onclick: () => location.reload() }, "Try again"));
  });
}
