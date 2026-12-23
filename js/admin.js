// The organizer's side: sign in, invite, manage the group, draw, redraw.
import { h, fill, action, askText, confirmBox, copy, explain, playerForm, toast } from "./ui.js";
import { globe, gift } from "./scene.js";
import { inviteLink, privateLink, secret } from "./links.js";
import { activeCouples, draw, whyNot } from "./draw.js";

const GLOBE_MS = 4500;
const LAST = "ssn-last-open"; // the exchange this tab had open
const QR_LIB = "https://cdn.jsdelivr.net/npm/qrcode-generator@1.4.4/+esm";

export function start(root, store) {
  let stops = [];
  const cleanup = () => { stops.forEach((s) => s()); stops = []; };
  const hero = (title, text) => h("header", { class: "hero" }, h("h1", {}, title), text && h("p", { class: "muted" }, text));
  const page = (...body) => { root.classList.remove("wide"); fill(root, ...body); };
  const signOutBtn = () => h("button", { class: "link", onclick: action(store.signOut) }, "Sign out");

  function gate({ signedIn, role }) {
    cleanup();
    if (!signedIn) {
      return page(hero("Secret St. Nick", "A gift exchange for you and your friends."),
        h("div", { class: "panel stack center" },
          h("p", {}, "Here to join? Use the link or QR code from your organizer."),
          h("button", { class: "primary big", onclick: action(store.signIn) }, "Organizer sign-in")));
    }
    if (role === "claimable") {
      return page(hero("Secret St. Nick"), h("div", { class: "panel stack center" },
        h("h2", {}, "Set yourself up as organizer"),
        h("p", {}, "This Google account will be the only one that can run gift exchanges on this site."),
        h("button", { class: "primary big", onclick: action(async () => { await store.claim(); home(); }) }, "Make me the organizer"), signOutBtn()));
    }
    if (role === "other") {
      return page(hero("Secret St. Nick"), h("div", { class: "panel stack center" },
        h("p", {}, "This site already has an organizer, and it isn't this Google account."), signOutBtn()));
    }
    home();
  }

  /** Reopens the exchange you were in, goes straight to an only one, or lists them all. */
  function home() {
    let first = true;
    list((all) => {
      if (!first) return false;
      first = false;
      const last = all.find((x) => x.id === sessionStorage.getItem(LAST)) ?? (all.length === 1 ? all[0] : null);
      if (last) manage(last.id);
      else if (!all.length) create();
      return !!last || !all.length;
    });
  }

  const summary = ({ status, names }) => ({
    open: "Open for joining", drawing: "Drawing names",
  })[status] ?? `Names drawn for ${names.length} people`;

  function list(intercept = () => false) {
    cleanup();
    let done = false;
    const stop = store.watchExchanges((all) => {
      if (done) return;
      if (intercept(all)) { done = true; return; }
      page(hero("Your exchanges"),
        h("div", { class: "stack" },
          h("ul", { class: "stack list-cards" }, all.map((x) => h("li", {},
            h("button", { class: "card", onclick: () => manage(x.id) }, h("b", {}, x.name), h("span", {}, summary(x)))))),
          h("button", { class: "primary big", onclick: () => create(() => list()) }, "New exchange"),
          h("p", { class: "center" }, signOutBtn())));
    }, explain);
    // manage() and create() run their own cleanup, which must also stop this list.
    if (done) stop(); else stops.push(stop);
  }

  function create(onCancel) {
    cleanup();
    const name = h("input", { maxlength: 60, required: true, value: `Secret Santa ${new Date().getFullYear()}` });
    page(hero("Start a gift exchange"), h("form", {
      class: "panel stack",
      onsubmit: action(async () => {
        if (!name.value.trim()) throw new Error("Please give the exchange a name.");
        const id = secret();
        await store.createExchange(id, name.value.trim());
        manage(id);
      }),
    }, h("label", {}, "Exchange name", name), h("button", { type: "submit", class: "primary big" }, "Create"),
      onCancel && h("button", { type: "button", onclick: onCancel }, "Cancel")),
      h("p", { class: "center" }, signOutBtn()));
  }

  function manage(id) {
    cleanup();
    sessionStorage.setItem(LAST, id);
    let info, settings, players;
    let meMode = null;      // "form" while the organizer fills in their details
    let drawing = false;    // this tab is running the draw
    let ownDraw = null;     // draw whose gift is on screen
    let allDraw = null;     // draw whose full list is on screen
    const box = (cls = "panel stack") => h("section", { class: cls });
    const invite = box(), message = box(), people = box(), mine = box(), couples = box(), controls = box("stack"), all = box();
    const title = h("h1", {});
    root.classList.add("wide");
    fill(root, h("header", { class: "hero" },
      h("div", {}, h("button", { class: "link", onclick: () => { sessionStorage.removeItem(LAST); list(); } }, "All exchanges")),
      title,
      h("div", {}, h("button", {
        class: "link",
        onclick: action(async () => {
          const name = await askText("Rename this exchange", info.name, 60, "Save");
          if (name && name !== info.name) await store.updateExchange(id, { name });
        }),
      }, "Rename"))),
      h("div", { class: "stack columns" },
        h("div", { class: "stack" }, invite, message, mine),
        h("div", { class: "stack" }, people, couples, controls, all, h("p", { class: "center" }, signOutBtn()))));

    const link = inviteLink(id);
    const qr = h("div", { class: "qr", role: "img", "aria-label": "QR code for the invite link" });
    invite.append(h("h2", {}, "Invite your friends"), qr, h("p", { class: "url small muted" }, link),
      h("div", { class: "row" },
        h("button", { onclick: () => copy(link, "Invite link copied") }, "Copy link"),
        navigator.share && h("button", { onclick: () => navigator.share({ title: "Secret Santa", text: "Join our Secret Santa!", url: link }).catch(() => {}) }, "Share")));
    import(QR_LIB).then(({ default: qrcode }) => {
      const code = qrcode(0, "M"); code.addData(link); code.make();
      qr.innerHTML = code.createSvgTag({ scalable: true, margin: 8 });
    }).catch(() => { qr.hidden = true; toast("The QR code couldn't load. You can still share the link."); });

    let savedMessage = "";
    const messageInput = h("textarea", {
      maxlength: 500, "aria-label": "Message to everyone",
      placeholder: "Where: Northgate Mall\nPrice cap: $30",
      oninput: () => { messageBtn.disabled = messageInput.value.trim() === savedMessage; },
    });
    const messageBtn = h("button", {
      disabled: true,
      onclick: async () => {
        const text = messageInput.value.trim();
        messageBtn.disabled = true;
        try {
          await store.updateExchange(id, { message: text });
          toast(text ? "Message saved. Everyone can see it." : "Message removed.");
        } catch (e) { explain(e); messageBtn.disabled = false; }
      },
    }, "Save message");
    message.append(h("h2", {}, "Message to everyone"),
      h("p", { class: "muted" }, "Where you're shopping, the price cap, the date. You can change it any time."),
      messageInput, messageBtn);

    function renderMessage() {
      const latest = info.message ?? "";
      // Don't overwrite something half-typed.
      if (messageInput.value.trim() === savedMessage) messageInput.value = latest;
      savedMessage = latest;
      messageBtn.disabled = messageInput.value.trim() === savedMessage;
    }

    const nameOf = (token) => players.find((p) => p.id === token)?.name ?? "Someone";

    function renderPeople() {
      const open = info.status === "open";
      fill(people,
        h("div", { class: "head" }, h("h2", {}, "In the group"), h("span", { class: "count" }, String(players.length))),
        players.length ? h("ul", { class: "list" }, players.map((p) => h("li", {},
          h("div", { class: "who" }, h("b", {}, p.name + (p.id === settings.adminToken ? " (you)" : "")), h("span", {}, p.interests)),
          p.id !== settings.adminToken && h("button", { class: "link", "aria-label": `Copy ${p.name}'s private link`, onclick: () => copy(privateLink(id, p.id), `${p.name}'s private link copied. Send it only to them.`) }, "Link"),
          open && h("button", { class: "link", "aria-label": `Remove ${p.name}`, onclick: action(() => remove(p)) }, "Remove"))))
          : h("p", { class: "muted" }, "Nobody yet. Friends show up here as they join."));
    }

    async function remove(p) {
      if (!await confirmBox(`Remove ${p.name}?`, "They'll leave the group right away. They can join again with the invite link.", "Remove")) return;
      await store.removePlayer(id, p.id, {
        couples: settings.couples.filter(({ a, b }) => a !== p.id && b !== p.id),
        adminToken: settings.adminToken === p.id ? null : settings.adminToken,
      });
    }

    function renderMine() {
      const me = players.find((p) => p.id === settings.adminToken);
      const open = info.status === "open";
      if (!open) meMode = null;
      mine.hidden = !open && !me;
      if (mine.hidden) return;
      if (info.status === "drawn") {
        if (ownDraw === info.drawId) return;
        ownDraw = info.drawId;
        const current = info.drawId;
        fill(mine, h("h2", {}, "Your match"));
        store.getMatch(id, me.id).then((m) => { if (ownDraw === current && m) mine.append(gift(m)); })
          .catch((e) => { ownDraw = null; explain(e); });
        return;
      }
      ownDraw = null;
      if (meMode === "form") {
        if (mine.querySelector("form")) return;
        return fill(mine, h("h2", {}, me ? "Your details" : "Join the exchange"), playerForm({
          values: me, submit: me ? "Save" : "Join",
          onCancel: () => { meMode = null; renderMine(); },
          onSave: async (values) => {
            if (me) await store.editPlayer(id, me.id, values);
            else {
              const token = secret();
              // Saved first so the new entry is always recognised as the organizer's.
              await store.updateSettings(id, { adminToken: token });
              await store.addPlayer(id, token, values);
            }
            meMode = null; renderMine();
          },
        }));
      }
      fill(mine, h("h2", {}, "Are you playing?"),
        h("p", {}, me ? `You're in as ${me.name}.` : "You're only organizing right now."),
        open && h("button", { onclick: () => { meMode = "form"; renderMine(); } }, me ? "Edit my details" : "Include me"));
    }

    function renderCouples() {
      couples.hidden = info.status !== "open";
      if (couples.hidden) return;
      const ids = players.map((p) => p.id);
      const active = activeCouples(ids, settings.couples);
      const taken = new Set(active.flatMap(({ a, b }) => [a, b]));
      const free = players.filter((p) => !taken.has(p.id));
      const kept = [...couples.querySelectorAll("select")].map((s) => s.value);
      const pick = (label, i) => {
        const s = h("select", { "aria-label": label }, h("option", { value: "" }, label), free.map((p) => h("option", { value: p.id }, p.name)));
        if (free.some((p) => p.id === kept[i])) s.value = kept[i];
        return s;
      };
      const a = pick("First person", 0), b = pick("Second person", 1);
      fill(couples, h("h2", {}, "Couples"),
        h("p", { class: "muted" }, "Partners won't draw each other."),
        active.length > 0 && h("ul", { class: "list" }, active.map((c) => h("li", {},
          h("div", { class: "who" }, `${nameOf(c.a)} and ${nameOf(c.b)}`),
          h("button", { class: "link", "aria-label": `Separate ${nameOf(c.a)} and ${nameOf(c.b)}`, onclick: action(() => store.updateSettings(id, { couples: active.filter((x) => x !== c) })) }, "Remove")))),
        free.length > 1 && h("div", { class: "couple" }, a, b),
        free.length > 1 && h("button", {
          onclick: action(async () => {
            if (!a.value || !b.value || a.value === b.value) throw new Error("Pick two different people.");
            await store.updateSettings(id, { couples: [...active, { a: a.value, b: b.value }] });
          }),
        }, "Add couple"));
    }

    async function runDraw() {
      const before = info.status === "drawn" ? "drawn" : "open";
      drawing = true;
      const overlay = globe(players.map((p) => p.name));
      document.body.append(overlay);
      const wait = new Promise((r) => setTimeout(r, GLOBE_MS));
      try {
        // Closing the group first means nobody can slip in mid-draw.
        await store.updateExchange(id, { status: "drawing", names: players.map((p) => p.name) });
        try {
          const group = await store.getPlayers(id);
          const pairs = draw(group.map((p) => p.id), settings.couples);
          const byId = new Map(group.map((p) => [p.id, p]));
          await wait;
          await store.saveDraw(id, group.map((p) => {
            const to = byId.get(pairs.get(p.id));
            return { from: p.id, name: to.name, interests: to.interests };
          }), secret(12));
        } catch (e) {
          // Matches are only ever replaced all at once, so the old state still holds.
          await store.updateExchange(id, { status: before });
          throw e;
        }
      } finally { drawing = false; overlay.remove(); render(); }
    }

    function renderControls() {
      const reason = whyNot(players.map((p) => p.id), settings.couples);
      if (info.status === "open") {
        fill(controls,
          h("button", {
            class: "primary big", disabled: !!reason,
            onclick: action(async () => {
              if (await confirmBox(`Draw names for ${players.length} people?`, "Joining closes and everyone sees their match right away.", "Draw names")) await runDraw();
            }),
          }, "Draw names"),
          reason && h("p", { class: "center muted" }, reason));
      } else if (info.status === "drawing") {
        fill(controls, ...(drawing ? [] : [
          h("p", { class: "center" }, "The last draw didn't finish."),
          h("button", { class: "primary big", onclick: action(runDraw) }, "Finish the draw")]));
      } else {
        fill(controls,
          h("button", {
            class: "primary big",
            onclick: action(async () => {
              if (await confirmBox("Redraw everyone?", "All current matches are replaced. Anyone who already started shopping will have a new person.", "Redraw")) await runDraw();
            }),
          }, "Redraw names"),
          h("button", {
            onclick: action(async () => {
              if (await confirmBox("Reopen the group?", "All current matches are deleted so people can join or be removed. You'll need to draw again.", "Reopen")) await store.reopen(id);
            }),
          }, "Reopen the group"));
      }
    }

    function renderAll() {
      all.hidden = info.status !== "drawn";
      if (all.hidden) { allDraw = null; return; }
      if (allDraw === info.drawId) return;
      allDraw = info.drawId;
      const current = info.drawId;
      const show = async () => {
        const list = await store.getMatches(id);
        if (allDraw !== current) return;
        const to = new Map(list.map((m) => [m.id, m.name]));
        fill(all, h("h2", {}, "All matches"),
          h("ul", { class: "list" }, players.map((p) => h("li", {}, h("div", { class: "who" }, h("b", {}, p.name), h("span", {}, `gives to ${to.get(p.id) ?? "nobody"}`))))),
          playing && h("button", { onclick: () => { allDraw = null; renderAll(); } }, "Hide matches"));
      };
      const playing = players.some((p) => p.id === settings.adminToken);
      if (!playing) { show().catch((e) => { allDraw = null; explain(e); }); return; }
      const btn = h("button", { disabled: true, onclick: (e) => action(show)(e) }, "Show all matches");
      fill(all, h("h2", {}, "All matches"),
        h("p", {}, "You're playing too, so these are hidden."),
        h("label", { class: "check" }, h("input", { type: "checkbox", onchange: (e) => { btn.disabled = !e.target.checked; } }), "I want to spoil the surprise"),
        btn);
    }

    function render() {
      if (!info || !settings || !players) return;
      title.textContent = info.name;
      invite.hidden = info.status !== "open";
      renderMessage(); renderPeople(); renderMine(); renderCouples(); renderControls(); renderAll();
    }
    stops = [
      store.watchExchange(id, (x) => { info = x; render(); }, explain),
      store.watchSettings(id, (x) => { settings = x; render(); }, explain),
      store.watchPlayers(id, (x) => { players = x; render(); }, explain),
    ];
  }

  store.onAdmin(gate, (e) => {
    explain(e);
    page(hero("Secret St. Nick"), h("div", { class: "panel stack center" },
      h("p", {}, e.code === "permission-denied" ? "The database rules haven't been published yet." : "Couldn't load your account."),
      h("button", { onclick: () => location.reload() }, "Try again"), signOutBtn()));
  });
}
