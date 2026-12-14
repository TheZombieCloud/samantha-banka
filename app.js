// ============================================================
//  LOVE-DEX  ·  how the device works
//
//  You shouldn't need to change anything in here.
//    Words and voice messages:  content.js
//    Drawings:                  sprites.js
//    Colours:                   the top of style.css
// ============================================================

(function () {
  "use strict";

  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => [...document.querySelectorAll(sel)];
  const root = document.documentElement;
  const lcd = $("#screen");
  const query = new URLSearchParams(location.search);
  const calm = window.matchMedia("(prefers-reduced-motion: reduce)");
  const LOOKS = ["rose", "mint", "night"];

  // The admin page (the admin folder) shows changes that aren't saved yet on this very
  // device. It puts this page in a frame and hands over a draft in the frame's name.
  // Only a page from this same site can do that.
  const draft = (function () {
    try {
      if (window.parent === window || !window.name.startsWith("lovedex-draft:")) return null;
      if (location.protocol !== "file:" && window.parent.location.origin !== location.origin) return null;
      const handed = JSON.parse(window.name.slice(14));
      return handed && typeof handed === "object" && handed.content ? handed : null;
    } catch (e) {
      return null; // a stranger's page, or a name that isn't a draft
    }
  })();
  const C = draft ? draft.content : window.CONTENT; // the words

  // ------------------------------------------------------------
  //  Small tools
  // ------------------------------------------------------------

  // h("div.box.say", { onclick: fn }, "text", element, [more, elements])
  function h(spec, attrs, ...kids) {
    const [tag, ...classes] = spec.split(".");
    const el = document.createElement(tag);
    if (classes.length) el.className = classes.join(" ");
    Object.entries(attrs || {}).forEach(([key, value]) => {
      if (value == null || value === false) return;
      if (key.startsWith("on")) el.addEventListener(key.slice(2), value);
      else el.setAttribute(key, value);
    });
    el.append(...kids.flat().filter((kid) => kid != null && kid !== false && kid !== ""));
    return el;
  }

  const no3 = (n) => String(n).padStart(3, "0");
  const clock = (secs) => `${Math.floor(secs / 60)}:${String(Math.floor(secs % 60)).padStart(2, "0")}`;
  const when = (ms) => new Date(ms).toLocaleDateString(undefined, { day: "numeric", month: "short" });

  // What the device remembers between visits. A private window may refuse; then it just forgets.
  // A preview of a draft remembers nothing and leaves nothing behind.
  const memory = {
    read(key, fallback) {
      if (draft) return fallback;
      try {
        const raw = localStorage.getItem("lovedex:" + key);
        return raw === null ? fallback : JSON.parse(raw);
      } catch (e) {
        return fallback;
      }
    },
    write(key, value) {
      if (draft) return;
      try {
        localStorage.setItem("lovedex:" + key, JSON.stringify(value));
      } catch (e) {
        // nothing to do
      }
    },
  };

  // A typo in a file that gets edited by hand stops it loading. Say which file, and which line.
  function oops(file) {
    const err = (window.LOAD_ERRORS || []).find((e) => (e.filename || "").includes(file));
    lcd.append(h("div.view.view-oops", null,
      h("h2", null, file + " has a typo"),
      h("p", null, err ? `Line ${err.lineno}: ${err.message}` : "It didn't load. The browser console says which line."),
      h("p", null, "Look at that line and the one above it. It's usually a missing comma at the end of a line, or a quote that never closes.")));
  }

  // ------------------------------------------------------------
  //  The look: colours come from style.css, pictures from sprites.js
  // ------------------------------------------------------------
  if (!window.Pixel) {
    oops("sprites.js");
    return;
  }
  const frames = document.head.appendChild(document.createElement("style"));
  const frame = (sel, art, slice, px) =>
    `${sel}{border:${slice * px}px solid transparent;border-image:url(${Pixel.url(art, px)}) ${slice * px * Pixel.dpr} / ${slice * px}px}`;
  let look = "rose";

  function wear(name, remember) {
    look = LOOKS.includes(name) ? name : "rose";
    root.dataset.theme = look;
    const css = getComputedStyle(root);
    const v = (prop) => css.getPropertyValue(prop).trim();
    const tones = [v("--t0"), v("--t1"), v("--t2"), v("--t3")];
    const mono = v("--mono") === "1";
    root.toggleAttribute("data-mono", mono);
    Pixel.setTheme({
      mono,
      tones,
      outline: v("--sprite-line"),
      roles: {
        0: tones[0], 1: tones[1], 2: tones[2], 3: tones[3], a: v("--accent"),
        K: v("--line"), H: v("--shell-hi"), S: v("--shell"), L: v("--shell-lo"),
        Z: v("--bezel"), z: v("--bezel-lo"),
        P: v("--pad"), p: v("--pad-hi"), q: v("--pad-lo"),
        b: v("--btn"), h: v("--btn-hi"), d: v("--btn-lo"),
        i: v("--page-ink"),
      },
    });
    frames.textContent = [
      frame(".device", "fShell", 5, 3),
      frame(".bezel", "fBezel", 3, 3),
      frame(".box", "fBox", 4, 2),
      `body{background-image:url(${Pixel.url("tile", 4)});background-size:64px 64px}`,
    ].join("\n");
    $('meta[name="theme-color"]').content = v("--page");
    $$("[data-look]").forEach((el) => { el.textContent = look; });
    if (remember) memory.write("theme", look);
  }

  $("#lamp").append(Pixel.make("lamp", 4));
  $("#dpad").prepend(Pixel.make("dpad", 4));
  $$(".ab button").forEach((btn) => btn.prepend(Pixel.make("btn", 4)));
  $$(".pills i").forEach((pill) => pill.append(Pixel.make("pill", 2)));
  wear(query.get("theme") || memory.read("theme") || (C || {}).theme);

  // ------------------------------------------------------------
  //  The words (content.js)
  // ------------------------------------------------------------
  if (!C || !Array.isArray(C.entries)) {
    oops("content.js");
    return;
  }

  const her = String(C.herName || "you");
  const me = String(C.myName || "me");
  const title = String(C.title || "LOVE-DEX");
  const say = (words) => String(words || "").replace(/\{her\}/gi, her).replace(/\{me\}/gi, me);

  // Chips get dark or white lettering, whichever reads better on their colour.
  const dropper = document.createElement("canvas").getContext("2d");
  function inkOn(color) {
    dropper.fillStyle = "#000";
    dropper.fillStyle = color; // any CSS colour comes back as #rrggbb
    const [r, g, b] = [1, 3, 5].map((i) => {
      const c = parseInt(dropper.fillStyle.slice(i, i + 2), 16) / 255;
      return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.21 ? "#2b1d2a" : "#ffffff";
  }

  const types = (C.types || []).map((t) => ({
    name: String(t.name),
    sprite: Pixel.SPRITES[t.sprite] ? t.sprite : "heart",
    color: t.color || "",
    ink: t.color ? inkOn(t.color) : "",
  }));
  const typeNamed = (name) => types.find((t) => t.name.toLowerCase() === String(name).trim().toLowerCase());

  const entries = C.entries.map((e, i) => {
    const mine = (e.types || []).map(typeNamed).filter(Boolean);
    return {
      no: i + 1,
      key: String(e.name),
      name: String(e.name || "???"),
      text: say(e.text),
      audio: e.audio || "",
      types: mine,
      sprite: Pixel.SPRITES[e.sprite] ? e.sprite : mine.length ? mine[0].sprite : "heart",
    };
  });

  // A scope is the pile of entries she is flipping through: all of them, or one mood's
  // (voice messages first).
  const everything = { all: true, items: entries };
  function scopeOf(type) {
    const mine = entries.filter((e) => e.types.includes(type));
    return { type, items: [...mine.filter((e) => e.audio), ...mine.filter((e) => !e.audio)] };
  }
  const feelings = types.filter((t) => scopeOf(t).items.length);
  const pinnedType = C.pinned && typeNamed(C.pinned.type);
  const pinned = pinnedType && feelings.includes(pinnedType)
    ? { label: String(C.pinned.label || pinnedType.name), type: pinnedType }
    : null;

  const saved = memory.read("seen", {});
  const seen = saved && typeof saved === "object" && !Array.isArray(saved) ? saved : {}; // entry name -> when she first opened it
  if (draft && draft.seen !== "none") entries.forEach((e) => { seen[e.key] = Date.now(); }); // a preview has opened them all

  $("#brand").textContent = title;
  $("#brand").classList.toggle("long", title.length > 12);
  document.title = title;

  // ------------------------------------------------------------
  //  Building blocks for the screens
  // ------------------------------------------------------------
  let buttons = {}; // what the device buttons do on the screen that's showing
  let tidy = [];    // things to stop when that screen goes away
  let here = { name: "", arg: null };
  const trail = []; // where B leads back to
  const cursor = { menu: 0, moods: 0, list: 0 }; // where the cursor was left on each list
  let greeted = false;

  // Bigger screens get bigger drawings.
  const BIG = { tall: 8, mid: 6, short: 4 };   // on an entry and the start screen
  const SMALL = { tall: 6, mid: 4, short: 0 }; // the mascot on the menu (0: no room for it)
  const sizeUp = () => {
    const tall = lcd.clientHeight;
    return tall >= 440 && lcd.clientWidth >= 300 ? "tall" : tall >= 350 ? "mid" : "short";
  };
  let size = "mid";

  // Is someone getting about with the Tab key? (A tap or a click can leave focus on a button too.)
  function tabbing() {
    const el = document.activeElement;
    if (!lcd.contains(el)) return false;
    try { return el.matches(":focus-visible"); } catch (e) { return true; } // an old browser: assume so
  }

  function show(name, arg) {
    const follow = tabbing();
    const arrow = follow && document.activeElement.closest(".pager") && document.activeElement.getAttribute("aria-label");
    tidy.splice(0).forEach((stop) => stop());
    here = { name, arg };
    size = lcd.dataset.size = sizeUp();
    buttons = SCREENS[name](arg) || {};
    if (follow) {
      // Focus comes along: the page-turning arrow she was on, or else the first thing worth pressing.
      const next = (arrow && lcd.querySelector(`.pager [aria-label="${arrow}"]`))
        || lcd.querySelector(".row.on") || lcd.querySelector(".play")
        || lcd.querySelector(".pager button:last-child") || lcd.querySelector("button");
      if (next) next.focus({ preventScroll: true });
    }
  }
  const open = (name, arg) => { trail.push(here); show(name, arg); };
  const back = () => { const was = trail.pop(); if (was) show(was.name, was.arg); };
  const home = () => { trail.length = 0; show("menu"); };

  function mount(name, ...kids) {
    const view = h("div.view.view-" + name, null, ...kids);
    lcd.replaceChildren(view);
    return view;
  }

  function stage(sprite, px) {
    const el = h("div.stage", null, h("span.bob", null, Pixel.make(sprite, px)), Pixel.make("platform", px));
    el.style.setProperty("--lift", px + "px");
    return el;
  }

  function chip(type) {
    const el = h("span.chip", null, type.name);
    if (type.color) {
      el.style.setProperty("--c", type.color);
      el.style.setProperty("--ink", type.ink);
    }
    return el;
  }

  // Something that may be taller than the screen: it scrolls, and an arrow blinks
  // while there is more below. A text box never shows half a line of writing.
  const LINE = 24; // the height of a line of writing (style.css: body)
  const fits = new Set(); // measured again when the screen changes size
  function scrolling(inner, spec) {
    const more = Pixel.make("more", 2);
    more.classList.add("more");
    inner.classList.add("scroll");
    const el = h(spec + ".scrolls", null, inner, more);
    const lined = el.classList.contains("say");
    const update = () => el.classList.toggle("has-more", inner.scrollTop + inner.clientHeight < inner.scrollHeight - 2);
    const fit = () => {
      if (lined) {
        const top = inner.scrollTop;
        inner.style.maxHeight = "";
        inner.style.maxHeight = Math.max(LINE, Math.floor(inner.clientHeight / LINE) * LINE) + "px";
        inner.scrollTop = top; // measuring mustn't lose her place
      }
      update();
    };
    let rest = 0;
    let held = false;
    const settle = () => {
      clearTimeout(rest);
      rest = setTimeout(() => {
        const top = Math.round(inner.scrollTop / LINE) * LINE;
        if (!held && Math.abs(top - inner.scrollTop) > 0.5) inner.scrollTop = top;
      }, 150);
    };
    inner.addEventListener("scroll", () => { update(); if (lined) settle(); }, { passive: true });
    if (lined) {
      // A finger can leave the writing anywhere; once it lets go, settle on a whole line.
      inner.addEventListener("touchstart", () => { held = true; }, { passive: true });
      ["touchend", "touchcancel"].forEach((name) => {
        inner.addEventListener(name, () => { held = false; settle(); }, { passive: true });
      });
    }
    queueMicrotask(fit); // as soon as the screen that asked for it is in place
    if (document.fonts) document.fonts.ready.then(fit);
    fits.add(fit);
    tidy.push(() => { fits.delete(fit); clearTimeout(rest); });
    return { el, by: (step) => { inner.scrollTop += step * 2 * LINE; } };
  }

  // A list with a cursor. `place` is which cursor to remember.
  function chooser(place, rows, pick) {
    const el = h("div.rows", null, rows);
    let at = Math.max(0, Math.min(cursor[place], rows.length - 1));
    const mark = () => {
      if (!rows.length) return;
      rows.forEach((row, i) => row.classList.toggle("on", i === at));
      cursor[place] = at;
      if (el.contains(document.activeElement)) rows[at].focus({ preventScroll: true });
      rows[at].scrollIntoView({ block: "nearest" });
    };
    const move = (step) => {
      if (!rows.length) return;
      at = (at + step + rows.length) % rows.length;
      mark();
    };
    rows.forEach((row, i) => {
      row.prepend(h("span.cur", null, Pixel.make("cursor", 2)));
      row.addEventListener("click", () => { at = i; mark(); pick(i); });
      row.addEventListener("focus", () => { if (at !== i) { at = i; mark(); } });
      row.addEventListener("pointermove", (ev) => {
        if (ev.pointerType === "mouse" && at !== i) { at = i; mark(); }
      });
    });
    return { el, ready: mark, keys: { up: () => move(-1), down: () => move(1), a: () => rows[at] && pick(at) } };
  }

  // Types words into a text box one letter at a time. A tap finishes it.
  function type(el, words, slowly) {
    const letters = Array.from(words);
    const shown = h("span");
    const unseen = h("span.ghost", { "aria-hidden": "true" }); // keeps the box its final size
    let n = slowly && !calm.matches && !draft ? 0 : letters.length;
    const draw = () => {
      shown.textContent = letters.slice(0, n).join("");
      unseen.textContent = letters.slice(n).join("");
    };
    el.replaceChildren(shown, unseen);
    draw();
    if (n === letters.length) return;
    const timer = setInterval(() => {
      n += 1;
      draw();
      if (n >= letters.length) clearInterval(timer);
    }, 26);
    el.addEventListener("click", () => { clearInterval(timer); n = letters.length; draw(); });
    tidy.push(() => clearInterval(timer));
  }

  function hearts(where) {
    if (calm.matches) return;
    for (let k = 0; k < 7; k++) {
      const el = h("span.float", null, Pixel.make("miniheart", 2));
      el.style.left = 6 + Math.random() * 80 + "%";
      el.style.animationDelay = k * 110 + "ms";
      el.addEventListener("animationend", () => el.remove());
      where.append(el);
    }
  }

  // ------------------------------------------------------------
  //  Voice messages
  // ------------------------------------------------------------
  const speaker = new Audio();
  speaker.preload = "metadata";

  // The player under an entry. Nothing plays until she presses A or the play button.
  // The bar is her HP: empty to start with, full when the message is over.
  function player(e, where) {
    const icon = h("span");
    const label = h("span.label");
    const time = h("span.time");
    const fill = h("i");
    const track = h("span.track", null, fill);
    const hp = h("div.hp", null, h("b", null, "HP"), track, time);
    const play = h("button.play", { type: "button", onclick: toggle }, icon);
    const el = h("div.box.voice", null, play, h("div", null, label, hp));
    const says = {
      idle: `Voice msg from ${me}`,
      loading: "Loading...",
      playing: "Playing...",
      paused: "Paused",
      ended: say(C.afterVoice || "{her}'s HP was restored!"),
      missing: "No voice msg yet",
    };
    let state = "";

    function set(next) {
      if (next === state) return;
      state = next;
      el.dataset.state = next;
      label.textContent = says[next];
      fits.forEach((fit) => fit()); // a longer label can take a line from the text box above
      icon.replaceChildren(Pixel.make(next === "playing" || next === "loading" ? "pause" : "cursor", 3));
      play.setAttribute("aria-label", next === "playing" ? "Pause the voice message" : "Play the voice message");
      root.classList.toggle("playing", next === "playing");
    }

    function meter() {
      const long = speaker.duration;
      const known = long > 0 && isFinite(long);
      const part = known ? Math.min(1, speaker.currentTime / long) : 0;
      fill.style.width = Math.round(part * 50) * 2 + "%";
      fill.dataset.level = part < 0.3 ? "low" : part < 0.65 ? "mid" : "full";
      time.textContent = state === "idle" || state === "ended" ? (known ? clock(long) : "") : clock(speaker.currentTime);
    }

    function toggle() {
      if (state === "missing") return;
      if (!speaker.paused) { speaker.pause(); return; }
      set("loading");
      speaker.play().catch(() => set(speaker.error ? "missing" : "idle"));
    }

    const on = (name, fn) => {
      speaker.addEventListener(name, fn);
      tidy.push(() => speaker.removeEventListener(name, fn));
    };
    on("loadedmetadata", meter);
    on("durationchange", meter);
    on("timeupdate", meter);
    on("playing", () => { set("playing"); meter(); });
    on("waiting", () => set("loading"));
    on("pause", () => { if (!speaker.ended) set("paused"); });
    on("ended", () => { set("ended"); meter(); hearts(where); });
    on("error", () => set("missing"));

    // Tap the bar to jump around in the message.
    hp.addEventListener("pointerdown", (ev) => {
      if (!(speaker.duration > 0) || !isFinite(speaker.duration)) return;
      const box = track.getBoundingClientRect();
      speaker.currentTime = Math.max(0, Math.min(0.99, (ev.clientX - box.left) / box.width)) * speaker.duration;
      meter();
    });

    set("idle");
    meter();
    speaker.src = e.audio;
    tidy.push(() => {
      speaker.pause();
      speaker.removeAttribute("src");
      speaker.load();
      root.classList.remove("playing");
    });
    if ("mediaSession" in navigator && window.MediaMetadata) {
      navigator.mediaSession.metadata = new MediaMetadata({ title: e.name, artist: me, album: title });
    }
    return { el, toggle };
  }

  // ------------------------------------------------------------
  //  The screens. Each one draws itself and says what the buttons do.
  // ------------------------------------------------------------
  const SCREENS = { boot, menu, moods, list, entry, check };

  function boot() {
    const spots = [[8, 9, 0], [83, 15, -0.7], [13, 45, -1.3], [86, 52, -0.4], [22, 76, -1], [76, 79, -1.6]];
    const view = mount("boot",
      h("div.sky", { "aria-hidden": "true" }, spots.map(([x, y, delay]) => {
        const heart = h("span", null, Pixel.make("miniheart", 2));
        heart.style.cssText = `left:${x}%;top:${y}%;animation-delay:${delay}s`;
        return heart;
      })),
      h("h1.logo" + (title.length > 9 ? ".long" : ""), null, title),
      h("p.for", null, `for ${her}`),
      stage("blob", BIG[size]),
      h("button.press", { type: "button" }, Pixel.make("cursor", 2), "Press start"),
      h("p.by", null, "made with", Pixel.make("miniheart", 2), `by ${me}`));
    view.addEventListener("click", home);
    return { a: home };
  }

  function menu() {
    const found = entries.filter((e) => seen[e.key]).length;
    const choices = [
      feelings.length && { label: "How are you feeling?", go: () => open("moods") },
      { label: "All entries", note: `${found}/${entries.length}`, go: () => open("list") },
      pinned && { label: pinned.label, heart: true, go: () => open("entry", { scope: scopeOf(pinned.type), at: 0 }) },
      { label: "Screen", look: true, go: () => press("select") },
    ].filter(Boolean);
    const rows = choices.map((c) => h("button.row", { type: "button" },
      h("span.name", null, c.label),
      c.heart && Pixel.make("miniheart", 2),
      c.note && h("span.note", null, c.note),
      c.look && h("span.note", { "data-look": "" }, look)));
    const col = chooser("menu", rows, (i) => choices[i].go());
    const words = h("p");
    mount("menu", SMALL[size] > 0 && stage("blob", SMALL[size]), scrolling(words, "div.box.say").el, h("div.box", null, col.el));
    const all = entries.length > 0 && found === entries.length;
    type(words, say((all && C.allSeen) || C.welcome), !greeted);
    greeted = true;
    col.ready();
    return col.keys;
  }

  function moods() {
    const rows = feelings.map((t) => {
      const count = chip(t);
      count.textContent = scopeOf(t).items.length;
      return h("button.row", { type: "button" }, Pixel.make(t.sprite, 2), h("span.name", null, t.name), count);
    });
    const col = chooser("moods", rows, (i) => open("entry", { scope: scopeOf(feelings[i]), at: 0 }));
    mount("moods", h("header.bar", null, h("h2", null, "How are you feeling?")), scrolling(col.el, "div.page").el);
    col.ready();
    return col.keys;
  }

  function list() {
    const found = entries.filter((e) => seen[e.key]).length;
    const rows = entries.map((e) => h("button.row", { type: "button" },
      h("span.no", null, no3(e.no)),
      Pixel.make(e.sprite, 2),
      h("span.name", null, e.name),
      e.audio && Pixel.make("note", 2),
      !seen[e.key] && h("span.tag", null, "New")));
    const col = chooser("list", rows, (i) => open("entry", { scope: everything, at: i }));
    mount("list",
      h("header.bar", null, h("h2", null, "All entries"), h("span", null, `Seen ${found}/${entries.length}`)),
      scrolling(col.el, "div.page").el);
    col.ready();
    return col.keys;
  }

  function entry({ scope, at }) {
    const e = scope.items[at];
    const count = scope.items.length;
    const fresh = !seen[e.key];
    if (fresh) {
      seen[e.key] = Date.now();
      memory.write("seen", seen);
    }
    if (scope.all) cursor.list = at; // so B lands on the entry she was reading
    const turn = (step) => show("entry", { scope, at: (at + step + count) % count });

    const where = stage(e.sprite, BIG[size]);
    const voice = e.audio ? player(e, where) : null;
    const words = h("p");
    const text = scrolling(words, "div.box.say");
    const name = h("h2.name", null, e.name);
    mount("entry",
      h("header.bar", null,
        h("span.no", null, "No." + no3(e.no)),
        count > 1 && h("span.pager", null,
          h("button", { type: "button", "aria-label": "Previous entry", onclick: () => turn(-1) }, Pixel.make("back", 2)),
          h("span", null, `${at + 1}/${count}`),
          h("button", { type: "button", "aria-label": "Next entry", onclick: () => turn(1) }, Pixel.make("cursor", 2)))),
      name,
      h("div.card", null,
        h("div.box", null, where, fresh && h("span.tag", null, "New!")),
        h("dl.facts", null,
          h("dt", null, "Type"),
          h("dd", null, e.types.length ? e.types.map(chip) : h("span.chip", null, "Reason")),
          h("dt", null, "Found"),
          h("dd", null, when(seen[e.key])))),
      text.el,
      voice && voice.el);
    name.classList.toggle("long", name.scrollHeight > 40); // more than two lines: smaller letters
    type(words, e.text, fresh);
    return {
      left: count > 1 && (() => turn(-1)),
      right: count > 1 && (() => turn(1)),
      up: () => text.by(-1),
      down: () => text.by(1),
      a: voice && voice.toggle,
    };
  }

  // ------------------------------------------------------------
  //  index.html?check  ·  for whoever is filling in content.js
  // ------------------------------------------------------------
  function typos() {
    const notes = [];
    const names = new Set();
    C.entries.forEach((e, i) => {
      const who = e.name ? `"${e.name}"` : `Entry ${i + 1}`;
      if (!e.name) notes.push(`${who} has no name.`);
      if (!e.text) notes.push(`${who} has no text.`);
      if (/TODO/.test(`${e.name} ${e.text}`)) notes.push(`${who} still says TODO.`);
      if (e.sprite && !Pixel.SPRITES[e.sprite]) notes.push(`${who}: there is no drawing called "${e.sprite}".`);
      (e.types || []).forEach((t) => {
        if (!typeNamed(t)) notes.push(`${who}: there is no mood called "${t}".`);
      });
      if (e.name && names.has(e.name)) notes.push(`Two entries are called ${who}. Give them different names.`);
      names.add(e.name);
    });
    (C.types || []).forEach((t) => {
      if (!Pixel.SPRITES[t.sprite]) notes.push(`Mood "${t.name}": there is no drawing called "${t.sprite}".`);
    });
    types.filter((t) => !feelings.includes(t)).forEach((t) => {
      notes.push(`The mood "${t.name}" has no entries, so it is hidden.`);
    });
    if (C.pinned && !pinned) notes.push(`The menu shortcut points at "${C.pinned.type}", which isn't a mood with entries.`);
    if (C.theme && !LOOKS.includes(C.theme)) notes.push(`theme: "${C.theme}" should be one of ${LOOKS.join(", ")}.`);
    return notes;
  }

  // Is the file there? Loads just enough of it to know how long it is.
  function listenFor(src, done) {
    const a = new Audio();
    const end = (found) => {
      clearTimeout(wait);
      a.onloadedmetadata = a.onerror = null;
      done(found, a.duration);
    };
    const wait = setTimeout(() => end(null), 8000);
    a.preload = "metadata";
    a.onloadedmetadata = () => end(true);
    a.onerror = () => end(false);
    a.src = src;
  }

  function check() {
    const notes = typos();
    const art = Pixel.check(); // a drawing with a short row, or a letter that isn't in the paint box
    const voices = entries.filter((e) => e.audio);
    const fix = (list) => h("ul", null, list.map((note) => h("li", null, h("b", null, "Fix"), note)));
    const page = h("div.report", null,
      h("h3", null, "content.js"),
      notes.length ? fix(notes) : h("p", null, "No typos found."),
      art.length > 0 && [h("h3", null, "sprites.js"), fix(art)],
      h("h3", null, "Voice messages"),
      voices.length
        ? h("ul", null, voices.map((e) => {
          const mark = h("b", null, "...");
          listenFor(e.audio, (found, secs) => {
            mark.textContent = found ? "OK" : found === false ? "Missing" : "?";
            if (found && isFinite(secs)) mark.after(clock(secs) + "  ");
          });
          return h("li", null, mark, `${e.audio}  (${e.name})`);
        }))
        : h("p", null, "No entry has an audio: line yet."),
      h("p.tip", null, "Take ?check off the address to see what she sees."));
    const text = scrolling(page, "div.page");
    mount("check", h("header.bar", null, h("h2", null, "Check-up")), text.el);
    return { up: () => text.by(-1), down: () => text.by(1), a: home, b: home };
  }

  // ------------------------------------------------------------
  //  Buttons, keys and swipes
  // ------------------------------------------------------------
  function press(key) {
    if (key === "select") {
      wear(LOOKS[(LOOKS.indexOf(look) + 1) % LOOKS.length], true);
    } else if (key === "start") {
      home();
    } else if (buttons[key]) {
      buttons[key]();
    } else if (key === "b") {
      back();
    }
  }

  const dpad = $("#dpad");
  let repeat = 0;
  const letGo = () => {
    clearTimeout(repeat);
    delete dpad.dataset.press;
  };

  $$("[data-key]").forEach((btn) => {
    const key = btn.dataset.key;
    if (!dpad.contains(btn)) {
      btn.addEventListener("click", () => press(key));
      return;
    }
    // The d-pad answers the moment it's touched, and repeats while it's held.
    let lifted = 0;
    btn.addEventListener("pointerdown", (ev) => {
      if (ev.button > 0) return;
      dpad.dataset.press = key;
      press(key);
      clearTimeout(repeat);
      repeat = setTimeout(function again() {
        press(key);
        repeat = setTimeout(again, 120);
      }, 400);
    });
    btn.addEventListener("pointerup", () => { lifted = performance.now(); letGo(); });
    btn.addEventListener("pointercancel", letGo);
    btn.addEventListener("pointerleave", letGo);
    // A click with no touch before it comes from a keyboard or a screen reader.
    btn.addEventListener("click", () => { if (performance.now() - lifted > 400) press(key); });
  });
  $(".controls").addEventListener("mousedown", (ev) => ev.preventDefault()); // keep keyboard focus on the screen
  $(".controls").addEventListener("contextmenu", (ev) => ev.preventDefault());

  // On a computer: arrows, Enter or Z for A, Esc or X for B.
  const KEYS = {
    ArrowUp: "up", ArrowDown: "down", ArrowLeft: "left", ArrowRight: "right",
    Enter: "a", " ": "a", z: "a", Escape: "b", Backspace: "b", x: "b",
  };
  document.addEventListener("keydown", (ev) => {
    const key = KEYS[ev.key.length === 1 ? ev.key.toLowerCase() : ev.key];
    if (!key || ev.metaKey || ev.ctrlKey || ev.altKey) return;
    if ((ev.key === "Enter" || ev.key === " ") && ev.target.closest("button")) return; // that button handles it itself
    ev.preventDefault();
    press(key);
  });

  // Swiping the screen sideways turns the page, like left and right.
  let swipe = null;
  lcd.addEventListener("pointerdown", (ev) => {
    swipe = ev.isPrimary && ev.pointerType !== "mouse" ? [ev.clientX, ev.clientY] : null;
  });
  lcd.addEventListener("pointerup", (ev) => {
    if (!swipe) return;
    const dx = ev.clientX - swipe[0];
    const dy = ev.clientY - swipe[1];
    swipe = null;
    if (Math.abs(dx) > 48 && Math.abs(dx) > 2 * Math.abs(dy)) press(dx < 0 ? "right" : "left");
  });
  lcd.addEventListener("pointercancel", () => { swipe = null; });

  document.addEventListener("touchstart", () => {}, { passive: true }); // lets buttons show as pressed on iPhones

  // A turned phone or a resized window: draw the screen again if the drawings should change size.
  let resized = 0;
  window.addEventListener("resize", () => {
    clearTimeout(resized);
    resized = setTimeout(() => {
      if (sizeUp() !== size && speaker.paused) show(here.name, here.arg);
      else fits.forEach((fit) => fit());
    }, 200);
  });

  // Where it starts: the start screen, the check-up, or whatever a preview is there to show.
  const at = draft && draft.screen === "entry" ? Number(draft.at) : -1;
  if (query.has("check")) {
    show("check");
  } else if (entries[at]) {
    trail.push({ name: "menu", arg: null }, { name: "list", arg: null });
    show("entry", { scope: everything, at });
  } else if (draft && ["menu", "moods", "list"].includes(draft.screen)) {
    if (draft.screen !== "menu") trail.push({ name: "menu", arg: null });
    show(draft.screen);
  } else {
    show("boot");
  }
})();
