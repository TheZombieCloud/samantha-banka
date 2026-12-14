// ============================================================
//  LOVE-DEX ADMIN  ·  reading and writing content.js
//
//  content.js is laid out for a person to edit by hand: it has notes in it
//  and no quotes around the names. This reads that without running it, and
//  writes it back out in the same layout.
// ============================================================

(function () {
  "use strict";

  // ------------------------------------------------------------
  //  Reading
  // ------------------------------------------------------------
  const WORD = /[A-Za-z_$][\w$]*/y;
  const NUMBER = /[+-]?(?:0[xX][0-9a-fA-F]+|(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?)/y;
  const START = /window\s*\.\s*CONTENT\s*=/y;
  const UNICODE = /\{([0-9a-fA-F]{1,6})\}|([0-9a-fA-F]{4})/y; // after \u
  const HEX = /()([0-9a-fA-F]{2})/y;                           // after \x
  const WORDS = new Map([["true", true], ["false", false], ["null", null], ["undefined", undefined]]);
  const ESCAPES = { n: "\n", t: "\t", r: "\r", b: "\b", f: "\f", v: "\v", 0: "\0" };

  // The text of content.js -> the object it describes.
  // A slip in the file throws an Error with the code "slip" that knows its `line`.
  function read(text) {
    let i = 0;

    function fail(what) {
      const err = new Error(what);
      err.code = "slip"; // Safari gives every error a `line`, so that alone doesn't mark one of these
      err.line = text.slice(0, i).split("\n").length;
      throw err;
    }
    const match = (pattern) => {
      pattern.lastIndex = i;
      return pattern.exec(text);
    };

    // Past spaces and notes.
    function skip() {
      for (;;) {
        if (/\s/.test(text[i] || "")) {
          i += 1;
        } else if (text.startsWith("//", i)) {
          const end = text.indexOf("\n", i);
          i = end < 0 ? text.length : end;
        } else if (text.startsWith("/*", i)) {
          const end = text.indexOf("*/", i + 2);
          if (end < 0) fail("a /* note that never closes");
          i = end + 2;
        } else {
          return;
        }
      }
    }

    function string() {
      const quote = text[i];
      let out = "";
      i += 1;
      for (;;) {
        const ch = text[i];
        if (ch === undefined || (ch === "\n" && quote !== "`")) fail("a quote that never closes");
        if (ch === quote) {
          i += 1;
          return out;
        }
        if (ch === "$" && quote === "`" && text[i + 1] === "{") fail("${ } inside backticks is more than this page can read");
        if (ch !== "\\") {
          out += ch;
          i += 1;
          continue;
        }
        const next = text[i + 1];
        i += 2;
        if (next === "u" || next === "x") {
          const code = match(next === "u" ? UNICODE : HEX);
          const point = code ? parseInt(code[1] || code[2], 16) : Infinity;
          if (point > 0x10ffff) fail("a \\" + next + " with no character code after it");
          i += code[0].length;
          out += String.fromCodePoint(point);
        } else if (next === "\r") {
          if (text[i] === "\n") i += 1; // a line carried on
        } else if (next !== "\n") {
          out += Object.prototype.hasOwnProperty.call(ESCAPES, next) ? ESCAPES[next] : next;
        }
      }
    }

    // After one item in a list or an object: a comma, or the closing bracket.
    function more(close) {
      const after = i;
      skip();
      if (text[i] === ",") {
        i += 1;
        skip();
      } else if (text[i] !== close) {
        if (text[i] === undefined) fail(`the file stops before a ${close} closes`);
        i = after; // the slip is where the comma should have been
        fail("a comma is missing here, or a quote is in the wrong place");
      }
      if (text[i] !== close) return true;
      i += 1;
      return false;
    }

    function list() {
      const out = [];
      i += 1;
      skip();
      if (text[i] === "]") {
        i += 1;
        return out;
      }
      do out.push(value()); while (more("]"));
      return out;
    }

    function object() {
      const out = {};
      i += 1;
      skip();
      if (text[i] === "}") {
        i += 1;
        return out;
      }
      do {
        let key;
        if (text[i] === '"' || text[i] === "'") {
          key = string();
        } else {
          const bare = match(WORD) || match(NUMBER);
          if (!bare) fail("expected a name here, like  text:");
          key = bare[0];
          i += key.length;
        }
        if (key === "__proto__") fail("__proto__ can't be used as a name");
        skip();
        if (text[i] !== ":") fail(`expected a : after ${key}`);
        i += 1;
        const worth = value();
        if (worth !== undefined) out[key] = worth;
      } while (more("}"));
      return out;
    }

    function value() {
      skip();
      const ch = text[i];
      if (ch === "{") return object();
      if (ch === "[") return list();
      if (ch === '"' || ch === "'" || ch === "`") return string();
      const number = match(NUMBER);
      if (number) {
        i += number[0].length;
        return Number(number[0]);
      }
      const word = (match(WORD) || [""])[0];
      if (WORDS.has(word)) {
        i += word.length;
        return WORDS.get(word);
      }
      if (ch === undefined) fail("the file stops early");
      return fail(`didn't expect ${word || ch} here. Words need quotes around them`);
    }

    skip();
    const start = match(START);
    if (!start) fail("expected the file to begin with  window.CONTENT = {");
    i += start[0].length;
    skip();
    if (text[i] !== "{") fail("expected a { after  window.CONTENT =");
    const content = object();
    skip();
    if (text[i] === ";") i += 1;
    skip();
    if (i < text.length) fail("there is something after the closing  };");
    return content;
  }

  // ------------------------------------------------------------
  //  Writing
  // ------------------------------------------------------------
  const HEAD = `// ============================================================
//  EVERYTHING YOU PERSONALIZE LIVES IN THIS FILE.
//  Change the words between the quotes. Keep the commas and brackets.
//
//  To check your work, open  index.html?check  in a browser. It lists
//  any typos here, anything that still says TODO, and which voice
//  messages are still missing (audio/README.txt says how to record them).
// ============================================================

window.CONTENT = {`;

  const MOODS = `
  // ---------- MOODS ----------
  // These are the "How are you feeling?" buttons, and the coloured tags on each entry.
  // sprite: which drawing to show (the full list is at the bottom of this file).
  types: [`;

  const ENTRIES = `
  // ---------- ENTRIES ----------
  // One entry = one reason, memory, or message. They are numbered No.001, No.002...
  // in the order they appear here.
  //
  //   name:   short title
  //   sprite: which drawing to show (optional; without it the mood's drawing is used)
  //   types:  one or two moods from the list above, or [] for a plain reason
  //   text:   what you want to say
  //   audio:  (optional) a voice message file in the audio folder
  //
  // When she picks a mood, entries with a voice message come first.
  // Add new entries at the bottom any time. Ones she hasn't opened are tagged NEW.
  entries: [`;

  const KNOWN = ["title", "herName", "myName", "theme", "welcome", "allSeen", "afterVoice", "pinned", "types", "entries"];

  const quoted = (words) => JSON.stringify(words == null ? "" : String(words));
  const named = (key) => (/^[A-Za-z_$][\w$]*$/.test(key) ? key : JSON.stringify(key));

  // Anything else, the way it would be typed by hand: { like: "this" }
  function typed(value) {
    if (Array.isArray(value)) return "[" + value.map(typed).join(", ") + "]";
    if (value && typeof value === "object") {
      const parts = Object.entries(value).map(([key, worth]) => `${named(key)}: ${typed(worth)}`);
      return parts.length ? "{ " + parts.join(", ") + " }" : "{}";
    }
    return typeof value === "string" ? JSON.stringify(value) : String(value);
  }
  const others = (thing, known) => Object.entries(thing)
    .filter(([key, worth]) => !known.includes(key) && worth !== undefined)
    .map(([key, worth]) => `${named(key)}: ${typed(worth)}`);

  // The object -> the text of content.js. `drawings` is the list of sprite names for the note at the bottom.
  function write(content, drawings) {
    const noted = (code, note) => code.padEnd(23) + "  // " + note;
    const out = [
      HEAD,
      noted(`  title: ${quoted(content.title)},`, "the name on the device and the start screen"),
      noted(`  herName: ${quoted(content.herName)},`, "shown on the start screen and in messages"),
      noted(`  myName: ${quoted(content.myName)},`, "how you sign things"),
      "",
      '  // The screen she sees first: "rose", "mint" or "night".',
      "  // She can switch it herself with the SELECT button.",
      `  theme: ${quoted(content.theme)},`,
      "",
      "  // In the lines below, {her} becomes her name and {me} becomes yours.",
      `  welcome: ${quoted(content.welcome)},`,
      `  allSeen: ${quoted(content.allSeen)},`,
      `  afterVoice: ${quoted(content.afterVoice)},   // appears when a voice message finishes`,
      "",
      "  // A shortcut on the main menu that jumps straight to one mood.",
      `  pinned: ${content.pinned ? typed(content.pinned) : "null"},`,
      ...others(content, KNOWN).map((line) => `  ${line},`),
      MOODS,
    ];

    // The moods line up in columns.
    const moods = (content.types || []).map((mood) => [
      `name: ${quoted(mood.name)}`,
      `sprite: ${quoted(mood.sprite)}`,
      mood.color ? `color: ${quoted(mood.color)}` : "",
      ...others(mood, ["name", "sprite", "color"]),
    ].filter(Boolean));
    const wide = [0, 1].map((col) => Math.max(0, ...moods.map((parts) => (parts.length > col + 1 ? parts[col].length + 1 : 0))));
    moods.forEach((parts) => {
      const cells = parts.map((part, col) => (col === parts.length - 1 ? part : (part + ",").padEnd(wide[col] || 0) + " "));
      out.push(`    { ${cells.join("")} },`);
    });
    out.push("  ],", ENTRIES);

    const entries = (content.entries || []).map((entry) => {
      const first = [
        `name: ${quoted(entry.name)}`,
        entry.sprite ? `sprite: ${quoted(entry.sprite)}` : "",
        `types: ${typed(entry.types || [])}`,
        entry.audio ? `audio: ${quoted(entry.audio)}` : "",
        ...others(entry, ["name", "sprite", "types", "audio", "text"]),
      ].filter(Boolean);
      return `    { ${first.join(", ")},\n      text: ${quoted(entry.text)} },`;
    });
    if (entries.length) out.push(entries.join("\n\n"));
    out.push("  ],", "};", "");

    const rows = [];
    for (let n = 0; n < drawings.length; n += 8) rows.push("//   " + drawings.slice(n, n + 8).join("  "));
    out.push("// Drawings you can use for `sprite:`", ...rows,
      "// They are all drawn by hand in sprites.js, where you can change them or add your own.", "");
    return out.join("\n");
  }

  window.ContentFile = { read, write };
})();
