// ============================================================
//  PIXEL ART
//  Every picture on the site is drawn by hand in this file.
//  A sprite is a grid of letters, and one letter is one pixel.
//
//  To tweak a sprite, change its letters.
//  To add one, copy the blank grid below, give it a name, and
//  use that name as `sprite:` in content.js. Keep it 16 letters
//  wide and 16 rows tall.
//
//  index.html?check tells you if a row came out the wrong length
//  or uses a letter that isn't in the paint box.
// ============================================================

(function () {
  "use strict";

  // The paint box: letter -> [colour, shade].
  // Shade (0 lightest .. 3 darkest) is what the four-tone MINT screen uses.
  const PAINT = {
    k: ["#2b1d2a", 3], // outline
    w: ["#ffffff", 0], // white
    g: ["#d8cfe0", 1], // light grey
    G: ["#9a8fa6", 2], // grey
    r: ["#ee5f7b", 2], // heart red
    R: ["#b93a5c", 2], // dark red
    p: ["#ffb3c6", 1], // pink
    q: ["#f48fb1", 1], // deeper pink
    o: ["#f59a4a", 2], // orange
    O: ["#d2672a", 2], // dark orange
    y: ["#ffd75e", 1], // yellow
    Y: ["#eaa82e", 2], // gold
    b: ["#74aef0", 1], // blue
    B: ["#4674c0", 2], // dark blue
    c: ["#bfe3fa", 0], // pale blue
    v: ["#b093e6", 1], // violet
    V: ["#7c5cba", 2], // dark violet
    m: ["#84d196", 1], // green
    M: ["#4c9a66", 2], // dark green
    t: ["#fbeed6", 0], // cream
    T: ["#dcc098", 1], // tan
  };

  // A blank one to copy. Dots are see-through.
  //
  //   yourname: [
  //     "................",
  //     "................",
  //     "................",
  //     "................",
  //     "................",
  //     "................",
  //     "................",
  //     "................",
  //     "................",
  //     "................",
  //     "................",
  //     "................",
  //     "................",
  //     "................",
  //     "................",
  //     "................",
  //   ],

  const SPRITES = {
    heart: [
      "................",
      "..kkkk....kkkk..",
      ".krrrrk..krrrrk.",
      "krrwrrrkkrrrrrrk",
      "krwwrrrrrrrrrrrk",
      "krwrrrrrrrrrrrrk",
      "krrrrrrrrrrrrrrk",
      "krrrrrrrrrrrrrRk",
      ".krrrrrrrrrrrRk.",
      "..krrrrrrrrrRk..",
      "...krrrrrrrRk...",
      "....krrrrrRk....",
      ".....krrrRk.....",
      "......krRk......",
      ".......kk.......",
      "................",
    ],

    // Burnt out: a little ember that's running low
    ember: [
      "..........G.....",
      ".........G......",
      ".......kk.G.....",
      "......kook......",
      "......kook......",
      ".....kooook.....",
      "....kooyyook....",
      "...kooyyyyook...",
      "..kooyyyyyyook..",
      "..koyyyyyyyyok..",
      ".koykkyyyykkyok.",
      ".koyyyyyyyyyyok.",
      ".koypyykkyypyok.",
      "..koyyyyyyyyok..",
      "...kkooooookk...",
      ".....kkkkkk.....",
    ],

    // Sad: a rain cloud
    cloud: [
      "................",
      "................",
      ".....kkkk.......",
      "....kwwwwkkkk...",
      "...kwwwwwwwwwk..",
      "..kwwwwwwwwwwwk.",
      ".kwwwwwwwwwwwwwk",
      "kwwwwkwwwwkwwwwk",
      "kwwwwkwwwwkwwwgk",
      "kwwwwwwkkwwwwggk",
      ".kgwwwkwwkwwggk.",
      "..kkkkkkkkkkkk..",
      "................",
      "...b.....b...b..",
      "...b..b..b...b..",
      "......b.........",
    ],

    // Anxious: a jittery little wisp
    wisp: [
      "...........kk...",
      "..b.......kvvk..",
      "..b......kvvk...",
      ".....kkkkvvvk...",
      "...kkvvvvvvvvk..",
      "..kvvvvvvvvvvvk.",
      ".kvvvvvvvvvvvvk.",
      ".kvwwwvvvvwwwvk.",
      ".kvwkwvvvvwkwvk.",
      ".kvwwwvvvvwwwvk.",
      ".kvvvvvvvvvvvvk.",
      ".kvvvvkvkvvvvVk.",
      ".kvvvvvkvkvvVVk.",
      "..kvvvvvvvvVVk..",
      "...kkvvvvvvkk...",
      ".....kkkkkk.....",
    ],

    // Missing you: a letter with a heart seal
    letter: [
      "...........r.r..",
      "...........rrr..",
      "............r...",
      "................",
      "kkkkkkkkkkkkkkkk",
      "kkwwwwwwwwwwwwkk",
      "kwkwwwwwwwwwwkwk",
      "kwwkwrrwwrrwkwwk",
      "kwwwkrrrrrrkwwwk",
      "kwwwwwrrrrwwwwwk",
      "kwwwwwwrrwwwwwwk",
      "kwwwwwwwwwwwwwwk",
      "kwwwwwwwwwwwwwwk",
      "kggggggggggggggk",
      "kkkkkkkkkkkkkkkk",
      "................",
    ],

    // Need a laugh
    giggle: [
      "................",
      ".....kkkkkk.....",
      "...kkyyyyyykk...",
      "..kyyyyyyyyyyk..",
      ".kyyyyyyyyyyyyk.",
      ".kyyykyyyykyyyk.",
      "kyyykykyykykyyyk",
      "kybyyyyyyyyyybyk",
      "kyyykkkkkkkkyyyk",
      "kyyykwwwwwwkyyyk",
      "kyyyykRppRkyyyyk",
      ".kyyyykkkkyyyyk.",
      ".kyyyyyyyyyyYYk.",
      "..kyyyyyyyyYYk..",
      "...kkYYYYYYkk...",
      ".....kkkkkk.....",
    ],

    // Can't sleep
    moon: [
      "................",
      "......kkkkk.....",
      "....kkyyyyyk....",
      "...kyyyyyykk....",
      "..kyyyyyyk.vvvv.",
      "..kyyyyyk....v..",
      ".kyyyyyyk...v...",
      ".kykykyyk..vvvv.",
      ".kyykyyyk.......",
      ".kyppyyyyk......",
      ".kYyyyyyyyk..kk.",
      "..kYyyyyyyykkyk.",
      "..kYYyyyyyyyyyk.",
      "...kkYYYYyyykk..",
      ".....kkkkkkk....",
      "................",
    ],

    // Good day
    star: [
      ".......kk.......",
      "......kyyk......",
      "......kyyk......",
      ".....kyyyyk.....",
      ".....kyyyyk.....",
      "kkkkkkyyyykkkkkk",
      "kyyyyyyyyyyyyyYk",
      ".kyyykyyyykyyYk.",
      "..kykykyykykYk..",
      "...kpyyyyyypk...",
      "...kyykyykyyk...",
      "..kyyyykkyyyYk..",
      "..kyyyyyyyyyYk..",
      ".kyyyykkkkyyyYk.",
      ".kyykk....kkyYk.",
      ".kkk........kkk.",
    ],

    flower: [
      "......kkkk......",
      ".....kppppk.....",
      "..kkkkppppkkkk..",
      ".kppppkyykppppk.",
      ".kpppkyyyykpppk.",
      ".kppppkyykppppk.",
      "..kkkkppppkkkk..",
      ".....kppppk.....",
      "......kkkk......",
      "......kmmk......",
      "..kk..kmmk..kk..",
      ".kmmk.kmmk.kmmk.",
      ".kmmmkkmmkkmmmk.",
      "..kmmmmmmmmmmk..",
      "...kkkkmmkkkk...",
      "......kkkk......",
    ],

    shield: [
      "................",
      ".kkkkkkkkkkkkkk.",
      ".kbbbbbbBBBBBBk.",
      ".kbbbbbbBBBBBBk.",
      ".kbbbwwbBwwBBBk.",
      ".kbbbwwwwwwBBBk.",
      ".kbbbbwwwwBBBBk.",
      ".kbbbbbwwBBBBBk.",
      ".kbbbbbbBBBBBBk.",
      ".kbbbbbbBBBBBBk.",
      "..kbbbbbBBBBBk..",
      "..kbbbbbBBBBBk..",
      "...kbbbbBBBBk...",
      "....kkbbBBkk....",
      "......kkkk......",
      "................",
    ],

    sparkle: [
      ".......kk.......",
      "......kyyk......",
      "......kyyk......",
      "......kyyk......",
      ".....kywwyk.....",
      "....kyywwyyk....",
      ".kkkyywwwwyykkk.",
      "kyyyywwwwwwyyyyk",
      "kyyyywwwwwwyyyyk",
      ".kkkyywwwwyykkk.",
      "....kyywwyyk....",
      ".....kywwyk.....",
      "......kyyk......",
      "......kyyk......",
      "......kyyk......",
      ".......kk.......",
    ],

    // A little handheld, for the games she loves
    handheld: [
      "..kkkkkkkkkkkk..",
      ".kttttttttttttk.",
      ".ktkkkkkkkkkktk.",
      ".ktkmmmmmmmmktk.",
      ".ktkmmmmmmmmktk.",
      ".ktkmmkmmkmmktk.",
      ".ktkmmmmmmmmktk.",
      ".ktkmmmkkmmmktk.",
      ".ktkkkkkkkkkktk.",
      ".kttttttttttttk.",
      ".kttkttttttrrtk.",
      ".ktkkkttttrrttk.",
      ".kttktttttttTTk.",
      ".ktttttttttTTTk.",
      "..kkkkkkkkkkkk..",
      "................",
    ],

    // Rest: something warm to hold
    mug: [
      "................",
      "....G...G.......",
      ".....G...G......",
      "....G...G.......",
      "................",
      ".kkkkkkkkkkk....",
      ".kwwwwwwwwwkkkk.",
      ".kwwwwwwwwwkwwwk",
      ".kwwrrwrrwwkkkwk",
      ".kwwrrrrrwwk.kwk",
      ".kwwwrrrwwwkkkgk",
      ".kwwwwrwwwwkgggk",
      ".kgwwwwwwwgkkkk.",
      "..kgggggggk.....",
      "...kkkkkkk......",
      "................",
    ],

    // The mascot
    blob: [
      "................",
      ".....rr..rr.....",
      ".....rrrrrr.....",
      "......rrrr......",
      ".......rr.......",
      "....kkkkkkkk....",
      "...kppppppppk...",
      "..kppwppppppqk..",
      ".kppppppppppqqk.",
      ".kpppkppppkppqk.",
      ".kpppkppppkppqk.",
      ".krrppkppkpprrk.",
      ".kpppppkkppppqk.",
      "..kppppppppqqk..",
      "...kkkkkkkkkk...",
      "................",
    ],
  };

  // ------------------------------------------------------------
  //  The device and the menus. These are painted in the colours of
  //  whichever screen theme is on (see the top of style.css):
  //    0 1 2 3 = the four screen tones, a = accent
  //    K H S L = shell outline, highlight, base, shadow
  //    Z z     = screen bezel, bezel edge
  //    P p q   = d-pad base, highlight, shadow
  //    b h d   = round button base, highlight, shadow
  //    i       = wallpaper
  // ------------------------------------------------------------
  const rep = (row, n) => Array(n).fill(row);

  const UI = {
    cursor: ["3....", "33...", "333..", "3333.", "333..", "33...", "3...."],
    back: ["....3", "...33", "..333", ".3333", "..333", "...33", "....3"],
    pause: rep("33.33", 7),
    more: ["3333333", ".33333.", "..333..", "...3..."],
    note: ["...3333", "...3..3", "...3..3", "...3...", "...3...", ".333...", "3333...", ".33...."],
    miniheart: [".aa.aa.", "aaaaaaa", "aaaaaaa", ".aaaaa.", "..aaa..", "...a..."],

    // 9-slice frames (corners stay put, edges stretch)
    fShell: [
      "...KKKKK...",
      ".KKHHHHHKK.",
      ".KHSSSSSSK.",
      "KHSSSSSSSLK",
      "KHSSSSSSSLK",
      "KHSSSSSSSLK",
      "KHSSSSSSSLK",
      "KHSSSSSSSLK",
      ".KSSSSSSLK.",
      ".KKLLLLLKK.",
      "...KKKKK...",
    ],
    fBezel: [".zzzzz.", "zZZZZZz", "zZZZZZz", "zZZZZZz", "zZZZZZz", "zZZZZZz", ".zzzzz."],
    fBox: [
      "..33333..",
      ".3000003.",
      "300333003",
      "303000303",
      "303000303",
      "303000303",
      "300333003",
      ".3000003.",
      "..33333..",
    ],

    dpad: [
      ".........KKKKKKKK.........",
      "........KppppppppK........",
      ...rep("........KpPPPPPPqK........", 6),
      ".KKKKKKKKpPPPPPPqKKKKKKKK.",
      "KpppppppppPPPPPPPppppppppK",
      ...rep("KpPPPPPPPPPPPPPPPPPPPPPPqK", 6),
      "KpqqqqqqqPPPPPPPqqqqqqqqqK",
      ".KKKKKKKKpPPPPPPqKKKKKKKK.",
      ...rep("........KpPPPPPPqK........", 6),
      "........KpqqqqqqqK........",
      ".........KKKKKKKK.........",
    ],
    btn: [
      "....KKKKKK....",
      "..KKhhhhhhKK..",
      ".KhhbbbbbbbbK.",
      ".KhbbbbbbbbbK.",
      "KhbbbbbbbbbbdK",
      "KhbbbbbbbbbbdK",
      "KhbbbbbbbbbbdK",
      "KhbbbbbbbbbbdK",
      "KhbbbbbbbbbbdK",
      "KhbbbbbbbbbbdK",
      ".KbbbbbbbbbdK.",
      ".KbbbbbbbbddK.",
      "..KKddddddKK..",
      "....KKKKKK....",
    ],
    pill: [".KKKKKKKKKKKKKKKK.", "KppppppppppppppppK", "KPPPPPPPPPPPPPPPPK", "KqqqqqqqqqqqqqqqqK", ".KKKKKKKKKKKKKKKK."],
    // The heart light. It beats while a voice message plays.
    lamp: [
      "..KK...KK..",
      ".KbbK.KbbK.",
      "KbhhbKbbbbK",
      "KbhbbbbbbbK",
      "KbbbbbbbbdK",
      ".KbbbbbbdK.",
      "..KbbbbdK..",
      "...KbbdK...",
      "....KdK....",
      ".....K.....",
    ],
    // The little stand every drawing sits on
    platform: [".1111111111111111.", "111111111111111111", ".1111111111111111."],
    // Wallpaper behind the device
    tile: [
      "................",
      "..ii.ii.........",
      "..iiiii.........",
      "...iii..........",
      "....i...........",
      "................",
      "..........i.....",
      ".........iii....",
      "..........i.....",
      "................",
      "................",
      ".....i..........",
      "................",
      ".............i..",
      "................",
      "................",
    ],
  };

  // ------------------------------------------------------------
  //  Painting
  // ------------------------------------------------------------
  const dpr = Math.max(1, Math.min(4, Math.ceil(window.devicePixelRatio || 1)));
  const OOPS = "#ff00ff"; // a typo in a sprite shows up as loud magenta

  let theme = { mono: false, tones: ["#fff", "#ccc", "#666", "#000"], outline: "", roles: {} };

  function spriteColor(ch) {
    const p = PAINT[ch];
    if (!p) return OOPS;
    if (theme.mono) return theme.tones[p[1]];
    if (ch === "k" && theme.outline) return theme.outline;
    return p[0];
  }
  const uiColor = (ch) => theme.roles[ch] || OOPS;

  function find(name) {
    if (SPRITES[name]) return { rows: SPRITES[name], colorOf: spriteColor };
    if (UI[name]) return { rows: UI[name], colorOf: uiColor };
    return null;
  }

  // Paints `name` onto a canvas with each art pixel `px` CSS pixels big.
  function paint(canvas, name, px) {
    const art = find(name) || find("heart");
    const cell = px * dpr;
    const cols = art.rows[0].length;
    canvas.width = cols * cell;
    canvas.height = art.rows.length * cell;
    canvas.style.width = cols * px + "px";
    canvas.style.height = art.rows.length * px + "px";
    const ctx = canvas.getContext("2d");
    art.rows.forEach((row, y) => {
      for (let x = 0; x < row.length; x++) {
        if (row[x] === ".") continue;
        ctx.fillStyle = art.colorOf(row[x]);
        ctx.fillRect(x * cell, y * cell, cell, cell);
      }
    });
    return canvas;
  }

  // A <canvas> that repaints itself whenever the theme changes.
  function make(name, px) {
    const c = document.createElement("canvas");
    c.dataset.art = name;
    c.dataset.px = px;
    c.setAttribute("aria-hidden", "true");
    return paint(c, name, px);
  }

  // The same picture as an image URL, for CSS backgrounds and frames.
  const url = (name, px) => paint(document.createElement("canvas"), name, px).toDataURL("image/png");

  function setTheme(next) {
    theme = next;
    document.querySelectorAll("canvas[data-art]").forEach((c) => paint(c, c.dataset.art, +c.dataset.px));
  }

  // Lists anything wrong with the art: ragged rows, letters with no paint.
  function check() {
    const problems = [];
    Object.entries(SPRITES).forEach(([name, rows]) => {
      if (rows.length !== 16) problems.push(`${name}: ${rows.length} rows, should be 16`);
      rows.forEach((row, y) => {
        if (row.length !== 16) problems.push(`${name} row ${y + 1}: ${row.length} wide, should be 16`);
        for (const ch of row) if (ch !== "." && !PAINT[ch]) problems.push(`${name} row ${y + 1}: no paint called "${ch}"`);
      });
    });
    Object.entries(UI).forEach(([name, rows]) => {
      rows.forEach((row, y) => {
        if (row.length !== rows[0].length) problems.push(`${name} row ${y + 1}: ${row.length} wide, row 1 is ${rows[0].length}`);
      });
    });
    return problems;
  }

  window.Pixel = { SPRITES, UI, dpr, make, url, setTheme, check };
})();
