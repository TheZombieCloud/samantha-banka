// ============================================================
//  LOVE-DEX ADMIN  ·  the page
//
//  Opens content.js through one of the two doors in store.js, shows it as
//  forms, and writes it back when Publish or Save is pressed. Until then
//  nothing leaves this page.
// ============================================================

(function () {
  "use strict";

  // This page holds a key to the site, so it never runs inside somebody else's page.
  if (window.top !== window.self) return;

  const app = document.getElementById("app");
  if (!window.Pixel || !window.ContentFile || !window.Store) {
    app.textContent = "Part of this page didn't load. The admin folder has to sit inside the site's folder, next to sprites.js.";
    return;
  }

  const root = document.documentElement;
  const hosted = /^https?:$/.test(location.protocol);
  const DRAWINGS = Object.keys(Pixel.SPRITES);
  const LOOKS = ["rose", "mint", "night"];
  const KNOWN = ["title", "herName", "myName", "theme", "welcome", "allSeen", "afterVoice", "pinned", "types", "entries"];

  const state = {
    door: null,        // how we got in: { kind: "github" | "folder", name, store }
    model: null,       // the words being edited
    saved: "",         // content.js as it stood when it was last opened or saved
    files: new Map(),  // recordings in the audio folder: path -> size in bytes
    fresh: new Map(),  // recordings made here and not saved yet: path -> Blob
    sounds: new Map(), // recordings this page has in hand, to play: path -> Blob
    owned: new Set(),  // the recordings the entries pointed at when last opened or saved
    domain: "",        // the site's own address, if the repository names one (GitHub only)
    tab: "entries",
    open: null,        // the id of the entry or mood being edited; null for the list
    blank: null,       // the id of one just made with "+ New", in case it is left empty
    peek: "boot",      // what the preview shows on the Words tab: boot, new or seen
    note: "",          // the last thing that happened, for the bar at the bottom
  };

  // ------------------------------------------------------------
  //  Small tools
  // ------------------------------------------------------------

  // Lists of things to show may have gaps in them: `ready && h("p", null, "Ready")`.
  const real = (kids) => kids.flat(Infinity).filter((kid) => kid != null && kid !== false && kid !== "");

  // h("button.plain", { onclick: fn }, "text", element, [more, elements])
  function h(spec, attrs, ...kids) {
    const [tag, ...classes] = spec.split(".");
    const el = document.createElement(tag);
    if (classes.length) el.className = classes.join(" ");
    el.append(...real(kids));
    Object.entries(attrs || {}).forEach(([key, value]) => {
      if (value == null || value === false) return;
      if (key.startsWith("on")) el.addEventListener(key.slice(2), value);
      else if (key === "value") el.value = value; // after the kids, so a <select> already has its choices
      else el.setAttribute(key, value === true ? "" : value);
    });
    return el;
  }
  // The same for something that's already on the page: out with the old, in with these.
  const fill = (el, ...kids) => el.replaceChildren(...real(kids));

  const no3 = (n) => String(n).padStart(3, "0");
  const clock = (secs) => `${Math.floor(secs / 60)}:${String(Math.floor(secs % 60)).padStart(2, "0")}`;
  const mb = (bytes) => (bytes < 1e5 ? Math.max(1, Math.round(bytes / 1e3)) + " KB" : (bytes / 1e6).toFixed(1) + " MB");
  const plural = (n, one, many) => `${n} ${n === 1 ? one : many || one + "s"}`;

  // What this browser keeps for next time. A private window may refuse; then it just forgets.
  const shelf = (box) => ({
    get(key) { try { return window[box].getItem("lovedex-admin:" + key); } catch (e) { return null; } },
    set(key, value) { try { window[box].setItem("lovedex-admin:" + key, value); } catch (e) { /* it forgets */ } },
    drop(key) { try { window[box].removeItem("lovedex-admin:" + key); } catch (e) { /* nothing was there */ } },
  });
  const forNow = shelf("sessionStorage"); // until this tab is closed
  const forGood = shelf("localStorage");

  // What store.js and file.js throw, in words.
  const SAYS = {
    token: "GitHub didn't accept that token. It may have a typo in it, or it has expired. Make a new one and paste it in.",
    rights: "That token isn't allowed to change this repository. Make one with this repository selected and Contents set to Read and write.",
    repo: "GitHub can't find that repository with this token. Check the spelling, and that the token was given this repository.",
    empty: "That repository has nothing in it yet. Put the site's files in it first, then come back.",
    missing: "There is no content.js there. It belongs at the top, next to index.html.",
    limit: "GitHub wants a short break. Wait a few minutes and try again.",
    offline: "GitHub couldn't be reached. Check the connection and try again.",
    busy: "Something else changed the repository at the same moment. Try again.",
    locked: "The browser wasn't allowed to change that folder. Open the folder again and allow it.",
    gone: "A file that should be there is gone. Open the folder again.",
    disk: "A file couldn't be read or written.",
  };
  function explain(err) {
    if (err && err.code === "slip") return `content.js has a slip on line ${err.line}: ${err.message}. Fix that line by hand, then come back.`;
    if (err && err.code === "github") return `GitHub said no (${err.status}${err.said ? ": " + err.said : ""}).`;
    if (err && SAYS[err.code]) return SAYS[err.code] + (err.code === "disk" && err.said ? " " + err.said : "");
    return "Something went wrong: " + (err && err.message ? err.message : err);
  }

  // ------------------------------------------------------------
  //  The look: the rose colours from admin.css, the pictures from sprites.js
  // ------------------------------------------------------------
  (function dress() {
    const css = getComputedStyle(root);
    const v = (prop) => css.getPropertyValue(prop).trim();
    const tones = [v("--t0"), v("--t1"), v("--t2"), v("--t3")];
    Pixel.setTheme({
      mono: false,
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
    // The page may not carry styles of its own, so the pictures are handed to admin.css like this.
    root.style.setProperty("--frame", `url(${Pixel.url("fBox", 2)})`);
    root.style.setProperty("--frame-cut", String(4 * 2 * Pixel.dpr));
    root.style.setProperty("--tile", `url(${Pixel.url("tile", 4)})`);
  })();

  // Chips get dark or white lettering, whichever reads better on their colour.
  const dropper = document.createElement("canvas").getContext("2d");
  function hex(color) {
    dropper.fillStyle = "#000";
    dropper.fillStyle = color; // any CSS colour comes back as #rrggbb
    return /^#[0-9a-f]{6}$/.test(dropper.fillStyle) ? dropper.fillStyle : "#000000";
  }
  function inkOn(color) {
    const [r, g, b] = [1, 3, 5].map((i) => {
      const c = parseInt(hex(color).slice(i, i + 2), 16) / 255;
      return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.21 ? "#2b1d2a" : "#ffffff";
  }

  // ------------------------------------------------------------
  //  The words, as this page holds them
  //
  //  content.js ties an entry to its moods by name. Here every mood and entry gets an
  //  id, so renaming a mood doesn't cut its entries loose. Anything in the file this
  //  page doesn't know about rides along in `extra` and is written back untouched.
  // ------------------------------------------------------------
  let made = 0;
  const newId = () => "id" + (made += 1);
  const str = (value) => (value == null ? "" : String(value));
  const alike = (a, b) => str(a).trim().toLowerCase() === str(b).trim().toLowerCase();
  const isThing = (value) => !!value && typeof value === "object" && !Array.isArray(value);
  const listOf = (value) => (Array.isArray(value) ? value : []);
  const rest = (thing, known) => Object.fromEntries(Object.entries(thing).filter(([key]) => !known.includes(key)));

  function toModel(content) {
    const moods = listOf(content.types).filter(isThing).map((mood) => ({
      id: newId(),
      name: str(mood.name),
      sprite: str(mood.sprite),
      color: str(mood.color),
      extra: rest(mood, ["name", "sprite", "color"]),
    }));
    const called = (name) => moods.find((mood) => alike(mood.name, name)); // the way the device matches them
    const entries = listOf(content.entries).filter(isThing).map((entry) => {
      const mine = [];
      const strays = []; // moods it names that don't exist
      listOf(entry.types).forEach((name) => {
        const mood = called(name);
        if (!mood) strays.push(str(name));
        else if (!mine.includes(mood.id)) mine.push(mood.id);
      });
      return {
        id: newId(),
        name: str(entry.name),
        sprite: str(entry.sprite),
        moods: mine,
        strays,
        audio: str(entry.audio),
        text: str(entry.text),
        extra: rest(entry, ["name", "sprite", "types", "audio", "text"]),
      };
    });
    const pin = isThing(content.pinned) ? content.pinned : null;
    const pinMood = pin && called(pin.type);
    return {
      title: str(content.title),
      herName: str(content.herName),
      myName: str(content.myName),
      theme: str(content.theme),
      welcome: str(content.welcome),
      allSeen: str(content.allSeen),
      afterVoice: str(content.afterVoice),
      pinned: {
        on: !!pin,
        label: pin ? str(pin.label) : "",
        mood: pinMood ? pinMood.id : null,
        stray: pin && !pinMood ? str(pin.type) : "",
        extra: pin ? rest(pin, ["label", "type"]) : {},
      },
      moods,
      entries,
      extra: rest(content, KNOWN),
    };
  }

  function toContent(model) {
    const nameOf = (id) => (model.moods.find((mood) => mood.id === id) || { name: "" }).name;
    const pin = model.pinned;
    const pinType = pin.mood ? nameOf(pin.mood) : pin.stray;
    return {
      title: model.title,
      herName: model.herName,
      myName: model.myName,
      theme: model.theme,
      welcome: model.welcome,
      allSeen: model.allSeen,
      afterVoice: model.afterVoice,
      pinned: pin.on && pinType ? { label: pin.label, type: pinType, ...pin.extra } : null,
      ...model.extra,
      types: model.moods.map((mood) => ({ name: mood.name, sprite: mood.sprite, color: mood.color, ...mood.extra })),
      entries: model.entries.map((entry) => ({
        name: entry.name,
        sprite: entry.sprite,
        types: [...entry.moods.map(nameOf), ...entry.strays],
        audio: entry.audio,
        ...entry.extra,
        text: entry.text,
      })),
    };
  }

  const render = () => ContentFile.write(toContent(state.model), DRAWINGS); // content.js as it would be saved now
  const dirty = () => render() !== state.saved;
  const git = () => state.door.kind === "github";
  const verb = () => (git() ? "publish" : "save");
  const moodOf = (id) => state.model.moods.find((mood) => mood.id === id);
  const usesOf = (mood) => state.model.entries.filter((entry) => entry.moods.includes(mood.id));
  const used = () => new Set(state.model.entries.map((entry) => entry.audio).filter(Boolean));
  const managed = (path) => /^audio\/[^/]+$/.test(path); // a file this page looks after
  const has = (path) => state.files.has(path) || state.fresh.has(path);
  const waiting = (entry) => managed(entry.audio) && !has(entry.audio);

  // The drawing an entry ends up with, worked out the way the device does it.
  function spriteOf(entry) {
    if (Pixel.SPRITES[entry.sprite]) return entry.sprite;
    const first = moodOf(entry.moods[0]);
    return first && Pixel.SPRITES[first.sprite] ? first.sprite : "heart";
  }

  // Things worth a look before she sees it. Each says where to go to fix it.
  function checkUp() {
    const { model } = state;
    const notes = [];
    const note = (say, tab, open) => notes.push({ say, tab, open: open || null });
    const names = new Set();
    model.entries.forEach((entry, i) => {
      const who = entry.name ? `"${entry.name}"` : `Entry ${i + 1}`;
      if (!entry.name) note(`${who} has no name.`, "entries", entry.id);
      if (!entry.text) note(`${who} has no text.`, "entries", entry.id);
      if (/TODO/.test(`${entry.name} ${entry.text}`)) note(`${who} still says TODO.`, "entries", entry.id);
      if (entry.name && names.has(entry.name)) note(`Two entries are called ${who}. Her phone tells them apart by name.`, "entries", entry.id);
      names.add(entry.name);
      if (entry.strays.length) note(`${who} names a mood that doesn't exist: ${entry.strays.join(", ")}.`, "entries", entry.id);
      if (waiting(entry)) note(`${who} is waiting for its voice message.`, "entries", entry.id);
    });
    const moods = new Set();
    model.moods.forEach((mood) => {
      const who = mood.name ? `"${mood.name}"` : "A mood";
      const key = mood.name.trim().toLowerCase();
      if (!mood.name) note("A mood has no name.", "moods", mood.id);
      else if (moods.has(key)) note(`Two moods are called ${who}.`, "moods", mood.id);
      moods.add(key);
      if (!usesOf(mood).length) note(`The mood ${who} has no entries, so she won't see it.`, "moods", mood.id);
    });
    const pin = model.pinned;
    if (pin.on && !pin.mood) note("The menu shortcut points at a mood that doesn't exist, so it stays hidden.", "words");
    else if (pin.on && !usesOf(moodOf(pin.mood)).length) note("The menu shortcut points at a mood with no entries, so it stays hidden.", "words");
    if (alike(model.myName, "me") || !model.myName.trim()) note(`Your name ${model.myName.trim() ? "still says " + model.myName.trim() : "is empty"}.`, "words");
    if (!model.herName.trim()) note("Her name is empty.", "words");
    return notes;
  }

  // ------------------------------------------------------------
  //  Voice messages
  //
  //  Whatever the microphone gives is turned into a plain .wav file, because every
  //  phone plays those. (Chrome records in a format that iPhones can't read.)
  // ------------------------------------------------------------
  const RATE = 22050;                // plenty for a voice, and a quarter the size of CD sound
  const LONGEST = 5 * 60;            // seconds; a recording stops itself here
  const TOO_BIG = 25 * 1024 * 1024;  // bytes; no file bigger than this is taken
  const HEAVY = 8 * 1024 * 1024;     // bytes; above this, say that it's a lot for a phone
  const Offline = window.OfflineAudioContext || window.webkitOfflineAudioContext;
  const canRecord = !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia && window.MediaRecorder && Offline);

  // The bytes of a sound file -> the sound itself, already at the rate we want.
  function decode(bytes) {
    let ctx;
    try {
      ctx = new Offline(1, 1, RATE);
    } catch (e) {
      ctx = new Offline(1, 1, 44100); // an older browser; toWav thins it out
    }
    return new Promise((resolve, reject) => {
      const done = ctx.decodeAudioData(bytes, resolve, reject); // older Safari only knows the callbacks
      if (done && done.catch) done.catch(reject);
    });
  }

  // A sound -> a small .wav: one channel, 16 bits.
  function toWav(sound) {
    let mix = new Float32Array(sound.length);
    for (let c = 0; c < sound.numberOfChannels; c++) {
      const data = sound.getChannelData(c);
      for (let n = 0; n < mix.length; n++) mix[n] += data[n] / sound.numberOfChannels;
    }
    let rate = sound.sampleRate;
    while (rate >= RATE * 2) {
      const half = new Float32Array(mix.length >> 1);
      for (let n = 0; n < half.length; n++) half[n] = (mix[2 * n] + mix[2 * n + 1]) / 2;
      mix = half;
      rate /= 2;
    }
    rate = Math.round(rate);
    const out = new DataView(new ArrayBuffer(44 + mix.length * 2));
    const word = (at, letters) => [...letters].forEach((ch, k) => out.setUint8(at + k, ch.charCodeAt(0)));
    word(0, "RIFF");
    out.setUint32(4, 36 + mix.length * 2, true);
    word(8, "WAVE");
    word(12, "fmt ");
    out.setUint32(16, 16, true);
    out.setUint16(20, 1, true);        // plain samples, not compressed
    out.setUint16(22, 1, true);        // one channel
    out.setUint32(24, rate, true);
    out.setUint32(28, rate * 2, true); // bytes a second
    out.setUint16(32, 2, true);        // bytes a sample
    out.setUint16(34, 16, true);       // bits a sample
    word(36, "data");
    out.setUint32(40, mix.length * 2, true);
    let peak = 0;
    for (let n = 0; n < mix.length; n++) {
      const s = Math.max(-1, Math.min(1, mix[n]));
      if (Math.abs(s) > peak) peak = Math.abs(s);
      out.setInt16(44 + n * 2, Math.round(s * 32767), true);
    }
    return { blob: new Blob([out], { type: "audio/wav" }), secs: mix.length / rate, peak };
  }

  // Which kind of sound is inside an .m4a or .mp4 file? "mp4a" is the kind every phone plays.
  function mp4Kind(bytes) {
    const view = new DataView(bytes);
    const four = (at) => String.fromCharCode(view.getUint8(at), view.getUint8(at + 1), view.getUint8(at + 2), view.getUint8(at + 3));
    const NESTS = ["moov", "trak", "mdia", "minf", "stbl"]; // the boxes on the way down to the answer
    function walk(from, to) {
      let at = from;
      while (at + 8 <= to) {
        let long = view.getUint32(at);
        let head = 8;
        if (long === 1 && at + 16 <= to) {
          long = view.getUint32(at + 8) * 2 ** 32 + view.getUint32(at + 12);
          head = 16;
        } else if (long === 0) {
          long = to - at;
        }
        if (long < head) return "";
        const end = Math.min(to, at + long);
        const name = four(at + 4);
        if (name === "stsd") return at + head + 16 <= end ? four(at + head + 12) : "";
        if (NESTS.includes(name)) {
          const found = walk(at + head, end);
          if (found) return found;
        }
        at += long;
      }
      return "";
    }
    return walk(0, view.byteLength);
  }

  // Does this browser play it? Gives back how many seconds long it is, or null.
  function plays(blob) {
    return new Promise((resolve) => {
      const url = URL.createObjectURL(blob);
      const a = new Audio();
      const end = (secs) => {
        clearTimeout(wait);
        a.onloadedmetadata = a.onerror = null;
        a.removeAttribute("src");
        a.load();
        URL.revokeObjectURL(url);
        resolve(secs);
      };
      const wait = setTimeout(() => end(null), 8000);
      a.preload = "metadata";
      a.onloadedmetadata = () => end(isFinite(a.duration) ? a.duration : 0);
      a.onerror = () => end(null);
      a.src = url;
    });
  }

  // A file picked from the computer or the phone, made ready for hers: { blob, ext }.
  // An .mp3, and an .m4a of the usual kind, go as they are. Anything else becomes a .wav.
  async function ready(file) {
    if (file.size > TOO_BIG) throw new Error(`That file is ${mb(file.size)}, and the most this page takes is 25 MB. A voice memo of a minute is about half a megabyte.`);
    const bytes = await file.arrayBuffer();
    const start = new Uint8Array(bytes.slice(0, 12));
    const isMp4 = String.fromCharCode(...start.slice(4, 8)) === "ftyp";
    const as = isMp4 && mp4Kind(bytes) === "mp4a" ? { ext: "m4a", type: "audio/mp4" }
      : /\.mp3$/i.test(file.name) || file.type === "audio/mpeg" ? { ext: "mp3", type: "audio/mpeg" }
        : null;
    if (as) {
      const blob = new Blob([bytes], { type: as.type });
      if ((await plays(blob)) !== null) return { blob, ext: as.ext };
    }
    let sound;
    try {
      sound = await decode(bytes);
    } catch (e) {
      throw new Error("This browser can't read that file as sound. An .m4a from Voice Memos, an .mp3 or a .wav works.");
    }
    const take = toWav(sound);
    if (take.blob.size > TOO_BIG) throw new Error(`That is ${clock(take.secs)} long, which is too much for one voice message. Keep it under about nine minutes.`);
    return { blob: take.blob, ext: "wav" };
  }

  const micTrouble = (e) => (e && (e.name === "NotAllowedError" || e.name === "SecurityError")
    ? "The browser didn't let this page use the microphone. Allow it (look for a microphone in the address bar, or in the browser's settings) and try again."
    : e && (e.name === "NotFoundError" || e.name === "OverconstrainedError") ? "No microphone was found."
      : "The microphone couldn't be started." + (e && e.message ? " " + e.message : ""));

  // Records with the microphone, in a box over the page: record, stop, listen, keep.
  // Gives back the recording as a .wav, or null if it was called off.
  function record() {
    return new Promise((resolve) => {
      const face = h("div.said");
      const box = h("dialog.box.ask", null, h("h2", null, "Record a voice message"), face);
      let live = null;    // the microphone, while it's on
      let ticking = 0;
      let listening = ""; // the address of the take being played back
      let over = false;

      const hangUp = () => {
        clearInterval(ticking);
        if (live) live.getTracks().forEach((track) => track.stop());
        live = null;
      };
      const finish = (take) => {
        if (over) return;
        over = true;
        hangUp();
        if (listening) URL.revokeObjectURL(listening);
        if (box.open) box.close();
        box.remove();
        resolve(take);
      };
      const cancel = () => h("button.plain", { type: "button", onclick: () => finish(null) }, "Cancel");
      const sorry = (words) => fill(face, h("p.warn", null, words),
        h("div.buttons", null, h("button.main", { type: "button", onclick: start }, "Try again"), cancel()));

      async function start() {
        if (listening) URL.revokeObjectURL(listening);
        listening = "";
        fill(face, h("p", null, "Waiting for the microphone. The browser may ask whether this page can use it."),
          h("div.buttons", null, cancel()));
        let stream;
        let recorder;
        try {
          stream = await navigator.mediaDevices.getUserMedia({ audio: true });
          if (over) throw new Error("called off");
          recorder = new MediaRecorder(stream);
        } catch (e) {
          if (stream) stream.getTracks().forEach((track) => track.stop());
          if (!over) sorry(micTrouble(e));
          return;
        }
        const parts = [];
        const since = performance.now();
        const time = h("b", null, "0:00");
        const stop = h("button.main", { type: "button", onclick: () => { if (recorder.state === "recording") recorder.stop(); } }, "Stop");
        live = stream;
        recorder.addEventListener("dataavailable", (ev) => { if (ev.data && ev.data.size) parts.push(ev.data); });
        recorder.addEventListener("stop", () => { if (live === stream) wrap(new Blob(parts, { type: recorder.mimeType })); });
        recorder.start();
        ticking = setInterval(() => {
          const secs = (performance.now() - since) / 1000;
          time.textContent = clock(secs);
          if (secs >= LONGEST && recorder.state === "recording") recorder.stop();
        }, 200);
        fill(face, 
          h("p.live", null, h("i"), "Recording ", time),
          h("p.hint", null, "Take your time. It stops by itself after 5 minutes."),
          h("div.buttons", null, stop, cancel()));
        stop.focus();
      }

      async function wrap(raw) {
        hangUp();
        fill(face, h("p", null, "Wrapping it up..."));
        let take;
        try {
          take = toWav(await decode(await raw.arrayBuffer()));
        } catch (e) {
          if (!over) sorry("The recording couldn't be read back. Try again.");
          return;
        }
        if (over) return;
        if (take.secs < 0.3) {
          sorry("That was too short to hear. Try again.");
          return;
        }
        listening = URL.createObjectURL(take.blob);
        const use = h("button.main", { type: "button", onclick: () => finish(take.blob) }, "Use it");
        fill(face, 
          h("audio", { controls: true, src: listening }),
          h("p.hint", null, `${clock(take.secs)} long, ${mb(take.blob.size)}.`),
          take.peak < 0.01 && h("p.warn", null, "It sounds silent. Check which microphone the browser is using."),
          h("div.buttons", null, use, h("button.plain", { type: "button", onclick: start }, "Record again"), cancel()));
        use.focus();
      }

      box.addEventListener("close", () => finish(null));
      document.body.append(box);
      box.showModal();
      start();
    });
  }

  const slug = (words) => words.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
    .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40);

  // A file name for an entry's new recording that nothing else is using.
  function pathFor(entry, ext) {
    const old = /^audio\/([^/]+?)(?:-\d+)?\.[a-z0-9]+$/i.exec(entry.audio);
    const stem = (old && old[1]) || slug(entry.name) || "voice";
    const taken = new Set([...state.files.keys(), ...state.fresh.keys(),
      ...state.model.entries.filter((other) => other !== entry).map((other) => other.audio)].map((path) => path.toLowerCase()));
    for (let n = 1; ; n++) {
      const path = `audio/${stem}${n > 1 ? "-" + n : ""}.${ext}`;
      if (!taken.has(path.toLowerCase())) return path;
    }
  }

  // Forgets an entry's recording, if it was never saved and no other entry plays it.
  function drop(entry) {
    const path = entry.audio;
    if (!state.fresh.has(path) || state.model.entries.some((other) => other !== entry && other.audio === path)) return;
    state.fresh.delete(path);
    state.sounds.delete(path);
  }

  // Gives an entry a new recording. It stays on this page until Publish or Save.
  function give(entry, blob, ext) {
    drop(entry);
    const path = pathFor(entry, ext);
    state.fresh.set(path, blob);
    state.sounds.set(path, blob);
    entry.audio = path;
    changed();
    draw();
  }

  // Recordings that are in the audio folder get fetched the first time they're wanted.
  const fetching = new Map(); // path -> Promise, while one is on its way
  const failed = new Set();
  function fetchSound(path) {
    if (!fetching.has(path)) {
      const { door } = state;
      fetching.set(path, door.store.sound(path)
        .then((blob) => { if (state.door === door && state.files.has(path) && !state.sounds.has(path)) state.sounds.set(path, blob); },
          () => { failed.add(path); })
        .then(() => { fetching.delete(path); }));
    }
    return fetching.get(path);
  }

  // An address this page's own player can use for a recording it has in hand.
  const urls = new Map(); // path -> { blob, url }
  function urlOf(path) {
    const blob = state.sounds.get(path);
    const had = urls.get(path);
    if (had && had.blob === blob) return had.url;
    if (had) URL.revokeObjectURL(had.url);
    const now = { blob, url: URL.createObjectURL(blob) };
    urls.set(path, now);
    return now.url;
  }

  // ------------------------------------------------------------
  //  The preview: the real site in a frame, showing what isn't saved yet
  //
  //  app.js looks for a draft in the frame's name (see the top of app.js).
  // ------------------------------------------------------------
  const stage = h("div.stage");
  let shown = "";  // the draft the frame is showing
  let framing = 0;

  // What the preview should play for a path: the recording in hand, if there is one.
  // A page opened straight from a folder can't pass a blob: address into the frame,
  // so there the whole recording travels inside the draft. That takes a moment to
  // make ready, and until then this gives back "".
  const carried = new Map(); // path -> { blob, data }
  function playable(path) {
    const blob = state.sounds.get(path);
    if (!blob) return path;
    if (hosted) return urlOf(path);
    if (blob.size > 12e6) return path;
    const had = carried.get(path);
    if (had && had.blob === blob) return had.data;
    carried.forEach((old, key) => { if (state.sounds.get(key) !== old.blob) carried.delete(key); }); // takes since replaced
    const mine = { blob, data: "" };
    carried.set(path, mine);
    const reader = new FileReader();
    const ready = (data) => {
      mine.data = data;
      peek(true);
    };
    reader.onload = () => ready(String(reader.result));
    reader.onerror = () => ready(path);
    reader.readAsDataURL(blob);
    return "";
  }

  // What the frame should show. Null while a recording is still being made ready for it.
  function draftNow() {
    const { model } = state;
    const content = toContent(model);
    if (state.tab === "entries") {
      const at = model.entries.findIndex((entry) => entry.id === state.open);
      if (at < 0) return { content, screen: "list", seen: "all" };
      if (content.entries[at].audio) {
        content.entries[at].audio = playable(content.entries[at].audio);
        if (!content.entries[at].audio) return null;
      }
      return { content, screen: "entry", at, seen: "all" };
    }
    if (state.tab === "moods") return { content, screen: "moods", seen: "all" };
    if (state.peek === "boot") return { content, screen: "boot", seen: "all" };
    return { content, screen: "menu", seen: state.peek === "seen" ? "all" : "none" };
  }

  function reframe() {
    if (!state.model || !stage.offsetWidth) return; // tucked away on a small screen: nothing to draw on
    const look = LOOKS.includes(state.model.theme) ? state.model.theme : "rose";
    const draft = draftNow();
    if (!draft) return; // playable() calls for another go when it's ready
    const name = "lovedex-draft:" + JSON.stringify(draft);
    if (look + name === shown) return;
    shown = look + name;
    const next = h("iframe", { title: "What she will see", name, src: "../index.html?theme=" + look });
    next.addEventListener("load", () => {
      while (next.previousSibling) next.previousSibling.remove(); // the ones it replaces
      next.classList.add("in");
    }, { once: true });
    stage.append(next);
  }

  function peek(now) {
    clearTimeout(framing);
    framing = setTimeout(reframe, now ? 0 : 350);
  }

  // On a small screen the preview covers the page while it's open.
  function peeking(on) {
    root.classList.toggle("peeking", on);
    if (on) reframe();
  }
  window.addEventListener("resize", () => peek());

  // ------------------------------------------------------------
  //  Questions and waits
  // ------------------------------------------------------------

  // A question in a box over the page. `buttons` are { label, value, kind, first }.
  // Gives back the value of the one that was pressed, or null if the box was closed.
  // The button marked `first` is the one Enter presses.
  function ask({ title, body, buttons }) {
    return new Promise((resolve) => {
      const said = h("div.said", null, body);
      const typing = said.querySelector("input");
      const first = buttons.find((button) => button.first);
      const form = h("form", {
        onsubmit: (ev) => {
          ev.preventDefault();
          if (first) pick(first.value);
        },
      }, h("h2", null, title), said, h("div.buttons", null, buttons.map((button) => h("button." + (button.kind || "plain"), {
        type: button === first ? "submit" : "button",
        autofocus: button === first && !typing,
        onclick: button === first ? null : () => pick(button.value),
      }, button.label))));
      const box = h("dialog.box.ask", null, form);
      function pick(value) {
        resolve(value);
        box.close();
      }
      box.addEventListener("close", () => {
        resolve(null); // only counts if no button got there first
        box.remove();
      });
      document.body.append(box);
      box.showModal();
      if (typing) typing.focus();
    });
  }
  const sorry = (title, words) => ask({ title, body: h("p", null, words), buttons: [{ label: "OK", value: true, kind: "main", first: true }] });

  // A box that stays up while something is on its way.
  function working(words) {
    const line = h("p", { role: "status" }, words);
    const box = h("dialog.box.ask.wait", null, line);
    box.addEventListener("cancel", (ev) => ev.preventDefault());
    document.body.append(box);
    box.showModal();
    return {
      say: (next) => { line.textContent = next + "..."; },
      done: () => { box.close(); box.remove(); },
    };
  }

  // ------------------------------------------------------------
  //  The frame of the page: what's always there once you're in
  // ------------------------------------------------------------
  const TABS = [["entries", "Entries"], ["moods", "Moods"], ["words", "Words & look"]];
  const tabs = h("nav.tabs", { "aria-label": "What to change" });
  const page = h("div.page");
  const where = h("span.where");
  const status = h("p.status", { role: "status" });
  const leaveButton = h("button.plain", { type: "button", onclick: leave });
  const undoButton = h("button.plain", { type: "button", onclick: startOver }, "Start over");
  const saveButton = h("button.main", { type: "button", onclick: () => publish() });
  const shell = [
    h("header.top", null, Pixel.make("miniheart", 2), h("h1", null, "Love-dex admin"), where, leaveButton),
    h("div.work", null,
      h("section.pane", null, tabs, page),
      h("aside.show", { "aria-label": "Preview" },
        h("header", null, h("h2", null, "What she sees"),
          h("button.plain.shut", { type: "button", onclick: () => peeking(false) }, "Close")),
        stage)),
    h("footer.bar", null, status,
      h("button.plain.peek", { type: "button", onclick: () => peeking(true) }, "Preview"), undoButton, saveButton),
  ];

  // The bar at the bottom: where things stand, and whether there is anything to save.
  function tell() {
    const changes = dirty();
    status.textContent = state.note || (changes
      ? `Changes not ${git() ? "published" : "saved"} yet.`
      : `Everything here is ${git() ? "published" : "saved"}.`);
    saveButton.disabled = !changes;
    undoButton.hidden = !changes;
  }

  // Call after anything in the model changes.
  let stashing = 0;
  function changed() {
    state.note = "";
    tell();
    peek();
    // A copy of unsaved words stays in this browser, in case the tab gets closed by accident.
    clearTimeout(stashing);
    stashing = setTimeout(() => {
      if (!state.model) return;
      const now = render();
      if (now === state.saved) forGood.drop("draft");
      else forGood.set("draft", JSON.stringify({ where: state.door.name, base: state.saved, text: now, at: Date.now() }));
    }, 800);
  }

  const fit = (area) => {
    area.style.height = "auto";
    area.style.height = area.scrollHeight + 4 + "px";
  };

  // Draws the tab that's open. `fromTop` when it is a different screen from the one before.
  function draw(fromTop) {
    const { model } = state;
    const held = document.activeElement && document.activeElement.getAttribute("data-keep");

    // Something made with "+ New" and then left empty goes away again.
    if (state.blank && state.blank !== state.open) {
      const e = model.entries.findIndex((entry) => entry.id === state.blank && !entry.name && !entry.text && !entry.audio);
      const m = model.moods.findIndex((mood) => mood.id === state.blank && !mood.name);
      if (e >= 0) model.entries.splice(e, 1);
      if (m >= 0) model.moods.splice(m, 1);
      state.blank = null;
      changed();
    }

    fill(tabs, TABS.map(([key, label]) => h("button", {
      type: "button",
      "aria-current": state.tab === key && "page",
      onclick: () => go(key),
    }, label)));
    const entry = state.tab === "entries" && model.entries.find((one) => one.id === state.open);
    const mood = state.tab === "moods" && model.moods.find((one) => one.id === state.open);
    if (!entry && !mood) state.open = null;
    const parts = entry ? entryPage(entry) : mood ? moodPage(mood) : { entries: entriesPage, moods: moodsPage, words: wordsPage }[state.tab]();
    fill(page, parts);
    page.querySelectorAll("textarea").forEach(fit);

    const again = held && page.querySelector(`[data-keep="${CSS.escape(held)}"]:not(:disabled)`);
    if (again) again.focus({ preventScroll: !fromTop });
    if (fromTop) window.scrollTo(0, 0);
    tell();
    peek(true);
  }

  function go(tab, open) {
    state.tab = tab;
    state.open = open || null;
    draw(true);
  }

  // ------------------------------------------------------------
  //  Parts the screens share
  // ------------------------------------------------------------

  // One labelled field. `set` gets what was typed. `watch` runs when the field is entered.
  function field(label, value, set, { hint, long, placeholder, watch } = {}) {
    const input = h(long ? "textarea" : "input", {
      type: !long && "text",
      rows: long && 2,
      placeholder,
      autocomplete: "off",
      value,
      oninput: () => {
        set(input.value);
        if (long) fit(input);
        changed();
      },
      onfocus: watch,
    });
    return h("label.field", null, h("span.label", null, label), input, hint && h("span.hint", null, hint));
  }

  // The same, for things that aren't typed.
  const group = (label, ...kids) => h("div.field", null, h("span.label", null, label), kids);

  function chip(mood) {
    const el = h("span.chip", null, mood.name || "no name");
    if (mood.color) {
      el.style.setProperty("--c", mood.color);
      el.style.setProperty("--ink", inkOn(mood.color));
    }
    return el;
  }

  const arrow = (up) => {
    const art = Pixel.make("more", 2);
    if (up) art.classList.add("up");
    return art;
  };

  // The up and down buttons for something in a list.
  function nudges(list, item, what) {
    const at = list.indexOf(item);
    return [
      h("button.icon", {
        type: "button", title: "Move up", "aria-label": `Move ${what} up`, "data-keep": "up:" + item.id,
        disabled: at === 0, onclick: () => shift(list, item, -1),
      }, arrow(true)),
      h("button.icon", {
        type: "button", title: "Move down", "aria-label": `Move ${what} down`, "data-keep": "down:" + item.id,
        disabled: at === list.length - 1, onclick: () => shift(list, item, 1),
      }, arrow()),
    ];
  }

  function shift(list, item, step) {
    const at = list.indexOf(item);
    list.splice(at, 1);
    list.splice(at + step, 0, item);
    changed();
    draw();
  }

  // A grid of drawings to pick from. `auto` adds a first choice that leaves it to the mood,
  // and is the drawing that choice comes out as.
  function picker(current, choose, auto) {
    const tile = (name, art, label) => h("button", {
      type: "button", title: label, "aria-label": label, "aria-pressed": String(current === name), "data-keep": "art:" + name,
      onclick: () => {
        choose(name);
        changed();
        draw();
      },
    }, Pixel.make(art, 3), name === "" && h("span", null, "Auto"));
    return h("div.pick", null,
      auto && tile("", auto, "Leave it to the mood"),
      DRAWINGS.map((name) => tile(name, name, name)));
  }

  // The top of a list: what it is, how many, and the button that adds one.
  const head = (title, count, add) => h("header.head", null, h("h2", null, title), h("span.count", null, String(count)), add);

  // ------------------------------------------------------------
  //  Entries
  // ------------------------------------------------------------
  function entriesPage() {
    const { model } = state;
    const notes = checkUp();
    return [
      notes.length > 0 && h("details.box.check", { open: notes.length <= 6 },
        h("summary", null, `Check-up: ${plural(notes.length, "thing")} to look at`),
        h("ul", null, notes.map((note) => h("li", null,
          h("button.link", { type: "button", onclick: () => go(note.tab, note.open) }, note.say))))),
      h("section.box", null,
        head("Entries", model.entries.length, h("button.main", { type: "button", onclick: newEntry }, "+ New entry")),
        model.entries.length > 0 && h("div.rows.entries", null, model.entries.map((entry, i) => h("div.row", null,
          h("button.open", { type: "button", "data-keep": "open:" + entry.id, onclick: () => go("entries", entry.id) },
            h("span.no", null, no3(i + 1)),
            Pixel.make(spriteOf(entry), 2),
            h("span.name", null, entry.name || "(no name)"),
            entry.audio && (waiting(entry) ? h("span.tag", null, "No recording") : Pixel.make("note", 2)),
            h("span.chips", null, entry.moods.map((id) => chip(moodOf(id))))),
          nudges(model.entries, entry, "this entry")))),
        h("p.hint", null, model.entries.length
          ? "She sees them numbered in this order. One she hasn't opened yet is tagged NEW."
          : "Nothing here yet. Press + New entry to write the first one.")),
    ];
  }

  function newEntry() {
    const entry = { id: newId(), name: "", sprite: "", moods: [], strays: [], audio: "", text: "", extra: {} };
    state.model.entries.push(entry);
    state.blank = entry.id;
    go("entries", entry.id);
    page.querySelector("input").focus();
  }

  function entryPage(entry) {
    const { model } = state;
    const at = model.entries.indexOf(entry);
    const turn = (step) => go("entries", model.entries[at + step].id);
    const full = entry.moods.length >= 2;
    return [
      h("div.crumbs", null,
        h("button.plain", { type: "button", onclick: () => go("entries") }, Pixel.make("back", 2), "All entries"),
        h("span.no", null, "No." + no3(at + 1)),
        h("button.icon", { type: "button", "aria-label": "The entry before", title: "The entry before", "data-keep": "before", disabled: at === 0, onclick: () => turn(-1) }, Pixel.make("back", 2)),
        h("button.icon", { type: "button", "aria-label": "The entry after", title: "The entry after", "data-keep": "after", disabled: at === model.entries.length - 1, onclick: () => turn(1) }, Pixel.make("cursor", 2))),
      h("section.box", null,
        field("Name", entry.name, (value) => { entry.name = value; }, {
          hint: "Her phone remembers which entries she has opened by their names. Rename one and it shows up as NEW again.",
        }),
        field("What you want to say", entry.text, (value) => { entry.text = value; }, {
          long: true,
          hint: `{her} turns into ${model.herName || "her name"} and {me} into ${model.myName || "yours"}.`,
        }),
        group("Moods",
          h("div.toggles", null,
            model.moods.map((mood) => {
              const on = entry.moods.includes(mood.id);
              return h("button.toggle", {
                type: "button", "aria-pressed": String(on), disabled: !on && full, "data-keep": "mood:" + mood.id,
                onclick: () => {
                  entry.moods = on ? entry.moods.filter((id) => id !== mood.id) : [...entry.moods, mood.id];
                  changed();
                  draw();
                },
              }, chip(mood));
            }),
            entry.strays.map((name) => h("button.toggle", {
              type: "button", "aria-pressed": "true", title: "There is no mood called this. Press to take it off.",
              onclick: () => {
                entry.strays = entry.strays.filter((stray) => stray !== name);
                changed();
                draw();
              },
            }, h("span.chip", null, name + " ?")))),
          h("span.hint", null, model.moods.length
            ? "One or two. It shows up when she picks that mood. With none, it is a plain reason under All entries."
            : "There are no moods yet. Add some on the Moods tab.")),
        group("Drawing", picker(Pixel.SPRITES[entry.sprite] ? entry.sprite : "", (name) => { entry.sprite = name; }, spriteOf({ ...entry, sprite: "" }))),
        group("Voice message", voiceBlock(entry))),
      h("section.box.foot", null,
        h("button.plain", { type: "button", "data-keep": "up:" + entry.id, disabled: at === 0, onclick: () => shift(model.entries, entry, -1) }, "Move up"),
        h("button.plain", { type: "button", "data-keep": "down:" + entry.id, disabled: at === model.entries.length - 1, onclick: () => shift(model.entries, entry, 1) }, "Move down"),
        h("button.danger", { type: "button", onclick: () => deleteEntry(entry) }, "Delete this entry")),
    ];
  }

  async function deleteEntry(entry) {
    const voiced = managed(entry.audio) && has(entry.audio);
    const sure = await ask({
      title: "Delete this entry?",
      body: h("p", null, `"${entry.name || "(no name)"}" goes${voiced ? ", and its voice message with it" : ""}. It is gone from her phone once you ${verb()}.`),
      buttons: [{ label: "Delete it", value: true, kind: "danger" }, { label: "Keep it", value: false, first: true }],
    });
    if (!sure) return;
    drop(entry);
    state.model.entries.splice(state.model.entries.indexOf(entry), 1);
    changed();
    go("entries");
  }

  // The voice message on an entry: listen, record, pick a file, remove.
  function voiceBlock(entry) {
    const el = h("div.voice");
    const choose = h("input", {
      type: "file", accept: "audio/*,.m4a,.mp3,.wav", hidden: true, tabindex: "-1",
      onchange: async () => {
        const file = choose.files[0];
        choose.value = "";
        if (!file) return;
        const wait = working("Getting the file ready...");
        let got;
        try {
          got = await ready(file);
        } catch (err) {
          wait.done();
          sorry("That file can't be used", err.message);
          return;
        }
        wait.done();
        give(entry, got.blob, got.ext);
      },
    });
    const recordOne = async () => {
      const take = await record();
      if (take) give(entry, take, "wav");
    };
    const remove = async () => {
      if (managed(entry.audio) && has(entry.audio)) {
        const sure = await ask({
          title: "Remove the voice message?",
          body: h("p", null, state.fresh.has(entry.audio)
            ? `This recording was never ${git() ? "published" : "saved"}, so it will be gone for good.`
            : `The entry stays. The recording is deleted from the audio folder when you ${verb()}.`),
          buttons: [{ label: "Remove it", value: true, kind: "danger" }, { label: "Keep it", value: false, first: true }],
        });
        if (!sure) return;
      }
      drop(entry);
      entry.audio = "";
      changed();
      draw();
    };

    function paint() {
      const path = entry.audio;
      const there = managed(path) && has(path);
      const lines = [];
      if (!path) {
        lines.push(h("p", null, "No voice message on this entry yet."));
      } else if (!managed(path)) {
        lines.push(h("p", null, `It plays ${path}. That isn't a file in the audio folder, so this page leaves it alone.`));
      } else if (!there) {
        lines.push(h("p.warn", null, `Waiting for a recording. This entry asks for ${path}, and there is no such file in the audio folder yet.`));
      } else if (state.sounds.has(path)) {
        lines.push(h("audio", { controls: true, preload: "metadata", src: urlOf(path) }));
      } else if (failed.has(path)) {
        lines.push(h("p.warn", null, "The recording is in the audio folder, but it couldn't be fetched to play here."));
      } else {
        lines.push(h("p", null, "Fetching the recording..."));
        fetchSound(path).then(() => {
          if (el.isConnected) paint();
          peek();
        });
      }
      if (there) {
        const fresh = state.fresh.get(path);
        const bytes = fresh ? fresh.size : state.files.get(path);
        lines.push(h("p.hint", null,
          [path, mb(bytes), fresh && `not ${git() ? "published" : "saved"} yet`].filter(Boolean).join(" · "),
          bytes > HEAVY && ". That is a big file; on a slow connection it takes a while to start."));
      }
      fill(el, choose, lines,
        h("div.buttons", null,
          canRecord && h("button.plain", { type: "button", "data-keep": "record", onclick: recordOne }, there ? "Record again" : "Record"),
          h("button.plain", { type: "button", "data-keep": "choose", onclick: () => choose.click() }, there ? "Choose another file" : "Choose a file"),
          path && h("button.plain", { type: "button", onclick: remove }, "Remove")),
        !canRecord && h("p.hint", null, "This browser can't record here. Record on your phone and choose the file instead."));
    }
    paint();
    return el;
  }

  // ------------------------------------------------------------
  //  Moods
  // ------------------------------------------------------------
  function moodsPage() {
    const { model } = state;
    return [
      h("section.box", null,
        head("Moods", model.moods.length, h("button.main", { type: "button", onclick: newMood }, "+ New mood")),
        model.moods.length > 0 && h("div.rows", null, model.moods.map((mood) => {
          const count = usesOf(mood).length;
          return h("div.row", null,
            h("button.open", { type: "button", "data-keep": "open:" + mood.id, onclick: () => go("moods", mood.id) },
              Pixel.make(Pixel.SPRITES[mood.sprite] ? mood.sprite : "heart", 2),
              h("span.name", null, chip(mood)),
              h("span.count", null, count ? plural(count, "entry", "entries") : "no entries")),
            nudges(model.moods, mood, "this mood"));
        })),
        h("p.hint", null, model.moods.length
          ? "These are the buttons under \"How are you feeling?\", in this order. A mood with no entries stays hidden."
          : "Nothing here yet. Press + New mood to add the first one.")),
    ];
  }

  function newMood() {
    const mood = { id: newId(), name: "", sprite: "heart", color: "", extra: {} };
    state.model.moods.push(mood);
    state.blank = mood.id;
    go("moods", mood.id);
    page.querySelector("input").focus();
  }

  function moodPage(mood) {
    const { model } = state;
    const at = model.moods.indexOf(mood);
    const count = usesOf(mood).length;
    const sample = h("span.sample");
    const show = () => fill(sample, chip(mood));
    const colour = h("input", {
      type: "color", "aria-label": "Colour", value: hex(mood.color || getComputedStyle(root).getPropertyValue("--t2").trim()),
      oninput: () => {
        mood.color = colour.value;
        show();
        changed();
      },
    });
    show();
    return [
      h("div.crumbs", null,
        h("button.plain", { type: "button", onclick: () => go("moods") }, Pixel.make("back", 2), "All moods"),
        sample),
      h("section.box", null,
        field("Name", mood.name, (value) => { mood.name = value; show(); }, {
          hint: count ? `${plural(count, "entry", "entries")} ${count === 1 ? "has" : "have"} this mood and will follow the new name.` : "Short works best: it has to fit on a button and a tag.",
        }),
        group("Colour",
          h("div.buttons", null, colour,
            mood.color && h("button.plain", { type: "button", onclick: () => { mood.color = ""; changed(); draw(); } }, "No colour")),
          h("span.hint", null, mood.color ? "The colour of its tag." : "Without one, its tag takes the colours of the screen.")),
        group("Drawing", picker(Pixel.SPRITES[mood.sprite] ? mood.sprite : "heart", (name) => { mood.sprite = name; }))),
      h("section.box.foot", null,
        h("button.plain", { type: "button", "data-keep": "up:" + mood.id, disabled: at === 0, onclick: () => shift(model.moods, mood, -1) }, "Move up"),
        h("button.plain", { type: "button", "data-keep": "down:" + mood.id, disabled: at === model.moods.length - 1, onclick: () => shift(model.moods, mood, 1) }, "Move down"),
        h("button.danger", { type: "button", onclick: () => deleteMood(mood) }, "Delete this mood")),
    ];
  }

  async function deleteMood(mood) {
    const { model } = state;
    const mine = usesOf(mood);
    const pinned = model.pinned.mood === mood.id;
    const sure = await ask({
      title: "Delete this mood?",
      body: [
        h("p", null, mine.length
          ? `${plural(mine.length, "entry uses", "entries use")} "${mood.name}". ${mine.length === 1 ? "It stays" : "They stay"}, without this mood.`
          : `No entry uses "${mood.name}".`),
        pinned && h("p", null, "The shortcut on the main menu points at it, so that is switched off too."),
      ],
      buttons: [{ label: "Delete it", value: true, kind: "danger" }, { label: "Keep it", value: false, first: true }],
    });
    if (!sure) return;
    mine.forEach((entry) => { entry.moods = entry.moods.filter((id) => id !== mood.id); });
    if (pinned) Object.assign(model.pinned, { on: false, mood: null });
    model.moods.splice(model.moods.indexOf(mood), 1);
    changed();
    go("moods");
  }

  // ------------------------------------------------------------
  //  Words & look
  // ------------------------------------------------------------
  function wordsPage() {
    const { model } = state;
    const pin = model.pinned;
    const see = (what) => () => {
      if (state.peek === what) return;
      state.peek = what;
      peek(true);
    };
    const which = h("select", {
      value: pin.mood || "",
      onfocus: see("new"),
      onchange: () => {
        pin.mood = which.value || null;
        if (pin.mood) pin.stray = "";
        changed();
        draw();
      },
    },
    !pin.mood && h("option", { value: "" }, pin.stray ? `${pin.stray} (not a mood)` : "Choose a mood"),
    model.moods.map((mood) => h("option", { value: mood.id }, (mood.name || "no name") + (usesOf(mood).length ? "" : " (no entries yet)"))));
    const onOff = h("input", {
      type: "checkbox", checked: pin.on, disabled: !pin.on && !model.moods.length,
      onfocus: see("new"),
      onchange: () => {
        pin.on = onOff.checked;
        if (pin.on && !pin.mood && !pin.stray) pin.mood = model.moods[0].id;
        changed();
        draw();
      },
    });
    return [
      h("section.box", null,
        h("header.head", null, h("h2", null, "Names")),
        field("Title", model.title, (value) => { model.title = value; }, {
          watch: see("boot"), hint: "On the device and on the start screen. Up to about 12 letters fits best.",
        }),
        field("Her name", model.herName, (value) => { model.herName = value; }, {
          watch: see("boot"), hint: "On the start screen, and wherever a line says {her}.",
        }),
        field("Your name", model.myName, (value) => { model.myName = value; }, {
          watch: see("boot"), hint: "How you sign things, and wherever a line says {me}.",
        })),
      h("section.box", null,
        h("header.head", null, h("h2", null, "Lines")),
        field("Welcome", model.welcome, (value) => { model.welcome = value; }, {
          long: true, watch: see("new"), hint: "What the main menu says.",
        }),
        field("When she has opened everything", model.allSeen, (value) => { model.allSeen = value; }, {
          long: true, watch: see("seen"), hint: "Takes over from the welcome once she has seen every entry.",
        }),
        field("After a voice message", model.afterVoice, (value) => { model.afterVoice = value; }, {
          watch: see("new"), hint: "Appears when a voice message finishes playing.",
        })),
      h("section.box", null,
        h("header.head", null, h("h2", null, "Shortcut")),
        h("label.tick", null, onOff, "A line on the main menu that jumps straight to one mood"),
        pin.on && [
          h("label.field", null, h("span.label", null, "Where it goes"), which),
          field("What it says", pin.label, (value) => { pin.label = value; }, {
            watch: see("new"), placeholder: (moodOf(pin.mood) || { name: "" }).name,
            hint: "Left empty, it says the mood's name.",
          }),
        ],
        !model.moods.length && h("p.hint", null, "It needs a mood to point at. Add one on the Moods tab.")),
      h("section.box", null,
        h("header.head", null, h("h2", null, "Look")),
        h("div.looks", null, LOOKS.map((name) => h("button.look-" + name, {
          type: "button", "aria-pressed": String(model.theme === name), "data-keep": "look:" + name,
          onclick: () => {
            model.theme = name;
            changed();
            draw();
          },
        }, h("i"), name))),
        h("p.hint", null, "The one she sees first. She can change it herself with SELECT, and then her phone keeps to her choice.")),
    ];
  }

  // ------------------------------------------------------------
  //  Saving
  // ------------------------------------------------------------

  // `mine`: go ahead even though content.js was changed somewhere else meanwhile.
  // `asked`: the question below has been answered already.
  async function publish(mine, asked) {
    if (!state.model || !dirty()) return;
    const { door } = state;
    const text = render();
    const want = used();
    const add = [...state.fresh].filter(([path]) => want.has(path)).map(([path, blob]) => ({ path, blob }));
    const remove = [...state.owned].filter((path) => managed(path) && state.files.has(path) && !want.has(path));

    // Publishing shows on her phone, and old recordings get deleted, so ask first.
    if (!mine && !asked && (git() || remove.length)) {
      const notes = checkUp().length;
      const sure = await ask({
        title: git() ? "Publish to the site?" : "Save to the folder?",
        body: [
          h("ul", null,
            h("li", null, "The words and the list of entries are updated (content.js)."),
            add.length > 0 && h("li", null, `${plural(add.length, "new recording is", "new recordings are")} added: ${add.map((file) => `${file.path} (${mb(file.blob.size)})`).join(", ")}.`),
            remove.length > 0 && h("li", null, `${plural(remove.length, "old recording is", "old recordings are")} deleted: ${remove.join(", ")}.`)),
          git() && h("p", null, "It reaches her phone a minute or two later."),
          notes > 0 && h("p.hint", null, `The check-up still lists ${plural(notes, "thing")}. That doesn't stop you.`),
        ],
        buttons: [{ label: git() ? "Publish" : "Save", value: true, kind: "main", first: true }, { label: "Not yet", value: false }],
      });
      if (!sure) return;
    }

    const wait = working(git() ? "Publishing..." : "Saving...");
    try {
      await door.store.save({ text, add, remove, mine: !!mine, tell: wait.say });
    } catch (err) {
      wait.done();
      stumble(err, mine);
      return;
    }
    wait.done();
    add.forEach(({ path, blob }) => {
      state.files.set(path, blob.size);
      if (state.fresh.get(path) === blob) state.fresh.delete(path);
    });
    remove.forEach((path) => {
      state.files.delete(path);
      state.sounds.delete(path);
    });
    state.saved = text;
    state.owned = want;
    clearTimeout(stashing);
    forGood.drop("draft");
    draw();
    state.note = git() ? "Published. It reaches her phone in a minute or two." : "Saved to the folder. Push it to GitHub to put it on her phone.";
    tell();
    if (git()) watchLive(text);
  }

  // Saving didn't go through. Nothing typed here is lost.
  async function stumble(err, mine) {
    if (err.code === "token") {
      const token = h("input", { type: "password", autocomplete: "off", placeholder: "github_pat_..." });
      const go = await ask({
        title: "GitHub wants a new token",
        body: [h("p", null, "It turned down the one this page has, which may have expired. Paste a new one to carry on. Your changes are still here."), token],
        buttons: [{ label: "Carry on", value: true, kind: "main", first: true }, { label: "Cancel", value: false }],
      });
      if (!go || !token.value.trim()) return;
      state.door.store.renew(token.value.trim());
      (forGood.get("token") ? forGood : forNow).set("token", token.value.trim());
      publish(mine, true);
    } else if (err.code === "moved") {
      const pick = await ask({
        title: "It changed while you were here",
        body: [
          h("p", null, "content.js isn't the one this page opened. Another tab, or a push from your computer, changed it."),
          h("p", null, `If you ${verb()} yours, that change is replaced. If you load theirs, what you did here is thrown away.`),
        ],
        buttons: [
          { label: git() ? "Publish mine" : "Save mine", value: "mine", kind: "danger" },
          { label: "Load theirs", value: "theirs" },
          { label: "Cancel", value: null, first: true },
        ],
      });
      if (pick === "mine") publish(true);
      if (pick === "theirs") reload();
    } else {
      sorry("That didn't go through", explain(err) + " Your changes are still here.");
    }
  }

  // When this page is part of the site it publishes to, watch for the new words to
  // arrive there, so it can say for sure that they're live. At github.io the address
  // says whose site this is; on a domain of its own the repository's CNAME file does.
  let watching = 0;
  function watchLive(text) {
    clearTimeout(watching);
    const here = Store.guess(location).toLowerCase() === state.door.name.toLowerCase()
      || (!!state.domain && state.domain === location.hostname.toLowerCase());
    if (!hosted || !here) return;
    const until = Date.now() + 5 * 60 * 1000;
    const look = async () => {
      let live = "";
      try {
        live = await (await fetch("../content.js?" + Date.now(), { cache: "no-store" })).text();
      } catch (e) {
        // not this time
      }
      if (!state.model || state.saved !== text) return; // something newer has been published since
      if (live === text) {
        if (!dirty()) {
          state.note = "It's live on the site now.";
          tell();
        }
      } else if (Date.now() < until) {
        watching = setTimeout(look, 10000);
      }
    };
    watching = setTimeout(look, 15000);
  }

  async function startOver() {
    const sure = await ask({
      title: "Start over?",
      body: h("p", null, `Everything goes back to how it was when you last ${git() ? "published" : "saved"}. Recordings made since then are thrown away.`),
      buttons: [{ label: "Start over", value: true, kind: "danger" }, { label: "Keep my changes", value: false, first: true }],
    });
    if (sure) reload();
  }

  // Loads it afresh. What was changed here goes, and so does the copy this browser kept of it.
  async function reload() {
    clearTimeout(stashing);
    forGood.drop("draft");
    const wait = working("Loading...");
    try {
      await load();
    } catch (err) {
      wait.done();
      sorry("That didn't load", explain(err));
      return;
    }
    wait.done();
    draw(true);
  }

  document.addEventListener("keydown", (ev) => {
    if ((ev.metaKey || ev.ctrlKey) && ev.key.toLowerCase() === "s" && state.model && !document.querySelector("dialog[open]")) {
      ev.preventDefault(); // the browser would offer to save the page itself
      publish();
    }
  });
  window.addEventListener("beforeunload", (ev) => {
    if (!state.model || !dirty()) return;
    ev.preventDefault();
    ev.returnValue = "";
  });

  // ------------------------------------------------------------
  //  Coming and going
  // ------------------------------------------------------------

  // Opens what's behind the door and makes it the thing being edited.
  async function load() {
    const got = await state.door.store.open();
    const model = toModel(ContentFile.read(got.text));
    urls.forEach((one) => URL.revokeObjectURL(one.url));
    urls.clear();
    carried.clear();
    failed.clear();
    Object.assign(state, {
      model,
      files: new Map(got.sounds.map((file) => [file.path, file.size])),
      domain: got.domain || "",
      fresh: new Map(),
      sounds: new Map(),
      open: null,
      blank: null,
      note: "",
    });
    state.saved = render();
    state.owned = used();
  }

  function enter() {
    fill(where, git()
      ? h("a", { href: "https://github.com/" + state.door.name, target: "_blank", rel: "noopener noreferrer" }, state.door.name)
      : "Folder: " + state.door.name);
    leaveButton.textContent = git() ? "Sign out" : "Close";
    saveButton.textContent = git() ? "Publish" : "Save";
    state.tab = "entries";
    state.peek = "boot";
    fill(app, shell);
    draw(true);
    pickUp();
  }

  // Words that were typed here and never saved, kept from last time (see `changed`).
  async function pickUp() {
    let left = null;
    try {
      left = JSON.parse(forGood.get("draft") || "null");
    } catch (e) {
      // not a draft
    }
    if (!left || left.where !== state.door.name || left.base !== state.saved || left.text === left.base) return;
    const yes = await ask({
      title: "Pick up where you left off?",
      body: h("p", null, `This browser kept changes from ${new Date(left.at).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })} that were never ${git() ? "published" : "saved"}. Recordings aren't kept this way, only words.`),
      buttons: [{ label: "Pick them up", value: true, kind: "main", first: true }, { label: "Throw them away", value: false, kind: "danger" }],
    });
    if (yes === null) return; // closed without choosing: ask again next time
    if (!yes) {
      forGood.drop("draft");
      return;
    }
    let model;
    try {
      model = toModel(ContentFile.read(left.text));
    } catch (e) {
      return;
    }
    const lost = [];
    model.entries.forEach((entry) => {
      if (!waiting(entry) || state.owned.has(entry.audio)) return;
      lost.push(entry.name || "an entry with no name"); // its recording was only ever on that page
      entry.audio = "";
    });
    state.model = model;
    draw(true);
    if (lost.length) sorry("Some recordings are gone", `They were never ${git() ? "published" : "saved"}, so they need recording again: ${lost.join(", ")}.`);
  }

  async function leave() {
    if (dirty()) {
      const sure = await ask({
        title: `Leave without ${git() ? "publishing" : "saving"}?`,
        body: h("p", null, "What you changed here will be thrown away."),
        buttons: [{ label: "Leave", value: true, kind: "danger" }, { label: "Stay", value: false, first: true }],
      });
      if (!sure) return;
    }
    clearTimeout(stashing);
    clearTimeout(watching);
    clearTimeout(framing);
    if (git()) {
      forNow.drop("token");
      forGood.drop("token");
    }
    forGood.drop("draft");
    Object.assign(state, { door: null, model: null });
    stage.replaceChildren();
    shown = "";
    peeking(false);
    door();
  }

  async function signIn(words, token, keep) {
    const repo = Store.named(words);
    const name = repo.owner + "/" + repo.repo;
    state.door = { kind: "github", name, store: Store.github({ owner: repo.owner, repo: repo.repo, token }) };
    try {
      await load();
    } catch (err) {
      state.door = null;
      throw err;
    }
    forGood.set("repo", name);
    (keep ? forGood : forNow).set("token", token);
    (keep ? forNow : forGood).drop("token");
    enter();
  }

  // The first screen: the two ways in.
  function door(trouble) {
    const held = forNow.get("token") || forGood.get("token"); // still here when signing in failed for some other reason
    const repo = h("input", {
      type: "text", name: "repository", autocomplete: "username", autocapitalize: "none", spellcheck: "false",
      placeholder: "your-username/repository-name", value: forGood.get("repo") || Store.guess(location),
    });
    const token = h("input", {
      type: "password", name: "token", autocomplete: "current-password",
      placeholder: held ? "The one this browser has kept" : "github_pat_...",
    });
    const keep = h("input", { type: "checkbox", checked: !!forGood.get("token") });
    const enterButton = h("button.main", { type: "submit" }, "Sign in");
    const said = h("p.warn", { role: "alert" }, trouble);
    const saidToo = h("p.warn", { role: "alert" });
    const github = h("form.box", {
      onsubmit: async (ev) => {
        ev.preventDefault();
        said.textContent = "";
        if (!Store.named(repo.value)) {
          said.textContent = "Write the repository as your-username/repository-name, the way it ends its address on github.com.";
          return;
        }
        const key = token.value.trim() || held;
        if (!key) {
          said.textContent = "Paste a token. Below it says where to get one.";
          return;
        }
        enterButton.disabled = true;
        enterButton.textContent = "Signing in...";
        try {
          await signIn(repo.value, key, keep.checked);
        } catch (err) {
          said.textContent = explain(err);
          enterButton.disabled = false;
          enterButton.textContent = "Sign in";
        }
      },
    },
    h("header.head", null, h("h2", null, "The site on GitHub")),
    h("p", null, "Changes go straight to the site, and to her phone a minute or two later."),
    h("label.field", null, h("span.label", null, "Repository"), repo),
    h("label.field", null, h("span.label", null, "Token"), token,
      h("span.hint", null, "A token is a key to that one repository. Only someone holding it can change anything here. This page sends it to GitHub and nowhere else.")),
    h("label.tick", null, keep, "Keep me signed in on this device"),
    said,
    h("div.buttons", null, enterButton),
    h("details", null,
      h("summary", null, "Where do I get a token?"),
      h("ol", null,
        h("li", null, h("a", {
          href: "https://github.com/settings/personal-access-tokens/new?name=Love-dex+admin&contents=write&expires_in=366",
          target: "_blank", rel: "noopener noreferrer",
        }, "Open GitHub's new token page"), ". The name, a year until it expires, and the permission it needs are filled in already."),
        h("li", null, "Under Repository access, choose Only select repositories and pick the Love-dex one."),
        h("li", null, "Under Permissions, check that Contents says Read and write."),
        h("li", null, "Press Generate token and copy it. It starts with github_pat_ and GitHub shows it only this once."))));
    const folder = h("section.box", null,
      h("header.head", null, h("h2", null, "The folder on this computer")),
      h("p", null, "Changes are saved into the folder. They reach her phone when you push the folder to GitHub."),
      Store.canPick
        ? [saidToo, h("div.buttons", null, h("button." + (hosted ? "plain" : "main"), {
          type: "button",
          onclick: async () => {
            saidToo.textContent = "";
            try {
              const picked = await Store.pick();
              state.door = { kind: "folder", name: picked.name, store: picked.store };
              await load();
            } catch (err) {
              state.door = null;
              if (err.code !== "cancelled") saidToo.textContent = explain(err);
              return;
            }
            enter();
          },
        }, "Open the folder")), h("p.hint", null, "Pick the one with index.html and content.js in it.")]
        : h("p.hint", null, "This way in needs Chrome or Edge on a computer. Other browsers can't open a folder."));
    fill(app, h("div.door", null,
      h("header.hello", null, Pixel.make("blob", 4), h("h1", null, "Love-dex admin"),
        h("p", null, "Add entries, change the words and record voice messages, without touching the code.")),
      hosted || !Store.canPick ? [github, folder] : [folder, github])); // the way in that works here comes first
  }

  // Signed in before, on this device? Then straight in.
  (async function start() {
    const token = forNow.get("token") || forGood.get("token");
    const words = forGood.get("repo") || "";
    if (!token || !Store.named(words)) {
      door();
      return;
    }
    fill(app, h("p.hello", null, "Signing in..."));
    try {
      await signIn(words, token, !!forGood.get("token"));
    } catch (err) {
      if (err.code === "token") {
        forNow.drop("token");
        forGood.drop("token");
      }
      door(explain(err));
    }
  })();
})();
