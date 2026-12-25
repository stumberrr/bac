/* ==========================================================================
   mon/sprites.js  |  BACemon: what every BACemon looks like
   --------------------------------------------------------------------------
   Each entry is a palette (pal) and a list of shapes in a 64x64 box, drawn back to front
   by ART.mon() (mon/art.js explains the shape kinds). {m:1} on a shape also draws it
   mirrored on the other side, so most BACemon are built from half a body.
   ========================================================================== */
(function (root, f) { const S = f(); if (typeof module === "object" && module.exports) module.exports = S; else root.SPRITES = S; })(typeof self !== "undefined" ? self : this, function () {
  "use strict";
  const SP = {};

  /* ---- #001 Bacorn: an acorn-capped squirrel with a leaf for a tail (Grass) ---- */
  SP.bacorn = {
    pal: { a: "#c8844c", b: "#f6e0b4", c: "#7a4e2c", d: "#5cb84c", e: "#3e8a3a", g: "#5a361c" },
    s: [
      ["e", "d", 46, 36, 9, 16, 28],
      ["l", "e", 41, 50, 51, 23, 1.2, 0.6, { flat: 1 }],
      ["e", "a", 32, 46, 12, 11],
      ["e", "b", 32, 49, 7, 7, { flat: 1 }],
      ["e", "a", 26, 57, 5, 3, { m: 1 }],
      ["l", "a", 24, 44, 22, 50, 2.6, 2.2, { m: 1 }],
      ["p", "a", [21, 24, 18, 11, 28, 19], { m: 1 }],
      ["p", "b", [22, 21, 20, 14, 25, 19], { m: 1, flat: 1, front: 1 }],
      ["c", "a", 32, 30, 12],
      ["e", "c", 32, 21, 12.5, 6.5, { pat: "stripes", alt: "g", per: 4, wid: 1, ang: 45 }],
      ["l", "g", 32, 15, 34, 10, 1.6, 1.1],
      ["eye", 27, 30, 3.4, "round", { m: 1 }],
      ["mouth", 32, 36, 4, "cat"],
      ["blush", 24, 35, { m: 1 }],
    ],
  };
  /* ---- #004 Sizzlet: a piglet with a flame on its head and bacon stripes (Fire) ---- */
  SP.sizzlet = {
    pal: { a: "#f8a8b0", c: "#d8503c", f: "#f88030", g: "#f8d848", h: "#f07890", k: "#7a3a3a" },
    s: [
      ["q", "f", 44, 48, 58, 46, 53, 34, 3.2, 1.6],
      ["p", "g", [50, 37, 55, 27, 56, 38]],
      ["r", "a", 21, 48, 6, 10, 2, { m: 1 }],
      ["r", "k", 21, 55, 6, 3, 1, { m: 1, flat: 1 }],
      ["e", "a", 32, 45, 15, 10],
      ["e", "c", 32, 40, 12, 4.5, { flat: 1, pat: "stripes", alt: "a", per: 4, wid: 2, ang: 12 }],
      ["p", "a", [22, 24, 18, 13, 29, 20], { m: 1 }],
      ["p", "h", [22, 21, 20, 16, 26, 20], { m: 1, flat: 1, front: 1 }],
      ["c", "a", 32, 30, 11],
      ["e", "h", 32, 34, 5.5, 3.6, { front: 1 }],
      ["dot", "k", 30, 34, { m: 1, front: 1 }],
      ["p", "f", [27, 21, 28, 11, 31, 16, 33, 7, 35, 15, 38, 11, 37, 21]],
      ["p", "g", [30, 21, 32, 13, 35, 21], { flat: 1 }],
      ["eye", 26.5, 29, 3, "round", { m: 1 }],
      ["mouth", 32, 38.5, 3, "smile"],
      ["blush", 23, 33, { m: 1 }],
    ],
  };
  /* ---- #007 Ravepup: a pup in a shark onesie, from The Ravers (Water) ---- */
  SP.ravepup = {
    pal: { a: "#4a8ee0", b: "#eef4fa", c: "#f4cc98", d: "#ffffff", e: "#2c5aa8", f: "#5cf0e0" },
    s: [
      ["p", "a", [40, 50, 58, 39, 57, 58, 46, 55]],
      ["e", "a", 32, 47, 12, 10],
      ["e", "b", 32, 50, 7, 6, { flat: 1 }],
      ["e", "a", 26, 57, 5, 3, { m: 1 }],
      ["p", "a", [21, 43, 11, 51, 23, 50], { m: 1 }],
      ["c", "a", 32, 29, 13],
      ["e", "c", 32, 32, 9, 7.5, { front: 1 }],
      ["p", "d", [23.5, 26.5, 25.5, 30, 27.5, 26], { m: 1, flat: 1, front: 1 }],
      ["p", "d", [27.5, 25.5, 29.5, 29, 31.5, 25.2], { m: 1, flat: 1, front: 1 }],
      ["p", "e", [29, 18, 34, 4, 38, 18]],
      ["l", "f", 22, 21, 26, 18, 1, 1, { m: 1, flat: 1 }],
      ["eye", 28.5, 33, 2.7, "round", { m: 1 }],
      ["mouth", 32, 37, 3, "w"],
      ["blush", 25.5, 36, { m: 1 }],
    ],
  };
  /* ---- Bagelet: an everything bagel that walks (Normal) ---- */
  SP.bagelet = {
    pal: { a: "#dca058", b: "#fff4d8", c: "#3a2a20", d: "#a86a30" },
    s: [
      ["e", "d", 24, 57, 5, 3, { m: 1 }],
      ["c", "a", 32, 40, 17],
      ["c", "a", 32, 42, 6.5, { cut: 1 }],
      ["c", "b", 32, 40, 16, { flat: 1, pat: "dots", alt: "b", per: 5, wid: 1.4, dens: 0.0 }],
      ["e", "b", 25, 28, 1, 1.6, { flat: 1, nosh: 1 }], ["e", "b", 40, 30, 1, 1.6, 30, { flat: 1, nosh: 1 }], ["e", "c", 19, 40, 1, 1.5, 20, { flat: 1, nosh: 1 }], ["e", "b", 46, 44, 1, 1.5, -20, { flat: 1, nosh: 1 }], ["e", "c", 36, 53, 1.5, 1, { flat: 1, nosh: 1 }], ["e", "b", 24, 51, 1.4, 1, { flat: 1, nosh: 1 }], ["e", "c", 33, 26, 1.4, 1, { flat: 1, nosh: 1 }],
      ["eye", 26, 32, 2.6, "round", { m: 1 }],
      ["mouth", 32, 35, 3, "smile"],
    ],
  };
  // the dots ellipse above draws nothing (dens 0); the seeds are placed by hand
  SP.bagelet.s = SP.bagelet.s.filter(s => !(s[0] === "c" && s[1] === "b"));

  /* ---- Staticat: a lightning-striped cat (Electric) ---- */
  SP.staticat = {
    pal: { a: "#f8d040", b: "#fff6d0", c: "#303040", d: "#f89838" },
    s: [
      ["p", "a", [42, 52, 50, 44, 47, 40, 55, 33, 52, 29, 60, 22, 56, 31, 59, 34, 52, 42, 55, 45, 46, 55]],
      ["e", "a", 32, 47, 11, 10],
      ["e", "b", 32, 50, 6, 6, { flat: 1 }],
      ["e", "a", 26, 57, 4.5, 3, { m: 1 }],
      ["p", "a", [20, 25, 19, 10, 29, 19], { m: 1 }],
      ["p", "d", [21, 22, 20.5, 14, 26, 19], { m: 1, flat: 1, front: 1 }],
      ["c", "a", 32, 30, 12],
      ["p", "c", [29, 18.5, 32, 25, 35, 18.5], { flat: 1 }],
      ["p", "c", [20.2, 29, 25, 30.5, 20.5, 32], { m: 1, flat: 1, front: 1 }],
      ["eye", 26.5, 30, 3, "tall", "#3a9a48", { m: 1 }],
      ["mouth", 32, 36, 4, "w"],
      ["dot", "c", 32, 34, { front: 1 }],
    ],
  };
  /* ---- Pingwing: a penguin with a call-signal antenna (Ice) ---- */
  SP.pingwing = {
    pal: { a: "#3a4a7a", b: "#f4f8ff", c: "#f8b030", d: "#8ad8f8", e: "#e04848" },
    s: [
      ["e", "c", 26, 58, 5, 2.5, { m: 1 }],
      ["e", "a", 32, 42, 13, 16],
      ["e", "b", 32, 46, 8.5, 11.5, { flat: 1 }],
      ["e", "a", 18.5, 44, 3.5, 9, 18, { m: 1 }],
      ["l", "a", 32, 25, 32, 13, 1, 1],
      ["c", "e", 32, 11, 2.6],
      ["q", "d", 26, 12, 32, 6, 38, 12, 0.7, 0.7, { flat: 1 }],
      ["e", "c", 32, 37, 4, 2.4, { front: 1 }],
      ["eye", 27, 32, 2.6, "round", { m: 1 }],
      ["blush", 23.5, 37, { m: 1 }],
    ],
  };
  /* ---- Jokeslime: the slimy jokemaker, he makes the best jokes (Poison) ---- */
  SP.jokeslime = {
    pal: { a: "#a060e0", b: "#d8a8ff", c: "#f04848", d: "#f8d040", e: "#48c0f0" },
    s: [
      ["p", "a", [12, 58, 14, 40, 20, 30, 32, 26, 44, 30, 50, 40, 52, 58, 46, 55, 40, 59, 32, 56, 24, 59, 18, 55]],
      ["e", "b", 24, 35, 5, 3, -30, { flat: 1 }],
      ["p", "c", [18, 30, 14, 14, 28, 26]],
      ["p", "e", [46, 30, 50, 14, 36, 26]],
      ["p", "d", [26, 27, 32, 10, 38, 27]],
      ["c", "d", 14, 14, 2.6], ["c", "d", 50, 14, 2.6], ["c", "c", 32, 10, 2.6],
      ["c", "c", 32, 44, 3.5, { front: 1 }],
      ["eye", 25, 38, 3.4, "round", { m: 1 }],
      ["mouth", 32, 49, 8, "grin"],
    ],
  };
  /* ---- Petalien: Brandon’s pet alien, a plushie that floats (Psychic) ---- */
  SP.petalien = {
    pal: { a: "#78e078", b: "#c8f8b8", c: "#202838", d: "#f878c8" },
    s: [
      ["e", "a", 32, 50, 8, 8],
      ["l", "a", 26, 48, 20, 54, 2.3, 2, { m: 1 }],
      ["e", "a", 28, 58, 3, 2.4, { m: 1 }],
      ["l", "a", 26, 20, 19, 8, 1.4, 1, { m: 1 }],
      ["c", "d", 19, 8, 3, { m: 1 }],
      ["e", "a", 32, 30, 15, 12],
      ["e", "b", 27, 25, 5, 3, -20, { flat: 1 }],
      ["e", "c", 25, 31, 4.6, 6, -18, { m: 1, front: 1 }],
      ["e", "b", 23.8, 28.6, 1.4, 2, -18, { m: 1, flat: 1, nosh: 1, front: 1 }],
      ["mouth", 32, 38, 3, "o"],
    ],
  };

  /* ---- #002 Saplink: the acorn cracked open and a sapling grew into its tail (Grass) ---- */
  SP.saplink = {
    pal: { a: "#c07a44", b: "#f6e0b4", c: "#7a4e2c", d: "#5cb84c", e: "#3e8a3a", g: "#5a361c" },
    s: [
      ["q", "g", 42, 52, 60, 40, 52, 14, 2.6, 1.6],
      ["c", "d", 52, 15, 6.5], ["c", "d", 58, 26, 5.5], ["c", "e", 47, 24, 4.5], ["c", "d", 56, 37, 4.5],
      ["e", "a", 32, 46, 13, 13],
      ["e", "b", 32, 49, 8, 9, { flat: 1 }],
      ["e", "a", 25, 58, 6, 3, { m: 1 }],
      ["l", "a", 22, 42, 18, 50, 3, 2.5, { m: 1 }],
      ["p", "a", [20, 22, 16, 8, 27, 16], { m: 1 }],
      ["p", "b", [20, 19, 18, 12, 24, 17], { m: 1, flat: 1, front: 1 }],
      ["c", "a", 32, 27, 12],
      ["p", "c", [19.5, 22, 22, 13, 28, 11, 32, 16, 36, 11, 42, 13, 44.5, 22, 32, 20], { pat: "stripes", alt: "g", per: 4, wid: 1, ang: 45 }],
      ["l", "e", 32, 14, 32, 6, 1.2, 1],
      ["e", "d", 27, 6, 5, 2.6, -25], ["e", "d", 37, 6, 5, 2.6, 25],
      ["eye", 27, 28, 3.2, "round", { m: 1 }],
      ["mouth", 32, 34, 4, "cat"],
      ["blush", 24, 33, { m: 1 }],
    ],
  };
  /* ---- #003 Committree: a committed old guardian with a whole tree on its back (Grass/Ground) ---- */
  SP.committree = {
    pal: { a: "#a8703e", b: "#e8cfa0", c: "#6a4426", d: "#4caa48", e: "#2e7a36", g: "#4a2e18", h: "#8a6a4a" },
    s: [
      ["c", "d", 15, 17, 11], ["c", "d", 49, 17, 11], ["c", "e", 32, 9, 12], ["c", "d", 23, 7, 8], ["c", "d", 42, 7, 8],
      ["l", "g", 32, 30, 32, 8, 3, 2.4],
      ["p", "h", [14, 62, 18, 54, 24, 56, 20, 62], { m: 1 }],
      ["e", "a", 32, 44, 18, 16, { pat: "stripes", alt: "c", per: 6, wid: 1, ang: 90 }],
      ["e", "b", 32, 48, 10, 10, { flat: 1 }],
      ["l", "a", 17, 38, 9, 52, 5, 4, { m: 1 }],
      ["c", "a", 9, 54, 4.5, { m: 1 }],
      ["r", "h", 18, 54, 9, 8, 3, { m: 1 }],
      ["c", "a", 32, 25, 11],
      ["p", "c", [21, 22, 22, 15, 28, 13, 32, 17, 36, 13, 42, 15, 43, 22, 32, 20], { pat: "stripes", alt: "g", per: 4, wid: 1, ang: 45 }],
      ["eye", 27.5, 26.5, 2.8, "angry", { m: 1 }],
      ["mouth", 32, 32, 4, "line"],
    ],
  };
  /* ---- #005 Sizzlehog: the bacon stripes got crispier and the tusks came in (Fire) ---- */
  SP.sizzlehog = {
    pal: { a: "#f09aa6", c: "#c8402e", f: "#f87830", g: "#f8d848", h: "#e86a84", k: "#6a2e30", w: "#fff8e8" },
    s: [
      ["q", "f", 46, 46, 60, 42, 55, 28, 3.6, 1.6], ["p", "g", [52, 31, 58, 20, 59, 32]],
      ["p", "f", [16, 40, 20, 26, 26, 34, 30, 22, 36, 32, 42, 22, 46, 36, 50, 28, 50, 44]],
      ["p", "g", [24, 38, 27, 30, 31, 36, 36, 28, 40, 38], { flat: 1 }],
      ["r", "a", 18, 48, 7, 11, 2, { m: 1 }],
      ["r", "k", 18, 56, 7, 3, 1, { m: 1, flat: 1 }],
      ["e", "a", 32, 45, 18, 11],
      ["e", "c", 32, 39, 15, 5, { flat: 1, pat: "stripes", alt: "a", per: 4, wid: 2, ang: 12 }],
      ["p", "a", [21, 26, 15, 15, 27, 21], { m: 1 }],
      ["c", "a", 32, 31, 12],
      ["e", "h", 32, 36, 6.5, 4.2, { front: 1 }],
      ["dot", "k", 30, 36, { m: 1, front: 1 }],
      ["p", "w", [24.5, 37, 23, 31, 27, 36], { m: 1, front: 1 }],
      ["eye", 26.5, 30, 2.8, "angry", { m: 1 }],
      ["mouth", 32, 40.5, 3, "smile"],
    ],
  };
  /* ---- #006 Searhog: a bacon-belt champion wrestler with a mane of fire (Fire/Fighting) ---- */
  SP.searhog = {
    pal: { a: "#e8909c", b: "#f8c8cc", c: "#c8402e", f: "#f87830", g: "#f8d848", h: "#e06a80", k: "#3a2030", w: "#fff8e8", y: "#f0c030" },
    s: [
      ["p", "f", [12, 34, 14, 14, 22, 22, 26, 6, 32, 16, 38, 6, 42, 22, 50, 14, 52, 34, 32, 30]],
      ["p", "g", [20, 30, 24, 18, 29, 26, 32, 14, 35, 26, 40, 18, 44, 30], { flat: 1 }],
      ["l", "a", 25, 50, 22, 60, 5, 4.5, { m: 1 }],
      ["e", "k", 22, 61, 6, 2.6, { m: 1 }],
      ["e", "a", 32, 40, 16, 16],
      ["e", "b", 32, 42, 9, 10, { flat: 1 }],
      ["r", "k", 16, 46, 32, 6, 1, { flat: 1 }],
      ["r", "y", 28, 45, 8, 8, 2, { flat: 1 }],
      ["l", "a", 18, 32, 9, 44, 5.5, 4.5, { m: 1 }],
      ["c", "c", 8, 46, 6, { m: 1 }],
      ["p", "a", [22, 18, 17, 8, 28, 14], { m: 1 }],
      ["c", "a", 32, 24, 11],
      ["e", "h", 32, 29, 6, 4, { front: 1 }],
      ["dot", "k", 30, 29, { m: 1, front: 1 }],
      ["p", "w", [25, 30, 22, 21, 28, 28], { m: 1, front: 1 }],
      ["eye", 27, 23, 2.6, "angry", { m: 1 }],
      ["mouth", 32, 33.5, 4, "smile"],
    ],
  };
  /* ---- #008 Raverfin: the onesie is starting to become real fins, and it glows at night (Water) ---- */
  SP.raverfin = {
    pal: { a: "#3f7fd8", b: "#eef4fa", c: "#f4cc98", d: "#ffffff", e: "#28509c", f: "#5cf0e0", g: "#f06ad8" },
    s: [
      ["p", "a", [40, 50, 61, 34, 60, 60, 48, 56]],
      ["l", "f", 50, 48, 58, 40, 1, 1, { flat: 1 }],
      ["e", "a", 32, 46, 14, 12],
      ["e", "b", 32, 49, 8, 8, { flat: 1 }],
      ["l", "f", 20, 44, 26, 38, 1, 1, { flat: 1, m: 1 }],
      ["e", "a", 25, 58, 6, 3, { m: 1 }],
      ["p", "a", [19, 40, 6, 48, 9, 52, 21, 49], { m: 1 }],
      ["c", "a", 32, 27, 14],
      ["e", "c", 32, 31, 9.5, 7.5, { front: 1 }],
      ["p", "d", [22.5, 25, 24.5, 29, 26.5, 24.5], { m: 1, flat: 1, front: 1 }],
      ["p", "d", [26.5, 24, 28.5, 28, 30.5, 23.6], { m: 1, flat: 1, front: 1 }],
      ["p", "e", [27, 15, 33, 0, 39, 15]],
      ["l", "g", 21, 19, 25, 15, 1.1, 1.1, { m: 1, flat: 1 }],
      ["eye", 28.5, 32, 2.6, "angry", { m: 1 }],
      ["mouth", 32, 36, 3, "fang"],
    ],
  };
  /* ---- #009 Ravershark: the full shark, neon stripes and all. The party never stops (Water/Dark) ---- */
  SP.ravershark = {
    pal: { a: "#2c5cb8", b: "#e8f0f8", d: "#ffffff", e: "#1a3a80", f: "#4cf0e0", g: "#f05ad0", k: "#2a1030" },
    s: [
      ["p", "a", [38, 50, 62, 28, 60, 62, 46, 58]],
      ["p", "e", [27, 14, 34, -2, 41, 14]],
      ["l", "a", 25, 50, 22, 60, 5, 4.5, { m: 1 }],
      ["e", "e", 22, 61, 6, 2.6, { m: 1 }],
      ["e", "a", 32, 38, 17, 19],
      ["e", "b", 32, 44, 10, 12, { flat: 1 }],
      ["l", "f", 17, 40, 24, 30, 1.2, 1.2, { m: 1, flat: 1 }],
      ["l", "g", 18, 46, 25, 36, 1.2, 1.2, { m: 1, flat: 1 }],
      ["p", "a", [16, 36, 1, 44, 4, 50, 18, 47], { m: 1 }],
      ["p", "k", [20, 30, 32, 37, 44, 30, 32, 33], { front: 1 }],
      ["p", "d", [21, 30, 23, 33.6, 25, 31.5, 27, 35, 29, 32.6, 31, 36, 33, 32.6, 35, 35, 37, 31.5, 39, 33.6, 41, 30], { flat: 1, front: 1 }],
      ["eye", 25, 23, 2.8, "angry", { m: 1 }],
    ],
  };
  /* ---- #010 Coocall: a pigeon that coos on every call, right when you’re talking (Normal/Flying) ---- */
  SP.coocall = {
    pal: { a: "#9aa8c8", b: "#e0e6f0", c: "#5ac8a0", d: "#a070d0", e: "#f0a040", k: "#5a6280" },
    s: [
      ["p", "k", [40, 44, 56, 50, 54, 54, 40, 52]],
      ["l", "e", 28, 52, 27, 58, 1.2, 1, { m: 1 }],
      ["e", "a", 32, 44, 13, 11],
      ["e", "b", 32, 47, 8, 7, { flat: 1 }],
      ["e", "k", 20, 44, 5, 9, 20, { m: 1 }],
      ["e", "c", 32, 34, 9, 3.5, { flat: 1, pat: "stripes", alt: "d", per: 4, wid: 2, ang: 0 }],
      ["c", "a", 32, 25, 10],
      ["p", "e", [29, 28, 32, 34, 35, 28], { front: 1 }],
      ["eye", 26.5, 24, 2.6, "round", "#e05030", { m: 1 }],
    ],
  };
  /* ---- #011 Hootcall: stays up all night in the call. Its eyes never close (Normal/Flying) ---- */
  SP.hootcall = {
    pal: { a: "#a07850", b: "#f0dcb8", c: "#6a4a30", e: "#f0a040", k: "#4a3020" },
    s: [
      ["l", "e", 27, 53, 26, 59, 1.5, 1.2, { m: 1 }],
      ["e", "a", 32, 42, 15, 15],
      ["e", "b", 32, 46, 9, 9, { flat: 1, pat: "stripes", alt: "a", per: 4, wid: 1, ang: 0 }],
      ["e", "c", 18, 44, 6, 12, 15, { m: 1 }],
      ["p", "a", [20, 20, 18, 8, 27, 16], { m: 1 }],
      ["c", "a", 32, 25, 13],
      ["c", "b", 26, 25, 6.5, { m: 1, flat: 1, front: 1 }],
      ["p", "e", [30, 29, 32, 34, 34, 29], { front: 1 }],
      ["eye", 26, 25, 4, "round", "#f0b020", { m: 1 }],
    ],
  };
  /* ---- #012 Megaphowl: its chest is a speaker and its beak is a megaphone. Ends every call with a mic drop (Normal/Flying) ---- */
  SP.megaphowl = {
    pal: { a: "#8a6440", b: "#f0dcb8", c: "#5a3e26", e: "#f0a040", k: "#2a2a30", m: "#c0c8d8" },
    s: [
      ["e", "c", 12, 36, 9, 20, -30, { m: 1, pat: "stripes", alt: "a", per: 5, wid: 2, ang: 60 }],
      ["l", "e", 26, 55, 24, 61, 2, 1.6, { m: 1 }],
      ["e", "a", 32, 42, 16, 16],
      ["c", "k", 32, 46, 8.5, { flat: 1 }],
      ["c", "m", 32, 46, 6.5, { flat: 1, pat: "dots", alt: "k", per: 3, wid: 1.3, dens: 1 }],
      ["p", "a", [19, 18, 15, 4, 26, 13], { m: 1 }],
      ["c", "a", 32, 23, 13],
      ["c", "b", 26, 23, 6.5, { m: 1, flat: 1, front: 1 }],
      ["p", "e", [29, 27, 26, 36, 38, 36, 35, 27], { front: 1 }],
      ["e", "k", 32, 35, 6, 1.6, { flat: 1, front: 1 }],
      ["eye", 26, 22, 3.8, "angry", "#f0b020", { m: 1 }],
    ],
  };
  /* ---- #013 Hellocat: “Hello?” It says it to everyone, mostly to see who answers (Normal) ---- */
  SP.hellocat = {
    pal: { a: "#f4f2ee", b: "#a8a4a0", c: "#f8a0a8", k: "#5a5660" },
    s: [
      ["q", "b", 42, 52, 58, 50, 54, 34, 2.6, 2.2],
      ["e", "a", 32, 49, 11, 9],
      ["e", "a", 26, 58, 4.5, 3, { m: 1 }],
      ["p", "a", [16, 30, 15, 12, 28, 22], { m: 1 }],
      ["p", "c", [18, 26, 17.5, 16, 25, 22], { m: 1, flat: 1, front: 1 }],
      ["e", "a", 32, 32, 16, 13],
      ["e", "b", 42, 26, 6, 5, { flat: 1 }],
      ["e", "c", 32, 35, 2.4, 1.6, { front: 1, flat: 1 }],
      ["eye", 25, 30, 3.2, "round", "#4a8a30", { m: 1 }],
      ["mouth", 32, 38.5, 4, "o"],
    ],
  };
  /* ---- #014 Hellynx: picks up every call on the first ring. “Hello? HELLO?” (Normal) ---- */
  SP.hellynx = {
    pal: { a: "#e8e2d8", b: "#9a8c80", c: "#f8a0a8", k: "#3a3434" },
    s: [
      ["q", "b", 44, 50, 60, 44, 56, 30, 3, 1.8],
      ["l", "a", 26, 48, 24, 60, 4.5, 4, { m: 1 }],
      ["e", "a", 32, 46, 13, 11, { pat: "spots", alt: "b", per: 6, wid: 1.6, dens: 0.7 }],
      ["p", "a", [16, 26, 13, 4, 27, 18], { m: 1 }],
      ["l", "k", 14, 6, 13, 0, 1, 0.5, { m: 1 }],
      ["p", "c", [17.5, 22, 15.5, 10, 24, 18], { m: 1, flat: 1, front: 1 }],
      ["e", "a", 32, 27, 15, 12],
      ["p", "a", [17, 30, 10, 36, 19, 35], { m: 1 }],
      ["e", "c", 32, 31, 2.4, 1.6, { front: 1, flat: 1 }],
      ["eye", 25.5, 25, 3, "angry", "#3a9a50", { m: 1 }],
      ["mouth", 32, 34, 4, "o"],
    ],
  };
  /* ---- #015 Beaglet: a beagle pup in a blue hoodie, like the BeagleSMP owner (Normal) ---- */
  SP.beaglet = {
    pal: { a: "#ffffff", b: "#d8883a", c: "#3a3030", h: "#2e4a9a", e: "#e86070" },
    s: [
      ["q", "b", 42, 50, 54, 46, 52, 36, 2, 1.6],
      ["e", "h", 32, 48, 12, 10],
      ["r", "h", 26, 50, 12, 4, 1, { flat: 1 }],
      ["e", "a", 26, 58, 4.5, 3, { m: 1 }],
      ["l", "h", 22, 46, 20, 52, 3, 2.5, { m: 1 }],
      ["e", "b", 19, 30, 5, 10, 15, { m: 1 }],
      ["c", "b", 32, 29, 12],
      ["e", "a", 32, 33, 6, 8, { flat: 1, front: 1 }],
      ["e", "c", 32, 31.5, 2.6, 1.8, { front: 1 }],
      ["eye", 26, 27, 3, "round", { m: 1 }],
      ["mouth", 32, 35, 3, "w"],
      ["blush", 23, 32, { m: 1 }],
    ],
  };
  /* ---- #016 Beaglord: the BeagleSMP guardian. GG every time, win or lose (Normal) ---- */
  SP.beaglord = {
    pal: { a: "#ffffff", b: "#c8782e", c: "#2a2424", h: "#263f88", d: "#f0c040" },
    s: [
      ["q", "b", 44, 48, 58, 44, 56, 30, 2.6, 2],
      ["l", "h", 26, 48, 24, 60, 5, 4.5, { m: 1 }],
      ["e", "c", 23, 61, 5.5, 2.6, { m: 1 }],
      ["e", "h", 32, 43, 15, 14],
      ["p", "h", [17, 30, 32, 40, 47, 30, 44, 22, 20, 22], { soft: 1 }],
      ["r", "d", 30, 42, 4, 10, 1, { flat: 1 }],
      ["l", "h", 19, 38, 13, 50, 4.5, 4, { m: 1 }],
      ["c", "a", 13, 51, 3.6, { m: 1 }],
      ["e", "b", 18, 24, 5, 11, 12, { m: 1 }],
      ["c", "b", 32, 22, 12],
      ["e", "a", 32, 27, 6.5, 8, { flat: 1, front: 1 }],
      ["e", "c", 32, 25, 2.8, 2, { front: 1 }],
      ["eye", 26.5, 20, 2.8, "angry", { m: 1 }],
      ["mouth", 32, 29, 3, "w"],
    ],
  };
  /* ---- #017 Loadpillar: each segment fills in like a loading bar. It’s never quite at 100% (Bug) ---- */
  SP.loadpillar = {
    pal: { a: "#78d060", b: "#d8f0c8", c: "#3a6a30", d: "#f0d040", e: "#f06060" },
    s: [
      ["c", "b", 12, 50, 6.5], ["c", "a", 21, 49, 7], ["c", "a", 31, 47, 7.5],
      ["c", "a", 43, 38, 11],
      ["l", "c", 39, 28, 35, 18, 1, 0.8], ["l", "c", 47, 28, 51, 18, 1, 0.8],
      ["c", "e", 35, 18, 2], ["c", "d", 51, 18, 2],
      ["e", "c", 12, 57, 1.5, 1.2, { flat: 1 }], ["e", "c", 21, 57, 1.5, 1.2, { flat: 1 }], ["e", "c", 31, 55, 1.5, 1.2, { flat: 1 }],
      ["eye", 39, 37, 2.6, "round"], ["eye", 48, 37, 2.6, "round"],
      ["mouth", 43.5, 43, 3, "smile"],
    ],
  };
  /* ---- #018 Bufferpod: a cocoon that spins like a loading wheel while it thinks (Bug) ---- */
  SP.bufferpod = {
    pal: { a: "#8a9ab8", b: "#c8d4e8", c: "#4a5470", d: "#f0f0f8" },
    s: [
      ["l", "c", 32, 4, 32, 16, 0.8, 0.8],
      ["e", "a", 32, 36, 13, 21],
      ["e", "d", 32, 30, 9, 9, { flat: 1 }],
      ["c", "c", 32, 30, 7, { flat: 1, pat: "stripes", alt: "d", per: 5, wid: 2.5, ang: 45 }],
      ["c", "b", 32, 30, 3.2, { flat: 1 }],
      ["eye", 27, 45, 2.4, "sleepy", { m: 1 }],
    ],
  };
  /* ---- #019 Bufferfly: its wings show a spinning wheel that hypnotizes whoever looks too long (Bug/Psychic) ---- */
  SP.bufferfly = {
    pal: { a: "#9a6ae0", b: "#5ac8f0", c: "#3a2a60", d: "#f8f8ff", e: "#f070c0" },
    s: [
      ["e", "a", 18, 24, 14, 12, -25, { m: 1 }],
      ["e", "b", 20, 44, 10, 8, 25, { m: 1 }],
      ["c", "c", 16, 23, 6, { m: 1, flat: 1 }],
      ["c", "d", 16, 23, 4.2, { m: 1, flat: 1, pat: "stripes", alt: "c", per: 4, wid: 2, ang: 45 }],
      ["c", "e", 20, 45, 3, { m: 1, flat: 1 }],
      ["e", "c", 32, 38, 4.5, 13],
      ["c", "c", 32, 22, 6],
      ["l", "c", 30, 17, 24, 6, 0.8, 0.6, { m: 1 }],
      ["c", "e", 24, 6, 1.8, { m: 1 }],
      ["eye", 29.6, 22, 2, "round", "#f070c0", { m: 1 }],
    ],
  };
  /* ---- Vanillape: a vanilla-colored gorilla that hangs around the cafe with a latte (Fighting) ---- */
  SP.vanillape = {
    pal: { a: "#f2e6c8", b: "#d8c4a0", c: "#3a2a20", d: "#ffffff", e: "#8a5a3a", f: "#c8b088" },
    s: [
      ["l", "a", 18, 38, 12, 54, 6, 5, { m: 1 }],
      ["e", "a", 32, 44, 15, 13],
      ["e", "b", 32, 47, 9, 8, { flat: 1, front: 1 }],
      ["e", "a", 24, 58, 6, 4, { m: 1 }],
      ["c", "a", 32, 24, 13],
      ["e", "a", 20, 22, 4, 5, { m: 1 }],
      ["e", "b", 20, 22, 2, 3, { m: 1, flat: 1 }],
      ["e", "f", 32, 28, 8, 6, { front: 1 }],
      ["e", "c", 32, 17, 7, 2, { front: 1, flat: 1 }],
      ["eye", 27, 22, 2.8, "round", { m: 1 }],
      ["mouth", 32, 30, 3, "smile"],
      ["r", "d", 44, 42, 8, 9, 1, { front: 1 }],
      ["r", "e", 44, 42, 8, 3, 1, { front: 1, flat: 1 }],
      ["l", "a", 42, 46, 46, 44, 3, 3, { front: 1 }],
    ],
  };
  /* ---- Gorillatte: the barista gorilla. One hand makes Mocha Chillas, the other wins fights (Fighting) ---- */
  SP.gorillatte = {
    pal: { a: "#efe0bc", b: "#d4bd92", c: "#3a2a20", d: "#ffffff", e: "#5a3a24", g: "#7a4a2a", h: "#f8f8f0" },
    s: [
      ["l", "a", 14, 32, 8, 54, 8, 7, { m: 1 }],
      ["e", "a", 32, 42, 18, 16],
      ["r", "g", 22, 36, 20, 24, 3, { front: 1 }],
      ["r", "h", 26, 38, 12, 6, 1, { front: 1, flat: 1 }],
      ["e", "a", 23, 58, 7, 4, { m: 1 }],
      ["c", "a", 32, 20, 12],
      ["e", "b", 32, 24, 8, 6, { front: 1 }],
      ["e", "c", 32, 13, 8, 2, { front: 1, flat: 1 }],
      ["eye", 27, 18, 2.6, "angry", { m: 1 }],
      ["mouth", 32, 26, 3, "grin"],
      ["r", "d", 2, 44, 9, 11, 1],
      ["r", "e", 2, 44, 9, 4, 1, { flat: 1 }],
    ],
  };
  /* ---- Stumpling: a little tree stump from StumSMP with a sprout on top. It acts like it owns the place (Grass/Ground) ---- */
  SP.stumpling = {
    pal: { a: "#a8784a", b: "#e8c890", c: "#7a5030", d: "#5aaa48", e: "#3a2a1a", g: "#c89a64" },
    s: [
      ["e", "c", 32, 56, 18, 5, { flat: 1 }],
      ["l", "c", 18, 52, 12, 60, 3, 2, { m: 1 }],
      ["r", "a", 17, 26, 30, 30, 4],
      ["r", "g", 17, 26, 30, 30, 4, { pat: "stripes", alt: "c", per: 6, wid: 1, ang: 90, front: 1 }],
      ["e", "b", 32, 26, 15, 5, { flat: 1 }],
      ["e", "g", 32, 26, 9, 3, { flat: 1, pat: "stripes", alt: "c", per: 3, wid: 1, ang: 0 }],
      ["l", "d", 32, 22, 34, 12, 1.5, 1],
      ["e", "d", 38, 12, 6, 3, 20],
      ["e", "d", 28, 14, 5, 2.5, -20],
      ["eye", 26, 38, 3, "angry", { m: 1 }],
      ["mouth", 32, 46, 3, "grin"],
    ],
  };
  /* ---- Snipsprout: a sprout with two scissor leaves. It's practicing for something big (Grass) ---- */
  SP.snipsprout = {
    pal: { a: "#7ac858", b: "#4a9a3a", c: "#c8ccd4", d: "#8a8e98", e: "#a86a3a" },
    s: [
      ["e", "e", 32, 58, 10, 3, { flat: 1 }],
      ["l", "b", 26, 54, 24, 60, 2.5, 2, { m: 1 }],
      ["e", "a", 32, 44, 12, 12],
      ["l", "b", 32, 33, 32, 22, 2, 1.5],
      ["e", "c", 24, 16, 9, 3, 30],
      ["e", "c", 40, 16, 9, 3, -30],
      ["e", "d", 24, 17, 6, 1.2, 30, { flat: 1 }],
      ["e", "d", 40, 17, 6, 1.2, -30, { flat: 1 }],
      ["c", "d", 32, 22, 2.5],
      ["eye", 27, 42, 3, "round", { m: 1 }],
      ["mouth", 32, 49, 2.5, "smile"],
      ["blush", 23, 47, { m: 1 }],
    ],
  };
  /* ---- Wacklet: it crawled out of the old WAC ruins. It's kind of terrible, and it knows it (Poison) ---- */
  SP.wacklet = {
    pal: { a: "#9a5ac8", b: "#c88ae8", c: "#5a2a7a", d: "#88e858", e: "#2a1a3a" },
    s: [
      ["e", "a", 32, 46, 18, 13],
      ["e", "b", 32, 40, 12, 6, { flat: 1, front: 1 }],
      ["e", "a", 18, 56, 5, 4], ["e", "a", 32, 58, 5, 4], ["e", "a", 46, 56, 5, 4],
      ["c", "d", 22, 38, 2], ["c", "d", 44, 52, 2.5], ["c", "d", 36, 34, 1.5],
      ["p", "c", [22, 33, 26, 25, 30, 33]],
      ["p", "c", [34, 33, 38, 25, 42, 33]],
      ["eye", 26, 44, 3.4, "angry", { m: 1 }],
      ["mouth", 32, 51, 4, "fang"],
    ],
  };
  /* ---- Lagcoon: a raccoon with a loading-ring tail. It steals your connection (Dark/Electric) ---- */
  SP.lagcoon = {
    pal: { a: "#7a7a8a", b: "#d8d8e0", c: "#2a2a34", d: "#58c8f8", e: "#3a3a48" },
    s: [
      ["e", "a", 48, 46, 9, 9, { pat: "dots", alt: "d", per: 5, wid: 1.5 }],
      ["c", "c", 48, 46, 4],
      ["e", "a", 30, 46, 12, 10],
      ["e", "b", 30, 49, 7, 6, { flat: 1, front: 1 }],
      ["e", "a", 24, 56, 4, 3, { m: 1 }],
      ["c", "a", 30, 28, 11],
      ["p", "a", [21, 22, 20, 12, 27, 19], { m: 1 }],
      ["e", "c", 30, 27, 10, 3.5, { front: 1 }],
      ["e", "b", 30, 32, 5, 3.5, { front: 1, flat: 1 }],
      ["c", "c", 30, 31, 1.5, { front: 1 }],
      ["eye", 25.5, 27, 2.6, "round", { m: 1 }],
      ["mouth", 30, 35, 2.5, "cat"],
    ],
  };
  /* ---- Spoonless: a spoon with no handle, made by Utensils Minus. Available in 17 states (Steel/Psychic) ---- */
  SP.spoonless = {
    pal: { a: "#c8ccd4", b: "#ffffff", c: "#8a8e98", d: "#c858e8", e: "#5a5e68" },
    s: [
      ["e", "d", 32, 58, 11, 2.5, { flat: 1 }],
      ["e", "a", 32, 34, 16, 20],
      ["e", "b", 26, 26, 6, 8, -20, { flat: 1 }],
      ["e", "c", 32, 40, 11, 12, { flat: 1, front: 1 }],
      ["e", "a", 32, 38, 10, 11, { front: 1 }],
      ["c", "d", 20, 14, 2], ["c", "d", 44, 14, 2], ["c", "d", 32, 9, 2],
      ["eye", 26, 34, 3.2, "round", { m: 1 }],
      ["mouth", 32, 42, 3, "o"],
    ],
  };
  /* ---- Forkless: a fork with no handle. It bends spoons with its mind, which is easy (Steel/Psychic) ---- */
  SP.forkless = {
    pal: { a: "#b8bcc8", b: "#ffffff", c: "#7a7e8a", d: "#c858e8", e: "#e8d8f8" },
    s: [
      ["c", "d", 32, 32, 26, { flat: 1 }],
      ["c", "e", 32, 32, 23, { flat: 1 }],
      ["r", "a", 17, 6, 5, 22, 2], ["r", "a", 25, 4, 5, 24, 2], ["r", "a", 34, 4, 5, 24, 2], ["r", "a", 42, 6, 5, 22, 2],
      ["e", "a", 32, 38, 18, 15],
      ["e", "b", 25, 32, 6, 5, { flat: 1 }],
      ["eye", 26, 38, 3, "angry", { m: 1 }],
      ["mouth", 32, 46, 3, "line"],
    ],
  };
  /* ---- Lakelet: it flops around the shores of Lake Michigan and gets nothing done. Its time will come (Water) ---- */
  SP.lakelet = {
    pal: { a: "#68a8e8", b: "#d8ecf8", c: "#3a6aa8", d: "#f8d838", e: "#a8c8e8" },
    s: [
      ["e", "e", 32, 58, 20, 3, { flat: 1 }],
      ["p", "c", [46, 40, 58, 30, 58, 52]],
      ["e", "a", 30, 42, 18, 12],
      ["e", "b", 28, 47, 12, 6, { flat: 1, front: 1 }],
      ["p", "c", [26, 31, 32, 24, 36, 32]],
      ["e", "c", 30, 54, 5, 3, 30],
      ["eye", 20, 39, 4, "round"],
      ["mouth", 13, 45, 3, "o"],
      ["c", "d", 22, 28, 1.5],
    ],
  };
  /* ---- Mantide: a little manta that glides just under the water. "Takes ones to knows ones" (Water/Flying) ---- */
  SP.mantide = {
    pal: { a: "#3a5a8a", b: "#e8f0f8", c: "#2a3a5a", d: "#68c8f8" },
    s: [
      ["l", "c", 32, 46, 32, 62, 2, 1],
      ["p", "a", [32, 24, 4, 40, 18, 46, 32, 50, 46, 46, 60, 40]],
      ["e", "a", 32, 38, 12, 10],
      ["e", "b", 32, 42, 8, 5, { flat: 1, front: 1 }],
      ["e", "c", 24, 26, 3, 6, 30], ["e", "c", 40, 26, 3, 6, -30],
      ["c", "d", 14, 41, 1.5], ["c", "d", 50, 41, 1.5],
      ["eye", 27, 35, 2.8, "round", { m: 1 }],
      ["mouth", 32, 43, 2.5, "smile"],
    ],
  };
  /* ---- Mantarray: the big manta. Mantatuber's partner since day one (Water/Flying) ---- */
  SP.mantarray = {
    pal: { a: "#2e4a7a", b: "#e8f0f8", c: "#1e2e4a", d: "#68c8f8", e: "#4a6aa0" },
    s: [
      ["l", "c", 32, 46, 30, 63, 2.5, 1],
      ["p", "a", [32, 16, 0, 36, 10, 46, 32, 52, 54, 46, 64, 36]],
      ["p", "e", [32, 20, 8, 36, 32, 30, 56, 36], { flat: 1 }],
      ["e", "a", 32, 34, 14, 12],
      ["e", "b", 32, 40, 9, 6, { flat: 1, front: 1 }],
      ["e", "c", 22, 20, 3.5, 8, 30], ["e", "c", 42, 20, 3.5, 8, -30],
      ["c", "d", 8, 38, 2], ["c", "d", 56, 38, 2], ["c", "d", 20, 44, 1.5], ["c", "d", 44, 44, 1.5],
      ["eye", 26, 32, 3, "angry", { m: 1 }],
      ["mouth", 32, 41, 3, "smile"],
    ],
  };
  /* ---- Octocall: an octopus holding eight phones, in eight calls at once (Water/Psychic) ---- */
  SP.octocall = {
    pal: { a: "#e87a9a", b: "#f8c8d8", c: "#b84a6a", d: "#2a2a34", e: "#58d8a0" },
    s: [
      ["l", "a", 22, 44, 8, 58, 4, 2.5], ["l", "a", 42, 44, 56, 58, 4, 2.5], ["l", "a", 26, 48, 20, 62, 4, 2.5], ["l", "a", 38, 48, 44, 62, 4, 2.5],
      ["l", "a", 20, 38, 6, 30, 3.5, 2.5], ["l", "a", 44, 38, 58, 30, 3.5, 2.5],
      ["r", "d", 2, 22, 7, 10, 1], ["r", "e", 3, 23, 5, 7, 1, { flat: 1 }], ["r", "d", 55, 22, 7, 10, 1], ["r", "e", 56, 23, 5, 7, 1, { flat: 1 }],
      ["r", "d", 4, 54, 6, 9, 1], ["r", "d", 54, 54, 6, 9, 1],
      ["e", "a", 32, 30, 16, 17],
      ["e", "b", 26, 22, 5, 6, { flat: 1 }],
      ["c", "c", 24, 36, 2, { front: 1 }], ["c", "c", 40, 36, 2, { front: 1 }],
      ["eye", 26, 31, 3.2, "sleepy", { m: 1 }],
      ["mouth", 32, 39, 2.5, "o"],
    ],
  };
  /* ---- Teaturtle: its shell is a pitcher of iced tea. BaconBrother's favorite (Water) ---- */
  SP.teaturtle = {
    pal: { a: "#7ac868", b: "#d8f0c8", c: "#c8843a", d: "#f0e8c8", e: "#e8f4f8", f: "#4a8a3a" },
    s: [
      ["e", "a", 18, 52, 6, 5, { m: 1 }],
      ["c", "a", 12, 36, 8],
      ["e", "c", 36, 40, 18, 14],
      ["r", "e", 24, 22, 24, 22, 4, { flat: 1 }],
      ["r", "c", 25, 28, 22, 15, 3, { flat: 1 }],
      ["r", "e", 26, 30, 5, 5, 1, { flat: 1 }], ["r", "e", 40, 34, 5, 4, 1, { flat: 1 }],
      ["l", "e", 48, 26, 54, 36, 2, 2],
      ["e", "f", 36, 52, 18, 4, { flat: 1 }],
      ["eye", 9, 34, 2.6, "happy"],
      ["mouth", 6, 39, 2, "smile"],
    ],
  };
  /* ---- Voltabby: so fast it leaves lightning stripes in the air (Electric) ---- */
  SP.voltabby = {
    pal: { a: "#f8d040", b: "#fff4c8", c: "#2a2a34", d: "#58c8f8", e: "#c89020" },
    s: [
      ["q", "a", 44, 48, 58, 40, 54, 26, 2.5, 1.5],
      ["p", "d", [50, 24, 58, 18, 54, 26, 60, 24, 52, 32]],
      ["e", "a", 30, 46, 14, 11, { pat: "stripes", alt: "e", per: 5, wid: 1.5, ang: 70 }],
      ["e", "b", 30, 50, 8, 6, { flat: 1, front: 1 }],
      ["l", "a", 22, 50, 20, 60, 3, 2.5, { m: 1 }],
      ["c", "a", 30, 28, 12],
      ["p", "a", [20, 22, 17, 9, 27, 18], { m: 1 }],
      ["p", "c", [20, 18, 19, 12, 24, 17], { m: 1, flat: 1, front: 1 }],
      ["eye", 25, 27, 3, "angry", { m: 1 }],
      ["mouth", 30, 34, 2.5, "cat"],
      ["p", "d", [12, 34, 6, 30, 10, 40, 4, 40]],
    ],
  };
  /* ---- Parkourat: a rat in a headband that practices Parkour Warrior all day. Never takes the stairs (Fighting) ---- */
  SP.parkourat = {
    pal: { a: "#a8a8b8", b: "#f0e8f0", c: "#e86a8a", d: "#e83a3a", e: "#5a5a6a" },
    s: [
      ["q", "c", 40, 50, 56, 52, 58, 38, 1.6, 1],
      ["e", "a", 32, 46, 11, 10],
      ["e", "b", 32, 49, 6, 6, { flat: 1, front: 1 }],
      ["l", "a", 24, 50, 18, 60, 2.5, 2], ["l", "a", 38, 52, 44, 60, 2.5, 2],
      ["l", "a", 22, 42, 14, 36, 2.5, 2, { m: 1 }],
      ["c", "a", 32, 28, 11],
      ["c", "a", 22, 18, 5, { m: 1 }], ["c", "c", 22, 18, 3, { m: 1, flat: 1 }],
      ["r", "d", 21, 21, 22, 4, 1, { front: 1 }],
      ["p", "d", [43, 22, 52, 18, 50, 26]],
      ["eye", 27, 28, 2.8, "angry", { m: 1 }],
      ["mouth", 32, 34, 2.5, "grin"],
      ["c", "c", 32, 32, 1.5, { front: 1 }],
    ],
  };
  /* ---- Freerunner: it clears whole courses without touching the ground (Fighting/Flying) ---- */
  SP.freerunner = {
    pal: { a: "#8a8a9a", b: "#f0e8f0", c: "#e86a8a", d: "#e83a3a", e: "#f8f8f8", f: "#4a4a5a" },
    s: [
      ["p", "e", [20, 34, 2, 22, 8, 40]], ["p", "e", [44, 34, 62, 22, 56, 40]],
      ["q", "c", 42, 50, 58, 54, 62, 40, 1.6, 1],
      ["e", "a", 32, 44, 12, 12],
      ["e", "b", 32, 47, 7, 7, { flat: 1, front: 1 }],
      ["l", "a", 26, 52, 18, 62, 3, 2.5], ["l", "a", 38, 52, 46, 62, 3, 2.5],
      ["c", "a", 32, 24, 11],
      ["p", "a", [24, 18, 18, 6, 28, 14], { m: 1 }],
      ["r", "d", 21, 17, 22, 4, 1, { front: 1 }],
      ["p", "d", [43, 18, 56, 12, 52, 22]], ["p", "d", [43, 20, 58, 20, 52, 26]],
      ["eye", 27, 24, 2.8, "angry", { m: 1 }],
      ["mouth", 32, 30, 2.5, "grin"],
    ],
  };
  /* ---- Kitbox: a little crate that carries a different kit every round. Today it picked a sword (Fighting/Steel) ---- */
  SP.kitbox = {
    pal: { a: "#b8864e", b: "#d8a868", c: "#7a5430", d: "#c8ccd4", e: "#6a4a2a", f: "#3a6ae8" },
    s: [
      ["l", "c", 22, 52, 20, 60, 3, 2.5, { m: 1 }],
      ["r", "a", 14, 22, 36, 32, 3],
      ["r", "b", 14, 22, 36, 4, 2, { flat: 1 }],
      ["r", "c", 14, 34, 36, 2, 0, { flat: 1, front: 1 }],
      ["l", "e", 50, 40, 52, 30, 2, 2],
      ["r", "d", 49, 8, 5, 22, 1],
      ["r", "e", 46, 28, 11, 3, 1],
      ["r", "f", 8, 30, 8, 14, 2],
      ["eye", 26, 30, 3.2, "angry", { m: 1 }],
      ["mouth", 32, 42, 3, "grin"],
    ],
  };
  /* ---- Battlebox: a whole Battle Box arena in one BACemon. Four teams fight inside it (Fighting/Steel) ---- */
  SP.battlebox = {
    pal: { a: "#8a8e98", b: "#c8ccd4", c: "#5a5e68", d: "#e83a3a", e: "#3a6ae8", f: "#7ad83a", g: "#f8d030" },
    s: [
      ["l", "c", 20, 54, 16, 62, 5, 4, { m: 1 }],
      ["l", "a", 10, 30, 4, 46, 5, 4, { m: 1 }],
      ["r", "a", 10, 14, 44, 42, 4],
      ["r", "b", 10, 14, 44, 5, 2, { flat: 1 }],
      ["r", "d", 14, 22, 7, 7, 1, { front: 1 }], ["r", "e", 43, 22, 7, 7, 1, { front: 1 }], ["r", "f", 14, 44, 7, 7, 1, { front: 1 }], ["r", "g", 43, 44, 7, 7, 1, { front: 1 }],
      ["r", "c", 24, 22, 16, 30, 2, { flat: 1, front: 1 }],
      ["eye", 28, 32, 3.2, "angry", { m: 1 }],
      ["mouth", 32, 44, 4, "fang"],
    ],
  };
  /* ---- Slimewall: a giant wall of slime with a hole in it. It barrels toward you until you fit (Poison/Rock) ---- */
  SP.slimewall = {
    pal: { a: "#7ad83a", b: "#b8f088", c: "#4a9a2a", d: "#2a4a1a", e: "#e8f8d8" },
    s: [
      ["r", "a", 4, 8, 56, 52, 4],
      ["r", "b", 4, 8, 56, 6, 3, { flat: 1 }],
      ["r", "d", 20, 30, 14, 20, 2, { cut: 1 }],
      ["c", "b", 12, 18, 3, { flat: 1 }], ["c", "b", 50, 44, 3, { flat: 1 }], ["c", "e", 46, 16, 2, { flat: 1 }],
      ["e", "c", 32, 60, 26, 3, { flat: 1 }],
      ["eye", 44, 26, 3.4, "round"], ["eye", 52, 30, 3, "round"],
      ["mouth", 48, 40, 4, "open"],
    ],
  };
  /* ---- Crownling: born on MCC Island, dreaming of taking the crown (Fairy) ---- */
  SP.crownling = {
    pal: { a: "#f8c8e8", b: "#ffffff", c: "#f8d030", d: "#c890e8", e: "#e870b0" },
    s: [
      ["e", "d", 32, 58, 12, 2.5, { flat: 1 }],
      ["e", "a", 32, 42, 14, 14],
      ["e", "b", 27, 36, 5, 6, { flat: 1 }],
      ["p", "c", [20, 28, 22, 16, 27, 24, 32, 12, 37, 24, 42, 16, 44, 28]],
      ["c", "e", 32, 20, 2, { flat: 1 }],
      ["e", "a", 18, 46, 4, 6, -20], ["e", "a", 46, 46, 4, 6, 20],
      ["eye", 27, 42, 3.2, "happy", { m: 1 }],
      ["mouth", 32, 49, 2.5, "smile"],
      ["blush", 23, 47, { m: 1 }],
    ],
  };
  /* ---- Crownarch: it took the crown. Again. It streams every game and wins most of them (Fairy/Psychic) ---- */
  SP.crownarch = {
    pal: { a: "#e8a8d8", b: "#fff0fa", c: "#f8d030", d: "#8a4ad8", e: "#c84898", f: "#ffffff" },
    s: [
      ["p", "d", [16, 30, 6, 60, 58, 60, 48, 30]],
      ["p", "e", [20, 34, 14, 58, 50, 58, 44, 34], { flat: 1 }],
      ["e", "a", 32, 34, 13, 15],
      ["e", "b", 32, 40, 8, 7, { flat: 1, front: 1 }],
      ["p", "c", [17, 20, 19, 4, 25, 13, 32, 0, 39, 13, 45, 4, 47, 20]],
      ["c", "f", 32, 12, 2, { flat: 1 }],
      ["l", "a", 20, 40, 8, 30, 3, 2], ["l", "a", 44, 40, 54, 26, 3, 2],
      ["p", "f", [54, 26, 50, 20, 58, 20]],
      ["eye", 27, 33, 3, "happy", { m: 1 }],
      ["mouth", 32, 41, 3, "grin"],
    ],
  };
  /* ---- Cubit: a small cube of cobblestone from SkyBlock. Every island started with one (Rock) ---- */
  SP.cubit = {
    pal: { a: "#8a8a8a", b: "#b0b0b0", c: "#5a5a5a", d: "#6a6a6a" },
    s: [
      ["l", "d", 22, 50, 20, 58, 3, 2.5, { m: 1 }],
      ["r", "a", 14, 18, 36, 36, 2],
      ["r", "b", 14, 18, 36, 6, 1, { flat: 1 }],
      ["r", "c", 18, 28, 6, 4, 0, { flat: 1 }], ["r", "b", 36, 40, 6, 4, 0, { flat: 1 }], ["r", "c", 40, 26, 4, 3, 0, { flat: 1 }], ["r", "b", 20, 44, 5, 3, 0, { flat: 1 }],
      ["eye", 26, 34, 3, "round", { m: 1 }],
      ["mouth", 32, 42, 2.5, "line"],
    ],
  };
  /* ---- Tickling: a little alarm clock that counts down to everything. It carries a slate clapper (Electric/Steel) ---- */
  SP.tickling = {
    pal: { a: "#e8c040", b: "#fff8e0", c: "#a88020", d: "#2a2a34", e: "#e83a3a", f: "#c8ccd4" },
    s: [
      ["l", "c", 24, 52, 20, 60, 2.5, 2, { m: 1 }],
      ["c", "f", 20, 16, 6], ["c", "f", 44, 16, 6],
      ["l", "d", 32, 16, 32, 22, 1.5, 1.5],
      ["c", "a", 32, 38, 17],
      ["c", "b", 32, 38, 13, { flat: 1, front: 1 }],
      ["l", "d", 32, 38, 32, 30, 1.2, 1, { front: 1 }], ["l", "e", 32, 38, 38, 42, 1, 1, { front: 1 }],
      ["r", "d", 50, 40, 10, 8, 1], ["r", "b", 50, 40, 10, 3, 0, { pat: "stripes", alt: "d", per: 3, wid: 1.5, ang: 45, flat: 1 }],
      ["eye", 26, 36, 2.6, "round", { m: 1 }],
      ["mouth", 32, 45, 2.5, "smile"],
    ],
  };
  /* ---- Timeclock: a tall electric clock. Read its name backwards (Electric/Steel) ---- */
  SP.timeclock = {
    pal: { a: "#8a6a3a", b: "#fff8e0", c: "#5a4426", d: "#2a2a34", e: "#f8d838", f: "#c8a040" },
    s: [
      ["r", "c", 20, 54, 8, 8, 2], ["r", "c", 36, 54, 8, 8, 2],
      ["r", "a", 16, 10, 32, 46, 5],
      ["r", "f", 16, 10, 32, 4, 2, { flat: 1 }],
      ["c", "b", 32, 26, 12, { front: 1 }],
      ["l", "d", 32, 26, 32, 17, 1.2, 1, { front: 1 }], ["l", "d", 32, 26, 39, 29, 1, 1, { front: 1 }],
      ["r", "d", 24, 42, 16, 10, 2, { front: 1 }], ["l", "e", 32, 44, 32, 52, 1.5, 1, { front: 1 }], ["c", "e", 32, 52, 2.5, { front: 1 }],
      ["p", "e", [6, 20, 14, 26, 10, 28, 16, 36, 4, 28, 8, 26]], ["p", "e", [58, 20, 50, 26, 54, 28, 48, 36, 60, 28, 56, 26]],
      ["eye", 27, 25, 2.4, "angry", { m: 1 }],
    ],
  };
  /* ---- Bulbbrain: a lightbulb in a top hat. It lights up whenever it has an idea (Electric/Psychic) ---- */
  SP.bulbbrain = {
    pal: { a: "#f8f080", b: "#ffffff", c: "#a8a8b0", d: "#22222a", e: "#e83a3a" },
    s: [
      ["l", "d", 26, 52, 24, 60, 2, 1.5, { m: 1 }],
      ["r", "c", 24, 44, 16, 9, 2],
      ["r", "c", 24, 46, 16, 2, 0, { pat: "stripes", alt: "d", per: 3, wid: 1, ang: 0, flat: 1 }],
      ["c", "a", 32, 30, 15],
      ["e", "b", 26, 24, 5, 6, { flat: 1 }],
      ["r", "d", 22, 4, 20, 12, 1],
      ["r", "e", 22, 12, 20, 3, 0, { flat: 1 }],
      ["r", "d", 16, 14, 32, 3, 1],
      ["eye", 27, 31, 2.6, "dot", { m: 1 }],
      ["mouth", 32, 37, 2, "o"],
    ],
  };
  /* ---- Intellibulb: big brain time. It uses its inside voice, even in battle (Electric/Psychic) ---- */
  SP.intellibulb = {
    pal: { a: "#f8f080", b: "#ffffff", c: "#22222a", d: "#e83a3a", e: "#a8a8b0", f: "#f8d838" },
    s: [
      ["r", "c", 20, 40, 24, 20, 3],
      ["p", "b", [28, 40, 32, 48, 36, 40]], ["l", "d", 32, 44, 32, 52, 1.5, 1.5, { front: 1 }],
      ["l", "c", 18, 46, 8, 56, 3, 2.5], ["l", "c", 46, 46, 56, 34, 3, 2.5],
      ["c", "f", 58, 30, 4, { flat: 1 }],
      ["c", "a", 32, 24, 14],
      ["e", "b", 26, 18, 5, 6, { flat: 1 }],
      ["r", "e", 26, 36, 12, 5, 1],
      ["r", "c", 22, 0, 20, 10, 1],
      ["r", "d", 22, 7, 20, 2, 0, { flat: 1 }],
      ["r", "c", 15, 9, 34, 3, 1],
      ["eye", 27, 24, 2.6, "happy", { m: 1 }],
      ["mouth", 32, 31, 2.5, "smile"],
    ],
  };
  /* ---- Bellhopper: a little bellhop bird that carries bags around Home 2 (Normal/Flying) ---- */
  SP.bellhopper = {
    pal: { a: "#e8e0d0", b: "#ffffff", c: "#c83a3a", d: "#f8d038", e: "#f88a30", f: "#8a2a2a" },
    s: [
      ["l", "e", 26, 54, 24, 61, 1.5, 1.5, { m: 1 }],
      ["e", "c", 32, 44, 13, 12],
      ["r", "d", 30, 36, 4, 16, 1, { front: 1, pat: "dots", alt: "f", per: 4, wid: 1 }],
      ["e", "a", 19, 44, 5, 9, 15, { m: 1 }],
      ["c", "a", 32, 24, 11],
      ["p", "e", [30, 27, 34, 27, 32, 32]],
      ["r", "c", 24, 9, 16, 7, 1],
      ["r", "d", 24, 14, 16, 2, 0, { flat: 1 }],
      ["r", "f", 46, 40, 12, 10, 2], ["r", "d", 49, 37, 6, 3, 1],
      ["eye", 28, 22, 2.4, "round", { m: 1 }],
    ],
  };
  /* ---- Spinwash: it lives in the Spin2 Cycle room, washing clothes and working out at once (Electric/Water) ---- */
  SP.spinwash = {
    pal: { a: "#f4f6f8", b: "#c8ccd4", c: "#5ac8f8", d: "#2a2a34", e: "#f8d838", f: "#8ad8f8" },
    s: [
      ["r", "b", 18, 54, 6, 6, 1], ["r", "b", 40, 54, 6, 6, 1],
      ["r", "a", 12, 10, 40, 46, 4],
      ["r", "b", 12, 10, 40, 9, 3, { flat: 1 }],
      ["c", "e", 44, 15, 2.5, { flat: 1 }], ["c", "d", 36, 15, 2, { flat: 1 }],
      ["c", "d", 32, 37, 14, { front: 1 }],
      ["c", "c", 32, 37, 12, { front: 1, pat: "dots", alt: "f", per: 5, wid: 2 }],
      ["p", "e", [2, 26, 10, 32, 6, 34, 12, 42, 0, 34, 4, 32]],
      ["eye", 27, 34, 2.8, "happy", { m: 1 }],
      ["mouth", 32, 42, 2.5, "o"],
    ],
  };
  /* ---- Bombacon: a purple bomb sitting on a plate. It's waiting for something (Electric/Fire) ---- */
  SP.bombacon = {
    pal: { a: "#6a3ab8", b: "#9a6ae8", c: "#e8ecf0", d: "#f8a030", e: "#f8e048", f: "#c84a3a", g: "#a8acb8" },
    s: [
      ["e", "g", 32, 56, 24, 5],
      ["e", "c", 32, 54, 21, 4, { flat: 1 }],
      ["r", "f", 18, 50, 10, 4, 1, { pat: "stripes", alt: "c", per: 3, wid: 1, ang: 0 }],
      ["c", "a", 32, 36, 16],
      ["e", "b", 25, 29, 6, 7, { flat: 1 }],
      ["r", "g", 28, 16, 8, 6, 1],
      ["q", "d", 32, 16, 36, 8, 42, 6, 1.3, 1],
      ["p", "e", [42, 2, 46, 6, 42, 10, 38, 6]],
      ["eye", 27, 36, 3, "sleepy", { m: 1 }],
      ["mouth", 32, 43, 2.5, "line"],
    ],
  };
  /* ---- Kaboombox: it finally found out what it was waiting for. Stand back (Electric/Fire) ---- */
  SP.kaboombox = {
    pal: { a: "#5a2aa8", b: "#8a5ad8", c: "#2a1a4a", d: "#f8a030", e: "#f8e048", f: "#e83a3a" },
    s: [
      ["l", "c", 22, 52, 18, 60, 4, 3, { m: 1 }],
      ["r", "a", 10, 18, 44, 36, 5],
      ["r", "b", 10, 18, 44, 6, 3, { flat: 1 }],
      ["r", "c", 18, 34, 28, 10, 2, { front: 1 }],
      ["r", "e", 20, 36, 24, 6, 1, { front: 1, pat: "stripes", alt: "f", per: 4, wid: 2, ang: 45 }],
      ["q", "d", 32, 18, 26, 8, 20, 4, 2, 1.2],
      ["p", "e", [20, 0, 26, 4, 22, 8, 14, 4]], ["p", "f", [8, 8, 4, 2, 12, 4]], ["p", "d", [52, 10, 60, 6, 56, 14]],
      ["eye", 24, 28, 3, "angry", { m: 1 }],
    ],
  };
  /* ---- Lagbandit: when it's nearby, every call freezes. It wears a mask so nobody can report it (Dark/Electric) ---- */
  SP.lagbandit = {
    pal: { a: "#5a5a6a", b: "#c8c8d0", c: "#1e1e28", d: "#58c8f8", e: "#3a3a48", f: "#8a8a9a" },
    s: [
      ["c", "e", 50, 40, 12, { pat: "dots", alt: "d", per: 6, wid: 2 }],
      ["c", "c", 50, 40, 6],
      ["l", "a", 22, 50, 18, 61, 3, 2.5], ["l", "a", 38, 50, 42, 61, 3, 2.5],
      ["e", "a", 30, 42, 13, 13],
      ["e", "b", 30, 46, 7, 7, { flat: 1, front: 1 }],
      ["l", "a", 20, 38, 10, 46, 3, 2.5],
      ["c", "a", 30, 22, 12],
      ["p", "a", [20, 16, 18, 4, 27, 12], { m: 1 }],
      ["e", "c", 30, 21, 12, 4, { front: 1 }],
      ["p", "c", [40, 20, 52, 14, 50, 24]],
      ["e", "b", 30, 27, 5, 3.5, { front: 1, flat: 1 }],
      ["eye", 25, 21, 2.6, "angry", { m: 1 }],
      ["mouth", 30, 29, 2.5, "fang"],
    ],
  };
  /* ---- Toxiwac: the spirit of We Are Committed. It's toxic to everyone, including itself (Poison/Dark) ---- */
  SP.toxiwac = {
    pal: { a: "#5a2a8a", b: "#8a4ab8", c: "#2a1a3a", d: "#88e858", e: "#c8f8a8" },
    s: [
      ["p", "c", [10, 60, 18, 40, 46, 40, 54, 60]],
      ["e", "a", 32, 42, 17, 15],
      ["e", "b", 32, 36, 11, 7, { flat: 1, front: 1 }],
      ["l", "a", 16, 40, 4, 30, 4, 3], ["l", "a", 48, 40, 60, 30, 4, 3],
      ["c", "d", 4, 28, 3], ["c", "d", 60, 28, 3],
      ["p", "c", [18, 30, 22, 12, 28, 28]], ["p", "c", [36, 28, 42, 12, 46, 30]],
      ["c", "d", 20, 50, 2], ["c", "d", 44, 52, 2.5], ["c", "e", 38, 30, 1.5],
      ["eye", 26, 40, 3.4, "angry", { m: 1 }],
      ["mouth", 32, 49, 4.5, "fang"],
    ],
  };

  /* ---- Everybagel: every topping at once, Bagel approved (Normal) ---- */
  SP.everybagel = {
    pal: { a: "#d8984c", b: "#fff4d8", c: "#2a2020", d: "#a8682c", e: "#9a5ab8", f: "#f8f0e0" },
    s: [
      ["e", "d", 22, 59, 6, 3, { m: 1 }],
      ["l", "a", 15, 42, 8, 31, 3.2, 2.6], ["c", "a", 8, 28, 4.2],
      ["l", "a", 49, 44, 56, 52, 3.2, 2.6],
      ["c", "a", 32, 39, 20],
      ["c", "a", 32, 42, 6.5, { cut: 1 }],
      ["e", "b", 21, 25, 1.2, 2, 20, { flat: 1, nosh: 1 }], ["e", "c", 30, 21, 1, 1, { flat: 1, nosh: 1 }], ["e", "f", 40, 22, 1.6, 1.2, { flat: 1, nosh: 1 }], ["e", "e", 46, 29, 1.6, 1, 30, { flat: 1, nosh: 1 }],
      ["e", "b", 15, 37, 1, 1.8, -20, { flat: 1, nosh: 1 }], ["e", "c", 18, 49, 1, 1, { flat: 1, nosh: 1 }], ["e", "e", 25, 55, 1.6, 1, { flat: 1, nosh: 1 }], ["e", "b", 40, 55, 1.2, 1.8, 40, { flat: 1, nosh: 1 }],
      ["e", "f", 48, 47, 1.6, 1.2, { flat: 1, nosh: 1 }], ["e", "c", 50, 38, 1, 1, { flat: 1, nosh: 1 }], ["e", "b", 35, 27, 1, 1.6, { flat: 1, nosh: 1 }], ["e", "e", 15, 44, 1.4, 1, { flat: 1, nosh: 1 }],
      ["eye", 25, 31, 2.8, "round", { m: 1 }],
      ["mouth", 32, 34.5, 4, "smile"],
    ],
  };
  /* ---- Frostbagel: frosting that never melts, shows up when the call freezes (Ice) ---- */
  SP.frostbagel = {
    pal: { a: "#d8a868", b: "#eaf8ff", c: "#8ad0f0", d: "#a87838", e: "#ffffff", f: "#5aa8d8" },
    s: [
      ["e", "d", 22, 59, 6, 3, { m: 1 }],
      ["c", "a", 32, 40, 19],
      ["p", "b", [13, 37, 17, 27, 25, 22, 39, 22, 47, 27, 51, 37, 49, 42, 45, 38, 42, 46, 38, 39, 33, 47, 29, 39, 24, 46, 21, 38, 16, 43], { flat: 1 }],
      ["c", "a", 32, 42, 6.5, { cut: 1 }],
      ["dot", "f", 23, 29], ["dot", "c", 30, 25], ["dot", "f", 38, 27], ["dot", "c", 44, 31], ["dot", "f", 19, 34], ["dot", "c", 47, 36],
      ["l", "e", 50, 8, 50, 18, 0.9], ["l", "e", 45, 13, 55, 13, 0.9], ["l", "e", 46.5, 9.5, 53.5, 16.5, 0.7], ["l", "e", 53.5, 9.5, 46.5, 16.5, 0.7],
      ["eye", 25, 32, 2.8, "round", "#3a7ab8", { m: 1 }],
      ["mouth", 32, 35.5, 3, "smile"],
      ["blush", 21, 36, { m: 1 }],
    ],
  };
  /* ---- Fakebagel: it pretends to be an item on the ground (Ghost/Dark) ---- */
  SP.fakebagel = {
    pal: { a: "#b88848", b: "#e8d0a0", c: "#3a2a4a", d: "#6a4a8a", e: "#a888d8" },
    s: [
      ["q", "d", 36, 50, 50, 62, 60, 46, 6, 1.2],
      ["q", "e", 40, 52, 50, 58, 56, 48, 2.5, 0.6, { flat: 1 }],
      ["c", "a", 30, 38, 17],
      ["c", "a", 30, 40, 5.5, { cut: 1 }],
      ["e", "b", 21, 27, 1, 1.6, 20, { flat: 1, nosh: 1 }], ["e", "b", 37, 25, 1, 1.6, -20, { flat: 1, nosh: 1 }], ["e", "b", 43, 37, 1, 1.6, 40, { flat: 1, nosh: 1 }], ["e", "b", 16, 41, 1, 1.6, -30, { flat: 1, nosh: 1 }],
      ["eye", 23, 31, 3, "angry", "#a040e0"], ["eye", 37, 31, 3, "angry", "#a040e0"],
      ["mouth", 30, 35, 6, "fang"],
    ],
  };
  /* ---- Harpling: rides on the roof of the Harpy Express, humming the horn (Flying) ---- */
  SP.harpling = {
    pal: { a: "#6a7a8a", b: "#f4ecd8", c: "#f8a030", d: "#4a5a6a", e: "#ffffff", f: "#c83a3a" },
    s: [
      ["e", "c", 26, 58, 4, 2, { m: 1 }],
      ["e", "d", 17, 43, 5, 11, 25, { m: 1 }],
      ["e", "a", 32, 44, 13, 14],
      ["e", "b", 32, 48, 8, 9, { flat: 1 }],
      ["c", "a", 32, 28, 11],
      ["c", "e", 25, 15, 3.6], ["c", "e", 32, 12, 4.2], ["c", "e", 39, 15, 3.6],
      ["p", "c", [28.5, 30, 35.5, 30, 32, 36.5], { front: 1 }],
      ["eye", 27, 27, 2.6, "round", { m: 1 }],
    ],
  };
  /* ---- Harpexpress: half harpy, half locomotive (Flying/Steel) ---- */
  SP.harpexpress = {
    pal: { a: "#3a3e4a", b: "#8a92a2", c: "#c83a3a", d: "#f8d040", e: "#f4f4f4", f: "#1e2028", g: "#c89a40" },
    s: [
      ["p", "a", [30, 34, 5, 20, 2, 30, 8, 34, 3, 40, 12, 42, 9, 48, 24, 46], { m: 1 }],
      ["p", "b", [28, 36, 8, 29, 10, 34, 26, 40], { m: 1, flat: 1 }],
      ["c", "c", 24, 56, 5.5, { m: 1 }], ["c", "g", 24, 56, 2, { m: 1, flat: 1 }],
      ["e", "a", 32, 42, 12, 14],
      ["c", "d", 32, 44, 4.5, { front: 1 }], ["c", "e", 31, 43, 1.5, { front: 1, flat: 1 }],
      ["c", "a", 32, 25, 9],
      ["r", "f", 28, 7, 8, 10, 1], ["r", "g", 27, 7, 10, 2, 0, { flat: 1 }],
      ["c", "e", 38, 4.5, 2.5], ["c", "e", 43, 3.5, 2],
      ["p", "c", [27.5, 29, 36.5, 29, 32, 35], { front: 1 }],
      ["eye", 28, 24, 2.6, "angry", "#c89a40", { m: 1 }],
    ],
  };
  /* ---- Suspectre: something always goes missing on the train, everyone is a suspect (Ghost/Dark) ---- */
  SP.suspectre = {
    pal: { a: "#5a4a7a", b: "#8a7ab8", c: "#2a2232", d: "#c8a060", e: "#e85a8a", f: "#a07840" },
    s: [
      ["p", "a", [14, 34, 50, 34, 52, 58, 45, 53, 39, 59, 32, 53, 25, 59, 19, 53, 12, 58]],
      ["e", "a", 32, 35, 17, 14],
      ["p", "d", [16, 38, 29, 41, 26, 53, 13, 47], { m: 1 }],
      ["l", "a", 47, 41, 55, 47, 3, 2.4],
      ["e", "f", 56, 51, 5, 6], ["r", "c", 53, 45, 6, 2, 1, { flat: 1 }],
      ["e", "c", 32, 22, 17, 3.5],
      ["r", "c", 23, 9, 18, 13, 3],
      ["r", "e", 23, 18, 18, 2.5, 0, { flat: 1 }],
      ["eye", 26, 31, 3, "angry", "#f8f070", { m: 1 }],
      ["mouth", 32, 38, 4, "line"],
    ],
  };
  /* ---- Flurrball: a snowball on a plate at the end of the Harpy Express (Ice) ---- */
  SP.flurrball = {
    pal: { a: "#f4f8ff", b: "#d0e0f4", c: "#ffffff", d: "#5a8ad8" },
    s: [
      ["e", "d", 32, 55, 21, 5.5],
      ["e", "c", 32, 54, 17, 3.6, { flat: 1 }],
      ["c", "a", 22, 44, 6], ["c", "a", 43, 41, 7],
      ["c", "a", 32, 39, 14],
      ["e", "b", 38, 47, 6, 3, { flat: 1 }], ["e", "b", 25, 30, 3, 2, { flat: 1 }],
      ["eye", 27, 37, 2.4, "round", "#3a6ab8", { m: 1 }],
      ["mouth", 32, 42, 3, "cat"],
      ["blush", 23, 41, { m: 1 }],
    ],
  };
  /* ---- Blizzaball: a snowball big enough to stop a train, and it has (Ice) ---- */
  SP.blizzaball = {
    pal: { a: "#eef4ff", b: "#c8d8f0", c: "#8a6040", d: "#7a8090", e: "#9ad0f0", f: "#3a7ab8" },
    s: [
      ["l", "c", 50, 22, 60, 10, 1.6, 1], ["l", "c", 56, 16, 61, 18, 1, 0.8],
      ["c", "a", 14, 42, 9], ["c", "a", 50, 46, 10], ["c", "a", 22, 18, 8],
      ["c", "a", 32, 36, 25],
      ["e", "b", 40, 50, 10, 5, { flat: 1 }], ["e", "b", 18, 30, 4, 3, { flat: 1 }],
      ["e", "d", 44, 24, 4, 3, { flat: 1 }],
      ["p", "e", [18, 56, 20, 63, 22, 56]], ["p", "e", [30, 59, 32, 64, 34, 59]],
      ["eye", 24, 33, 4, "angry", "#3a7ab8"], ["eye", 40, 33, 4, "angry", "#3a7ab8"],
      ["mouth", 32, 43, 9, "line"],
    ],
  };
  /* ---- Idlewisp: joined the call, then went AFK (Ghost) ---- */
  SP.idlewisp = {
    pal: { a: "#c8c0f0", b: "#f4f0ff", c: "#2a2a3a", d: "#7a6ad8", e: "#8a8aa0" },
    s: [
      ["q", "a", 32, 48, 26, 58, 38, 62, 7, 1.5],
      ["c", "a", 32, 38, 13],
      ["e", "b", 28, 33, 5, 4, { flat: 1 }],
      ["q", "c", 18, 36, 32, 18, 46, 36, 1.4, 1.4],
      ["e", "c", 18.5, 38, 2.6, 3.6], ["e", "c", 45.5, 38, 2.6, 3.6],
      ["l", "c", 45, 40, 38, 46, 0.8, 0.8], ["c", "d", 37.5, 46.5, 1.6],
      ["p", "d", [50, 12, 56, 12, 50, 18, 56, 18], { flat: 1 }], ["p", "d", [56, 4, 60, 4, 56, 8, 60, 8], { flat: 1 }],
      ["eye", 27, 38, 2.6, "sleepy", { m: 1 }],
    ],
  };
  /* ---- Afkghast: unmutes, types something in ALL CAPS, goes AFK again (Ghost) ---- */
  SP.afkghast = {
    pal: { a: "#8a7ac8", b: "#c8bcf4", c: "#2a2a3a", d: "#e8e8f0", e: "#5a4a9a", f: "#f8d040" },
    s: [
      ["p", "a", [16, 36, 48, 36, 50, 60, 43, 54, 37, 60, 32, 54, 27, 60, 21, 54, 14, 60]],
      ["c", "a", 32, 32, 16],
      ["e", "b", 27, 26, 6, 5, { flat: 1 }],
      ["q", "c", 15, 30, 32, 10, 49, 30, 1.6, 1.6],
      ["e", "c", 15.5, 32, 3, 4.2], ["e", "c", 48.5, 32, 3, 4.2],
      ["l", "a", 18, 42, 22, 50, 3, 2.5, { m: 1 }],
      ["r", "c", 18, 47, 28, 8, 1], ["r", "d", 19, 48, 26, 6, 0, { flat: 1, pat: "dots", alt: "c", per: 3, wid: 1 }],
      ["r", "f", 40, 4, 16, 8, 2], ["dot", "c", 43, 7], ["dot", "c", 46, 7], ["dot", "c", 49, 7], ["dot", "c", 52, 7],
      ["eye", 26, 32, 3, "sleepy", { m: 1 }],
      ["mouth", 32, 39, 5, "line"],
    ],
  };
  /* ---- Disconnect: THE afker, so AFK it disconnected from the world (Ghost/Dark) ---- */
  SP.disconnect = {
    pal: { a: "#3a2a5a", b: "#6a5a9a", c: "#1a1426", d: "#5ae8f8", e: "#c8c8d8", f: "#8a8aa0" },
    s: [
      ["q", "c", 32, 52, 22, 60, 12, 54, 2, 1.6],
      ["r", "e", 6, 50, 8, 7, 1], ["l", "f", 7, 50, 7, 46, 0.8], ["l", "f", 12, 50, 12, 46, 0.8],
      ["p", "a", [12, 34, 52, 34, 56, 56, 48, 50, 42, 58, 36, 50, 30, 58, 24, 50, 16, 56]],
      ["c", "a", 32, 30, 19],
      ["r", "a", 50, 14, 6, 6], ["r", "b", 56, 24, 4, 4], ["r", "a", 6, 20, 5, 5], ["r", "b", 2, 30, 3, 3], ["r", "a", 52, 42, 5, 5],
      ["e", "b", 26, 22, 7, 5, { flat: 1 }],
      ["r", "c", 20, 26, 24, 8, 2, { flat: 1, front: 1 }],
      ["eye", 26, 30, 3.2, "angry", "#5ae8f8", { m: 1 }],
      ["mouth", 32, 40, 6, "fang"],
    ],
  };
  /* ---- Emperping: rules the coldest servers, its ping is perfect (Ice/Steel) ---- */
  SP.emperping = {
    pal: { a: "#2a3a6a", b: "#f4f8ff", c: "#f8b030", d: "#a8b4c8", e: "#5ae878", f: "#6a7a90" },
    s: [
      ["e", "c", 24, 60, 6, 2.5, { m: 1 }],
      ["e", "a", 17, 42, 5, 14, 15, { m: 1 }],
      ["e", "a", 32, 40, 16, 20],
      ["e", "b", 32, 45, 10, 14, { flat: 1 }],
      ["e", "c", 21, 28, 3, 5, -20, { m: 1, flat: 1 }],
      ["p", "d", [18, 22, 32, 30, 46, 22, 44, 32, 32, 38, 20, 32], { flat: 1 }],
      ["r", "f", 26, 6, 3, 10, 1], ["r", "f", 30.5, 3, 3, 13, 1], ["r", "f", 35, 0, 3, 16, 1],
      ["r", "e", 26, 6, 3, 3, 0, { flat: 1 }], ["r", "e", 30.5, 3, 3, 3, 0, { flat: 1 }], ["r", "e", 35, 0, 3, 3, 0, { flat: 1 }],
      ["e", "c", 32, 27, 4, 2.4, { front: 1 }],
      ["eye", 26, 22, 2.6, "angry", { m: 1 }],
    ],
  };
  /* ---- Vikitten: a kitten in a tiny horned helmet, a Swedish word a day (Ice/Fighting) ---- */
  SP.vikitten = {
    pal: { a: "#f4f4f8", b: "#c8d4e8", c: "#9aa4b8", d: "#f4e0b0", e: "#3a6ad8", f: "#f8d030", g: "#f8a0b0" },
    s: [
      ["q", "a", 42, 52, 56, 52, 54, 38, 3, 2],
      ["e", "a", 32, 49, 11, 9],
      ["e", "a", 26, 58, 4, 2.5, { m: 1 }],
      ["r", "e", 22, 40, 20, 4, 1], ["r", "f", 30, 40, 3, 4, 0, { flat: 1 }],
      ["c", "a", 32, 30, 12],
      ["p", "a", [21, 24, 22, 14, 28, 20], { m: 1 }],
      ["e", "c", 32, 21, 11, 6], ["r", "c", 21, 21, 22, 3, 0],
      ["q", "d", 21, 20, 13, 16, 14, 6, 2.4, 1], ["q", "d", 43, 20, 51, 16, 50, 6, 2.4, 1],
      ["eye", 27, 30, 2.8, "round", "#3a6ad8", { m: 1 }],
      ["mouth", 32, 35, 3, "cat"],
      ["blush", 23.5, 34, { m: 1 }],
    ],
  };
  /* ---- Vikingcat: a Swedish Viking cat, fixes any setting in Debug Mode (Ice/Fighting) ---- */
  SP.vikingcat = {
    pal: { a: "#e8ecf4", b: "#b8c4d8", c: "#8a94a8", d: "#f4e0b0", e: "#2a5ac8", f: "#f8d030", g: "#a8502a" },
    s: [
      ["p", "e", [20, 30, 44, 30, 50, 58, 14, 58]],
      ["e", "a", 26, 58, 5, 3, { m: 1 }],
      ["e", "a", 32, 44, 12, 13],
      ["l", "a", 20, 38, 14, 48, 3.2, 2.8],
      ["c", "e", 48, 44, 10], ["r", "f", 46, 34, 4, 20, 0, { flat: 1 }], ["r", "f", 38, 42, 20, 4, 0, { flat: 1 }], ["c", "c", 48, 44, 10, { flat: 1, cut: 0, back: 1 }],
      ["c", "a", 32, 24, 11],
      ["p", "a", [22, 18, 22, 8, 28, 14], { m: 1 }],
      ["e", "c", 32, 16, 11, 6], ["r", "c", 21, 16, 22, 3, 0],
      ["q", "d", 21, 15, 11, 12, 12, 1, 2.8, 1], ["q", "d", 43, 15, 53, 12, 52, 1, 2.8, 1],
      ["p", "g", [26, 30, 38, 30, 34, 40, 32, 37, 30, 40], { front: 1 }],
      ["eye", 27, 24, 2.6, "angry", "#3a6ad8", { m: 1 }],
      ["mouth", 32, 28.5, 3, "cat"],
    ],
  };
  return SP;
});
