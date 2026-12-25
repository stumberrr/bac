/* ==========================================================================
   mon/tiles.js  |  BACemon: indoor, cave and special tiles
   --------------------------------------------------------------------------
   Drawn with simple shapes so every building, cave and odd place (the Harpy
   Express, SkyBlock, MCC Island arenas, the WAC ruins, the League) has its own
   look without image files. Each tile is 16x16; some have 2 frames.
   ========================================================================== */
(function (root, f) { const A = typeof module === "object" && module.exports ? require("./art.js") : root.ART; f(A); })(typeof self !== "undefined" ? self : this, function (A) {
  "use strict";
  const { addTile, px, hex, hash } = A;
  const R = (im, x, y, w, h, c) => { c = hex(c); for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) px(im, i, j, c); };
  const P = (im, x, y, c) => px(im, x, y, hex(c));
  const K = "#28303c";
  const noise = (im, base, dots, seed) => { R(im, 0, 0, 16, 16, base); dots.forEach(([c, n], k) => { for (let i = 0; i < n; i++) P(im, (hash(i, k, seed) * 16) | 0, (hash(k, i, seed + 7) * 16) | 0, c); }); };

  // outdoors extras
  addTile("bridge", im => { R(im, 0, 0, 16, 16, "#68b0f0"); for (let y = 0; y < 16; y += 4) { R(im, 0, y, 16, 3, "#c89050"); R(im, 0, y + 3, 16, 1, "#7a5030"); P(im, 3, y + 1, "#7a5030"); P(im, 11, y + 1, "#7a5030"); } R(im, 0, 0, 1, 16, "#5a3a1c"); R(im, 15, 0, 1, 16, "#5a3a1c"); });
  addTile("dock", im => { for (let y = 0; y < 16; y += 4) { R(im, 0, y, 16, 3, "#c89050"); R(im, 0, y + 3, 16, 1, "#8a5a30"); } P(im, 4, 1, "#8a5a30"); P(im, 12, 9, "#8a5a30"); });
  addTile("cliff", im => { R(im, 0, 0, 16, 16, "#a88858"); for (let y = 2; y < 16; y += 5) { R(im, 0, y, 16, 1, "#7a6038"); } for (let x = 3; x < 16; x += 6) R(im, x, 0, 1, 16, "#8a7048"); R(im, 0, 0, 16, 2, "#c8a870"); });
  addTile("cliffTop", im => { A.grassTile(im, 0, 0, 2); R(im, 0, 12, 16, 4, "#a88858"); R(im, 0, 12, 16, 1, "#6a5030"); });
  addTile("parkTile", im => { const a = "#f0d8a8", b = "#e8c890"; R(im, 0, 0, 16, 16, a); R(im, 0, 0, 8, 8, b); R(im, 8, 8, 8, 8, b); R(im, 0, 15, 16, 1, "#d8b878"); R(im, 15, 0, 1, 16, "#d8b878"); });
  addTile("track", im => { A.grassTile(im, 0, 0, 3); R(im, 0, 3, 16, 2, "#704028"); R(im, 0, 11, 16, 2, "#704028"); for (let x = 1; x < 16; x += 4) R(im, x, 3, 2, 10, "#a06838"); R(im, 0, 2, 16, 1, "#f0d8a0"); R(im, 0, 13, 16, 1, "#f0d8a0"); });
  addTile("snow", im => noise(im, "#f0f4fa", [["#d8e2f0", 10], ["#ffffff", 6]], 4));
  addTile("snowTall", (im, f) => { noise(im, "#e6eef8", [["#c8d6ea", 14]], 5); for (let x = 1; x < 16; x += 4) { R(im, x, 6 + (f && x % 8 === 1 ? 1 : 0), 2, 9, "#b8c8e0"); P(im, x, 5, "#ffffff"); P(im, x + 1, 4, "#ffffff"); } });

  // caves
  addTile("cfloor", im => noise(im, "#b89870", [["#a08060", 9], ["#d0b088", 6], ["#8a6a4a", 3]], 11));
  addTile("cfloorTall", im => { noise(im, "#a88a64", [["#8a6a4a", 14], ["#c8a880", 6]], 12); for (let i = 0; i < 4; i++) { const x = 2 + i * 4, y = 4 + (i % 2) * 6; R(im, x, y, 2, 2, "#6a5038"); } });
  addTile("cwall", im => { R(im, 0, 0, 16, 16, "#7a6048"); R(im, 0, 0, 16, 3, "#5a4434"); for (let i = 0; i < 5; i++) { const x = (hash(i, 1, 3) * 13) | 0, y = 4 + ((hash(i, 2, 3) * 10) | 0); R(im, x, y, 3, 2, "#9a7a5a"); R(im, x, y + 2, 3, 1, "#4a3828"); } R(im, 0, 15, 16, 1, "#4a3828"); });
  addTile("crock", im => { noise(im, "#b89870", [["#a08060", 6]], 13); R(im, 3, 4, 10, 9, "#8a8a9a"); R(im, 4, 3, 8, 11, "#8a8a9a"); R(im, 4, 4, 4, 3, "#c0c0cc"); R(im, 4, 12, 8, 1, "#5a5a6a"); P(im, 9, 7, "#5a5a6a"); P(im, 10, 8, "#5a5a6a"); P(im, 8, 9, "#5a5a6a"); });
  addTile("cboulder", im => { noise(im, "#b89870", [["#a08060", 6]], 14); R(im, 2, 2, 12, 13, "#8a8a9a"); R(im, 1, 4, 14, 9, "#8a8a9a"); R(im, 3, 3, 5, 4, "#c0c0cc"); R(im, 2, 13, 12, 2, "#5a5a6a"); });
  addTile("ladder", im => { noise(im, "#b89870", [["#a08060", 6]], 15); R(im, 3, 2, 10, 13, "#2a2018"); R(im, 4, 2, 1, 13, "#a07040"); R(im, 11, 2, 1, 13, "#a07040"); for (let y = 4; y < 15; y += 3) R(im, 4, y, 8, 1, "#c08850"); });
  addTile("cwater", (im, f) => { R(im, 0, 0, 16, 16, "#3a6ab0"); for (let i = 0; i < 4; i++) { const x = (i * 5 + f * 2) % 16, y = 2 + i * 4; R(im, x, y, 4, 1, "#6a9ad8"); } });

  // indoors
  addTile("floor", im => { R(im, 0, 0, 16, 16, "#e0b078"); for (let y = 0; y < 16; y += 4) { R(im, 0, y + 3, 16, 1, "#c08a58"); const s = (y / 4) % 2 ? 4 : 11; R(im, s, y, 1, 3, "#c89a68"); } R(im, 0, 0, 16, 1, "#ecc090"); });
  addTile("tilef", im => { R(im, 0, 0, 16, 16, "#e8ecf4"); R(im, 0, 0, 8, 8, "#d4dcec"); R(im, 8, 8, 8, 8, "#d4dcec"); R(im, 0, 15, 16, 1, "#b8c4d8"); R(im, 15, 0, 1, 16, "#b8c4d8"); });
  addTile("wall", im => { R(im, 0, 0, 16, 16, "#f4e8d0"); for (let x = 1; x < 16; x += 4) R(im, x, 0, 1, 12, "#e8d8b8"); R(im, 0, 12, 16, 3, "#a07048"); R(im, 0, 15, 16, 1, "#6a4428"); R(im, 0, 0, 16, 1, "#c8b890"); });
  addTile("wallWin", im => { R(im, 0, 0, 16, 16, "#f4e8d0"); R(im, 0, 12, 16, 3, "#a07048"); R(im, 0, 15, 16, 1, "#6a4428"); R(im, 3, 2, 10, 8, K); R(im, 4, 3, 8, 6, "#90d0f8"); R(im, 4, 3, 3, 2, "#e0f4ff"); R(im, 8, 3, 1, 6, "#f4e8d0"); R(im, 4, 6, 8, 1, "#f4e8d0"); });
  addTile("counter", im => { R(im, 0, 0, 16, 16, "#e0b078"); R(im, 0, 2, 16, 6, "#c88850"); R(im, 0, 2, 16, 1, "#e8a868"); R(im, 0, 8, 16, 7, "#9a6030"); R(im, 0, 15, 16, 1, "#5a3818"); for (let x = 3; x < 16; x += 5) R(im, x, 9, 1, 6, "#7a4a24"); });
  addTile("shelf", im => { R(im, 0, 0, 16, 16, "#8a5a30"); R(im, 1, 1, 14, 6, "#5a3818"); R(im, 1, 9, 14, 6, "#5a3818"); const cols = ["#e05050", "#5080e0", "#50b060", "#e0b040", "#a060d0", "#40b0b0"]; for (let i = 0; i < 6; i++) { R(im, 2 + i * 2, 2 + (i % 2), 2, 5 - (i % 2), cols[i]); R(im, 2 + i * 2, 10 + ((i + 1) % 2), 2, 5 - ((i + 1) % 2), cols[(i + 3) % 6]); } });
  addTile("bed", im => { R(im, 1, 0, 14, 16, "#7a4a24"); R(im, 2, 1, 12, 4, "#f8f8f8"); R(im, 2, 5, 12, 10, "#5878d8"); R(im, 2, 5, 12, 1, "#88a8f0"); R(im, 2, 14, 12, 1, "#3a58a8"); });
  addTile("tv", im => { R(im, 0, 0, 16, 16, "#e0b078"); R(im, 1, 1, 14, 10, K); R(im, 2, 2, 12, 8, "#406880"); R(im, 3, 3, 4, 2, "#90c0e0"); R(im, 4, 11, 8, 4, "#6a4a30"); });
  addTile("pc", (im, f) => { R(im, 0, 0, 16, 16, "#e8ecf4"); R(im, 2, 1, 12, 9, "#c8ccd8"); R(im, 3, 2, 10, 6, f ? "#58c8f8" : "#3898d8"); R(im, 4, 3, 3, 1, "#e8f8ff"); R(im, 1, 11, 14, 4, "#a8acb8"); R(im, 2, 12, 12, 1, "#e8ecf4"); R(im, 2, 14, 12, 1, "#686c78"); });
  addTile("plant", im => { R(im, 0, 0, 16, 16, "#e0b078"); R(im, 5, 10, 6, 5, "#c8603a"); R(im, 4, 10, 8, 1, "#e08050"); R(im, 4, 2, 8, 8, "#4aa850"); R(im, 2, 4, 12, 5, "#4aa850"); R(im, 5, 3, 3, 2, "#7ad070"); R(im, 3, 8, 10, 1, "#2e7a3c"); });
  addTile("mat", im => { R(im, 0, 0, 16, 16, "#e0b078"); R(im, 1, 4, 14, 10, "#c84848"); R(im, 2, 5, 12, 8, "#e86060"); R(im, 3, 8, 10, 1, "#f8c0c0"); });
  addTile("stairsUp", im => { R(im, 0, 0, 16, 16, "#8a6a4a"); for (let i = 0; i < 4; i++) { R(im, 1, 1 + i * 4, 14, 3, ["#c8a070", "#b89060", "#a88050", "#987040"][i]); R(im, 1, 3 + i * 4, 14, 1, "#5a3a1c"); } });
  addTile("stairsDown", im => { R(im, 0, 0, 16, 16, "#5a3a1c"); for (let i = 0; i < 4; i++) { R(im, 1, 1 + i * 4, 14, 3, ["#7a5a3a", "#8a6a4a", "#9a7a5a", "#aa8a6a"][i]); } });
  addTile("healer", (im, f) => { R(im, 0, 0, 16, 16, "#e8ecf4"); R(im, 0, 2, 16, 13, "#e85858"); R(im, 1, 3, 14, 5, "#f8f8f8"); for (let i = 0; i < 3; i++) { R(im, 2 + i * 4, 4, 3, 3, f && i === 1 ? "#f8f040" : "#5878d8"); } R(im, 0, 9, 16, 6, "#c84040"); R(im, 0, 15, 16, 1, "#802828"); });
  addTile("table", im => { R(im, 0, 0, 16, 16, "#e0b078"); R(im, 1, 3, 14, 8, "#b87838"); R(im, 1, 3, 14, 1, "#d8984c"); R(im, 1, 11, 14, 2, "#7a4a20"); R(im, 2, 13, 2, 3, "#7a4a20"); R(im, 12, 13, 2, 3, "#7a4a20"); });
  addTile("rug", im => { R(im, 0, 0, 16, 16, "#c85a5a"); R(im, 1, 1, 14, 14, "#e07070"); R(im, 3, 3, 10, 10, "#c85a5a"); R(im, 5, 5, 6, 6, "#f0c060"); });
  addTile("gymFloor", im => { R(im, 0, 0, 16, 16, "#c8c0d8"); R(im, 0, 0, 16, 1, "#e0d8f0"); R(im, 0, 15, 16, 1, "#a098b8"); R(im, 15, 0, 1, 16, "#a098b8"); });
  addTile("gymTile", im => { R(im, 0, 0, 16, 16, "#9a88d0"); R(im, 2, 2, 12, 12, "#b8a8e8"); R(im, 2, 2, 12, 1, "#d8c8f8"); });
  addTile("statue", im => { R(im, 0, 0, 16, 16, "#c8c0d8"); R(im, 3, 12, 10, 4, "#8a8aa0"); R(im, 5, 2, 6, 10, "#b8b8c8"); R(im, 4, 4, 8, 5, "#b8b8c8"); R(im, 6, 1, 4, 3, "#d8d8e8"); R(im, 5, 11, 6, 1, "#6a6a80"); });
  addTile("martShelf", im => { R(im, 0, 0, 16, 16, "#5878b0"); R(im, 1, 1, 14, 6, "#e8ecf4"); R(im, 1, 9, 14, 6, "#e8ecf4"); const c = ["#e05050", "#f0c040", "#50b060", "#5080e0"]; for (let i = 0; i < 4; i++) { R(im, 2 + i * 3, 3, 2, 4, c[i]); R(im, 2 + i * 3, 11, 2, 4, c[3 - i]); } });
  addTile("labMachine", (im, f) => { R(im, 0, 0, 16, 16, "#a8b0c0"); R(im, 1, 1, 14, 14, "#c8d0e0"); R(im, 3, 3, 10, 5, K); R(im, 4, 4, 8, 3, f ? "#60f0a0" : "#40c080"); R(im, 3, 10, 2, 2, "#f05050"); R(im, 7, 10, 2, 2, f ? "#f0f050" : "#a0a040"); R(im, 11, 10, 2, 2, "#5080f0"); });
  addTile("void", im => R(im, 0, 0, 16, 16, "#000000"));
  addTile("sky", (im, f) => { R(im, 0, 0, 16, 16, "#a8d8f8"); R(im, 0, 12, 16, 4, "#b8e0fa"); const o = f ? 1 : 0; R(im, 2 + o, 5, 6, 2, "#ffffff"); R(im, 3 + o, 4, 3, 1, "#ffffff"); R(im, 10 - o, 11, 4, 1, "#e8f6ff"); });
  addTile("skyGrass", im => { A.grassTile(im, 0, 0, 1); R(im, 0, 14, 16, 2, "#8a6038"); R(im, 0, 15, 16, 1, "#5a3a1c"); });
  addTile("arena", im => { const cs = ["#e8a838", "#58a8e8", "#e85878", "#58c878"]; const c = cs[(hash(1, 2, 3) * 4) | 0]; R(im, 0, 0, 16, 16, "#d8d8e0"); R(im, 1, 1, 14, 14, "#ececf4"); R(im, 0, 0, 16, 1, c); void c; });
  addTile("carpetRed", im => { R(im, 0, 0, 16, 16, "#b83838"); R(im, 0, 0, 16, 1, "#d85050"); R(im, 2, 0, 1, 16, "#e8c050"); R(im, 13, 0, 1, 16, "#e8c050"); });
  addTile("carpetGold", im => { R(im, 0, 0, 16, 16, "#d8a838"); R(im, 2, 2, 12, 12, "#e8c050"); R(im, 6, 6, 4, 4, "#b88828"); });
  addTile("marble", im => { R(im, 0, 0, 16, 16, "#e8e4f0"); R(im, 0, 15, 16, 1, "#c8c0d8"); R(im, 15, 0, 1, 16, "#c8c0d8"); P(im, 4, 5, "#d0c8e0"); P(im, 5, 6, "#d0c8e0"); P(im, 11, 11, "#d0c8e0"); });
  addTile("pillar", im => { R(im, 0, 0, 16, 16, "#e8e4f0"); R(im, 3, 0, 10, 16, "#d8d4e4"); R(im, 4, 0, 2, 16, "#f4f2f8"); R(im, 11, 0, 2, 16, "#b8b4c8"); R(im, 2, 0, 12, 2, "#c8c4d8"); R(im, 2, 14, 12, 2, "#c8c4d8"); });
  addTile("trainFloor", im => { R(im, 0, 0, 16, 16, "#7a2a3a"); R(im, 0, 0, 16, 16, "#7a2a3a"); for (let i = 0; i < 16; i += 8) { R(im, i + 3, 3, 2, 2, "#c89838"); R(im, i + 7 - 4, 11, 2, 2, "#c89838"); } R(im, 0, 0, 16, 1, "#9a3a4a"); });
  addTile("trainWall", (im, f) => { R(im, 0, 0, 16, 16, "#6a3a20"); R(im, 0, 12, 16, 4, "#4a2814"); R(im, 2, 2, 12, 8, "#c89838"); R(im, 3, 3, 10, 6, "#20304a"); for (let i = 0; i < 4; i++) P(im, 4 + ((i * 3 + f * 2) % 9), 4 + ((i * 2 + f) % 4), "#ffffff"); });
  addTile("trainSeat", im => { R(im, 0, 0, 16, 16, "#7a2a3a"); R(im, 2, 1, 12, 6, "#3a6a50"); R(im, 2, 7, 12, 7, "#2e5a42"); R(im, 2, 1, 12, 1, "#5a8a70"); R(im, 1, 3, 1, 11, "#c89838"); R(im, 14, 3, 1, 11, "#c89838"); });
  addTile("toxic", (im, f) => { noise(im, "#5a3a6a", [["#4a2a5a", 10]], 21); R(im, 3, 4, 10, 8, "#8ad048"); R(im, 2, 6, 12, 4, "#8ad048"); R(im, 4 + f, 6, 2, 1, "#c8f080"); R(im, 9 - f, 9, 2, 1, "#c8f080"); });
  addTile("wacFloor", im => { noise(im, "#6a5a7a", [["#5a4a6a", 10], ["#7a6a8a", 6]], 22); R(im, 0, 15, 16, 1, "#4a3a5a"); R(im, 15, 0, 1, 16, "#4a3a5a"); P(im, 6, 7, "#3a2a4a"); P(im, 7, 8, "#3a2a4a"); P(im, 8, 8, "#3a2a4a"); });
  addTile("wacWall", im => { R(im, 0, 0, 16, 16, "#4a3a5a"); for (let y = 0; y < 16; y += 4) { R(im, 0, y, 16, 1, "#2a1e36"); const o = (y / 4) % 2 ? 0 : 8; R(im, o, y, 1, 4, "#2a1e36"); } R(im, 4, 5, 2, 2, "#6a5a7a"); });
  addTile("ice", im => { R(im, 0, 0, 16, 16, "#c8e8f8"); R(im, 2, 3, 6, 1, "#ffffff"); R(im, 8, 10, 5, 1, "#ffffff"); R(im, 0, 15, 16, 1, "#a8c8e0"); });
  addTile("fenceV", im => { A.grassTile(im, 0, 0, 3); R(im, 6, 0, 4, 16, K); R(im, 7, 0, 2, 16, "#f8f8f0"); R(im, 5, 3, 6, 3, K); R(im, 6, 4, 4, 1, "#f8f8f0"); R(im, 5, 10, 6, 3, K); R(im, 6, 11, 4, 1, "#f8f8f0"); });

  // city streets (Vanilla Gorilla City)
  addTile("road", im => noise(im, "#6a6a78", [["#5a5a68", 12], ["#7a7a88", 8]], 31));
  addTile("roadLine", im => { noise(im, "#6a6a78", [["#5a5a68", 12], ["#7a7a88", 8]], 32); R(im, 2, 7, 5, 2, "#f0c840"); R(im, 10, 7, 5, 2, "#f0c840"); });
  addTile("roadLineV", im => { noise(im, "#6a6a78", [["#5a5a68", 12], ["#7a7a88", 8]], 33); R(im, 7, 2, 2, 5, "#f0c840"); R(im, 7, 10, 2, 5, "#f0c840"); });
  addTile("crosswalk", im => { noise(im, "#6a6a78", [["#5a5a68", 8]], 34); for (let x = 1; x < 16; x += 4) R(im, x, 1, 2, 14, "#f0f0f0"); });
  addTile("crosswalkH", im => { noise(im, "#6a6a78", [["#5a5a68", 8]], 35); for (let y = 1; y < 16; y += 4) R(im, 1, y, 14, 2, "#f0f0f0"); });
  addTile("sidewalk", im => { R(im, 0, 0, 16, 16, "#d4d4dc"); R(im, 0, 0, 16, 1, "#e8e8f0"); R(im, 0, 15, 16, 1, "#b0b0bc"); R(im, 15, 0, 1, 16, "#b0b0bc"); R(im, 7, 0, 1, 16, "#c0c0cc"); });
  addTile("fountain", (im, f) => { R(im, 0, 0, 16, 16, "#d4d4dc"); R(im, 1, 1, 14, 14, "#9a9aa8"); R(im, 2, 2, 12, 12, "#68b0f0"); R(im, 6, 5, 4, 7, "#b8b8c8"); R(im, 7, 2 + f, 2, 3, "#d8f0ff"); R(im, 4 + f, 9, 1, 1, "#ffffff"); R(im, 11 - f, 7, 1, 1, "#ffffff"); });
  addTile("bench", im => { R(im, 0, 0, 16, 16, "#d4d4dc"); R(im, 1, 6, 14, 3, "#a06838"); R(im, 1, 4, 14, 2, "#c08850"); R(im, 2, 9, 2, 5, "#505058"); R(im, 12, 9, 2, 5, "#505058"); });
  addTile("lamp", im => { R(im, 0, 0, 16, 16, "#d4d4dc"); R(im, 7, 4, 2, 11, "#404050"); R(im, 5, 1, 6, 4, "#404050"); R(im, 6, 2, 4, 2, "#f8e8a0"); R(im, 5, 14, 6, 2, "#303038"); });
  addTile("crack", im => { A.grassTile(im, 0, 0, 3); R(im, 2, 3, 12, 10, "#8a7a6a"); R(im, 3, 4, 10, 8, "#a8988a"); R(im, 7, 4, 1, 4, "#5a4a3a"); R(im, 8, 7, 1, 3, "#5a4a3a"); R(im, 6, 9, 1, 2, "#5a4a3a"); });
});
