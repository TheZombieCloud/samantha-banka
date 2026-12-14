// ============================================================
//  LOVE-DEX ADMIN  ·  where the files are kept
//
//  There are two ways in, and both lead to the same files:
//    Store.github(...)  the repository on GitHub that the site is published from
//    Store.pick()       the site's folder on this computer (Chrome and Edge only)
//
//  Either one gives back the same three things:
//    open()       -> { text, sounds }   content.js, and what is in the audio folder
//    sound(path)  -> Blob               one recording
//    save(...)    writes content.js, adds new recordings, deletes old ones
//
//  When something goes wrong they throw an Error with a `code`.
//  admin.js turns the code into words.
// ============================================================

(function () {
  "use strict";

  const API = "https://api.github.com";
  const MESSAGE = "Update the Love-dex from the admin page";
  const SOUNDS = {
    m4a: "audio/mp4", mp4: "audio/mp4", aac: "audio/aac", mp3: "audio/mpeg", wav: "audio/wav",
    ogg: "audio/ogg", oga: "audio/ogg", opus: "audio/ogg", webm: "audio/webm", flac: "audio/flac",
  };
  const kindOf = (path) => SOUNDS[(/\.([a-z0-9]+)$/i.exec(path) || ["", ""])[1].toLowerCase()] || "";
  const inAudio = (path) => /^audio\/[^/]+$/.test(path); // the only place this page ever deletes from

  function trouble(code, more) {
    const err = new Error(code);
    err.code = code;
    return Object.assign(err, more);
  }

  const base64 = (blob) => new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(",")[1] || "");
    reader.onerror = () => reject(trouble("disk"));
    reader.readAsDataURL(blob);
  });

  // ------------------------------------------------------------
  //  GitHub. The token goes to api.github.com and nowhere else.
  // ------------------------------------------------------------
  function github({ owner, repo, token }) {
    const base = `${API}/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}`;
    const at = (path) => path.split("/").map(encodeURIComponent).join("/");
    let branch = "";
    let was = null; // content.js as this page last read or wrote it

    // One request. `missing` is the code to throw if GitHub answers 404 to a question.
    async function ask(method, path, { body, raw, missing } = {}) {
      const headers = {
        Accept: raw ? "application/vnd.github.raw+json" : "application/vnd.github+json",
        Authorization: "Bearer " + token,
        "X-GitHub-Api-Version": "2022-11-28",
      };
      if (body) headers["Content-Type"] = "application/json";
      let res;
      try {
        // no-store: browsers would otherwise hand back a minute-old answer
        res = await fetch(base + path, { method, headers, body: body && JSON.stringify(body), cache: "no-store" });
      } catch (e) {
        throw trouble("offline");
      }
      if (res.ok) return res;
      let said = "";
      try { said = String((await res.json()).message || ""); } catch (e) { /* no message came with it */ }
      const spent = res.headers.get("x-ratelimit-remaining") === "0" || res.headers.has("retry-after");
      if (res.status === 401) throw trouble("token");
      if ((res.status === 403 || res.status === 429) && spent) throw trouble("limit");
      if (res.status === 403) throw trouble("rights");
      if (res.status === 404) throw trouble(method === "GET" ? missing || "gone" : "rights");
      if (res.status === 409 && /empty/i.test(said)) throw trouble("empty");
      throw trouble("github", { status: res.status, said });
    }

    // Where the branch stands right now.
    async function look() {
      const tip = await (await ask("GET", "/branches/" + at(branch), { missing: "empty" })).json();
      return { head: tip.commit.sha, tree: tip.commit.commit.tree.sha };
    }
    const read = async (head) => (await ask("GET", "/contents/content.js?ref=" + head, { raw: true, missing: "missing" })).text();
    async function sounds(head) {
      let list = [];
      try {
        list = await (await ask("GET", "/contents/audio?ref=" + head, { missing: "nothing" })).json();
      } catch (e) {
        if (e.code !== "nothing") throw e; // no audio folder yet is fine
      }
      return (Array.isArray(list) ? list : [])
        .filter((file) => file.type === "file" && kindOf(file.name))
        .map((file) => ({ path: file.path, size: file.size }));
    }
    // The site's own address, when the repository names one in a CNAME file: "www.example.com"
    async function domain(head) {
      try {
        return (await (await ask("GET", "/contents/CNAME?ref=" + head, { raw: true, missing: "nothing" })).text()).trim().toLowerCase();
      } catch (e) {
        if (e.code !== "nothing") throw e; // no CNAME file is fine
        return "";
      }
    }

    async function open() {
      const info = await (await ask("GET", "", { missing: "repo" })).json();
      branch = info.default_branch;
      const { head } = await look();
      was = await read(head);
      const found = await sounds(head);
      const home = await domain(head);
      // Can this token write? Storing a scrap that no file points at changes nothing anyone
      // can see, and it answers the question now instead of after an hour of typing.
      try {
        await ask("POST", "/git/blobs", { body: { content: "love-dex\n", encoding: "utf-8" } });
      } catch (e) {
        if (e.code !== "github") throw e; // an answer nobody planned for: saving will say more
      }
      return { text: was, sounds: found, domain: home };
    }

    async function sound(path) {
      const res = await ask("GET", `/contents/${at(path)}?ref=${encodeURIComponent(branch)}`, { raw: true });
      return new Blob([await res.arrayBuffer()], { type: kindOf(path) });
    }

    // text:   the new content.js
    // add:    [{ path, blob }] recordings to put there
    // remove: [path] recordings to delete
    // mine:   go ahead even if content.js was changed somewhere else in the meantime
    // tell:   called with a few words about how far along it is
    //
    // Everything lands as one commit, so the site never sees half a change.
    async function save({ text, add, remove, mine, tell }) {
      tell("Checking the repository");
      const { head, tree } = await look();
      let theirs = null;
      try { theirs = await read(head); } catch (e) { if (e.code !== "missing") throw e; }
      if (!mine && theirs !== was) throw trouble("moved");
      const there = new Set((await sounds(head)).map((file) => file.path));

      const items = [{ path: "content.js", mode: "100644", type: "blob", content: text }];
      for (let i = 0; i < add.length; i++) {
        tell(add.length > 1 ? `Sending recording ${i + 1} of ${add.length}` : "Sending the recording");
        const made = await ask("POST", "/git/blobs", { body: { content: await base64(add[i].blob), encoding: "base64" } });
        items.push({ path: add[i].path, mode: "100644", type: "blob", sha: (await made.json()).sha });
      }
      remove
        .filter((path) => inAudio(path) && there.has(path) && !add.some((file) => file.path === path))
        .forEach((path) => items.push({ path, mode: "100644", type: "blob", sha: null })); // null deletes

      tell("Saving");
      const grown = await (await ask("POST", "/git/trees", { body: { base_tree: tree, tree: items } })).json();
      if (grown.sha !== tree) {
        const commit = await (await ask("POST", "/git/commits", { body: { message: MESSAGE, tree: grown.sha, parents: [head] } })).json();
        try {
          await ask("PATCH", "/git/refs/heads/" + at(branch), { body: { sha: commit.sha, force: false } });
        } catch (e) {
          // not a fast-forward: something else landed in the last few seconds
          throw e.code === "github" && (e.status === 422 || e.status === 409) ? trouble("busy") : e;
        }
      }
      was = text;
    }

    return { open, sound, save, renew: (next) => { token = next; } };
  }

  // ------------------------------------------------------------
  //  A folder on this computer
  // ------------------------------------------------------------
  function folder(dir) {
    let was = null;

    async function fileAt(path, create) {
      const parts = path.split("/");
      let at = dir;
      for (const part of parts.slice(0, -1)) at = await at.getDirectoryHandle(part, { create });
      return at.getFileHandle(parts[parts.length - 1], { create });
    }
    const gone = (e) => e && e.name === "NotFoundError";

    // The browser's own complaints, as codes.
    async function careful(work) {
      try {
        return await work();
      } catch (e) {
        if (typeof e.code === "string") throw e;
        throw trouble(gone(e) ? "gone" : e.name === "NotAllowedError" || e.name === "SecurityError" ? "locked" : "disk", { said: e.message });
      }
    }

    async function read() {
      try {
        return await (await (await fileAt("content.js")).getFile()).text();
      } catch (e) {
        if (gone(e)) return null;
        throw e;
      }
    }

    async function sounds() {
      const found = [];
      let audio;
      try {
        audio = await dir.getDirectoryHandle("audio");
      } catch (e) {
        if (gone(e)) return found; // no audio folder yet is fine
        throw e;
      }
      for await (const item of audio.values()) {
        if (item.kind === "file" && kindOf(item.name)) found.push({ path: "audio/" + item.name, size: (await item.getFile()).size });
      }
      return found.sort((a, b) => a.path.localeCompare(b.path));
    }

    const open = () => careful(async () => {
      was = await read();
      if (was === null) throw trouble("missing");
      return { text: was, sounds: await sounds() };
    });

    const sound = (path) => careful(async () => new Blob([await (await fileAt(path)).getFile()], { type: kindOf(path) }));

    // The same as the GitHub one. Recordings go first, so content.js never points at a file that isn't there.
    const save = ({ text, add, remove, mine, tell }) => careful(async () => {
      tell("Saving to the folder");
      if (!mine && (await read()) !== was) throw trouble("moved");
      const put = async (path, what) => {
        const out = await (await fileAt(path, true)).createWritable();
        await out.write(what);
        await out.close();
      };
      for (const file of add) await put(file.path, file.blob);
      await put("content.js", text);
      for (const path of remove) {
        if (!inAudio(path) || add.some((file) => file.path === path)) continue;
        try {
          await (await dir.getDirectoryHandle("audio")).removeEntry(path.slice(6));
        } catch (e) {
          if (!gone(e)) throw e;
        }
      }
      was = text;
    });

    return { open, sound, save };
  }

  const canPick = typeof window.showDirectoryPicker === "function";

  // Asks which folder. Gives back { name, store }.
  async function pick() {
    let dir;
    try {
      dir = await window.showDirectoryPicker({ id: "lovedex", mode: "readwrite" });
    } catch (e) {
      throw trouble(e.name === "AbortError" ? "cancelled" : "locked", { said: e.message });
    }
    return { name: dir.name, store: folder(dir) };
  }

  // ------------------------------------------------------------
  //  Which repository?
  // ------------------------------------------------------------

  // "owner/name", or the repository's address on github.com
  function named(words) {
    const found = /^(?:https?:\/\/)?(?:www\.)?(?:github\.com\/)?([A-Za-z0-9-]+)\/([A-Za-z0-9._-]+?)(?:\.git)?(?:[/?#].*)?$/.exec(String(words).trim());
    return found ? { owner: found[1], repo: found[2] } : null;
  }

  // On GitHub Pages the address of this page says which repository it came from:
  //   https://owner.github.io/name/admin/   ->  owner/name
  //   https://owner.github.io/admin/        ->  owner/owner.github.io
  function guess(where) {
    const host = /^([a-z0-9-]+)\.github\.io$/i.exec(where.hostname || "");
    if (!host) return "";
    const parts = where.pathname.split("/").filter((part) => part && part !== "index.html");
    return host[1] + "/" + (parts.length > 1 ? parts[0] : host[0]);
  }

  window.Store = { github, folder, pick, canPick, named, guess, kindOf };
})();
