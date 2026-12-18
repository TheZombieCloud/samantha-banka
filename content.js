// ============================================================
//  EVERYTHING YOU PERSONALIZE LIVES IN THIS FILE.
//  Change the words between the quotes. Keep the commas and brackets.
//
//  To check your work, open  index.html?check  in a browser. It lists
//  any typos here, anything that still says TODO, and which voice
//  messages are still missing (audio/README.txt says how to record them).
// ============================================================

window.CONTENT = {
  title: "LOVE-DEX",     // the name on the device and the start screen
  herName: "SAM",        // shown on the start screen and in messages
  myName: "ALEX",        // how you sign things

  // The screen she sees first: "rose", "mint" or "night".
  // She can switch it herself with the SELECT button.
  theme: "rose",

  // In the lines below, {her} becomes her name and {me} becomes yours.
  welcome: "Hi {her}. However today went, I'm on your side. Tell me how you're feeling.",
  allSeen: "You found every entry, {her}. I'm not done though. I will never run out of reasons.",
  afterVoice: "{her}'s HP was restored!",   // appears when a voice message finishes

  // A shortcut on the main menu that jumps straight to one mood.
  pinned: { label: "MISSING ME?", type: "Missing you" },

  // ---------- MOODS ----------
  // These are the "How are you feeling?" buttons, and the coloured tags on each entry.
  // sprite: which drawing to show (the full list is at the bottom of this file).
  types: [
    { name: "Burnt out",    sprite: "ember",  color: "#e8875b" },
    { name: "Sad",          sprite: "cloud",  color: "#6f8fd6" },
    { name: "Anxious",      sprite: "wisp",   color: "#9a7bd1" },
    { name: "Missing you",  sprite: "letter", color: "#e0607e" },
    { name: "Need a laugh", sprite: "giggle", color: "#e3b43c" },
    { name: "Can't sleep",  sprite: "moon",   color: "#4f5d8f" },
    { name: "Good day",     sprite: "star",   color: "#5fae6e" },
  ],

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
  entries: [
    { name: "My burnt out baby", sprite: "mug", types: ["Burnt out"], audio: "audio/burnt-out.wav",
      text: "I LOVE YOU BOO. Know that no matter what I'm always here for you seriously. Take a short break on me." },

    { name: "Her laugh", sprite: "giggle", types: ["Need a laugh"], audio: "audio/laugh.wav",
      text: "Bro's giggles are the cutest. Want to hear that cute laugh the rest of my life." },

    { name: "I'm right here boo", sprite: "cloud", types: ["Sad"], audio: "audio/sad.wav",
      text: "Sitting right here with my boo. Always here for you, and always here to listen to you baby." },

    { name: "Miss you more", sprite: "letter", types: ["Missing you"], audio: "audio/missing-you.m4a",
      text: "I'm probably thinking about you right this second. Every bit of distance between us is temporary." },

    { name: "One thing at a time", sprite: "wisp", types: ["Anxious"], audio: "audio/anxious.m4a",
      text: "Breathe in for 4, hold for 4, out for 6. You've got this, and you've got me." },

    { name: "Goodnight", sprite: "moon", types: ["Can't sleep", "Missing you"], audio: "audio/cant-sleep.m4a",
      text: "Close your eyes and just listen to me for a bit. Goodnight, my love." },

    { name: "Proud of you", sprite: "star", types: ["Good day"], audio: "audio/good-day.m4a",
      text: "I KNEW it. Tell me everything." },

    { name: "Her kindness", sprite: "flower", types: ["Burnt out"],
      text: "You care about people even when you're running on empty. Save a little of that for yourself." },

    { name: "Our first date", sprite: "sparkle", types: [],
      text: "TODO: write the memory here. What you remember, how you felt." },

    { name: "Her stubbornness", sprite: "shield", types: [],
      text: "Sometimes annoying. Mostly incredible. Never change." },

    { name: "Her Pokémon facts", sprite: "handheld", types: ["Good day"],
      text: "The way you light up talking about the stuff you love." },

    { name: "More than enough", sprite: "heart", types: ["Sad", "Anxious"],
      text: "I'd pick you on your worst day over anyone else on their best." },

    { name: "Inside joke #1", sprite: "ember", types: ["Need a laugh"],
      text: "TODO: put an inside joke here. She'll know." },

    { name: "Just... her", sprite: "blob", types: [],
      text: "Honestly, all of it. Every version of you." },
  ],
};

// Drawings you can use for `sprite:`
//   heart  ember  cloud  wisp  letter  giggle  moon  star
//   flower  shield  sparkle  handheld  mug  blob
// They are all drawn by hand in sprites.js, where you can change them or add your own.
