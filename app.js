(function () {
  "use strict";

  /* ---------- Constants ---------- */

  var MAX_BYTES = 25 * 1024 * 1024;
  var ACCEPT = ["pdf", "png", "jpg", "jpeg", "webp", "heic", "heif", "svg", "dxf", "dwg"];
  var STORE_KEY = "openframe-plan-v1";
  var DEFAULTS = { area: 2000, stories: 1, finish: "standard", shape: "ortho", site: "easy", sample: null };

  var FINISH = {
    shell: {
      label: "Shell", rate: 118, idx: 0,
      hint: "Weather-tight frame, roof, windows, and exterior doors."
    },
    standard: {
      label: "Standard", rate: 142, idx: 1,
      hint: "Shell plus interior walls, floors, kitchen and bath rough-ins, and electrical."
    },
    complete: {
      label: "Complete", rate: 168, idx: 2,
      hint: "Standard plus factory finishes, built-ins, a solar-ready roof, and a battery bay."
    }
  };

  var SHAPES = {
    ortho: { label: "Right angles", idx: 0, factor: 1, hint: "Right angles only. Uses the standard panel path." },
    angles: { label: "Some angles", idx: 1, factor: 1.07, hint: "Bay windows, angled walls, or cantilevers. Adds a structural review." },
    complex: { label: "Complex shape", idx: 2, factor: 1.15, hint: "Curves, faceted roofs, or long spans. Adds an engineer sign-off." }
  };

  var SITES = {
    easy: { label: "Easy access", idx: 0, factor: 1, hint: "A truck and crane can reach the lot on a standard set plan." },
    tight: { label: "Tight lot", idx: 1, factor: 1.05, hint: "Smaller crane and a staged panel set." },
    remote: { label: "Remote or steep", idx: 2, factor: 1.11, hint: "Adds crew travel and material staging to the site line." }
  };

  var STORY_DATA = {
    1: { factor: 1, label: "one story" },
    2: { factor: 1.04, label: "two stories" },
    3: { factor: 1.09, label: "three stories" }
  };

  var TYPE_LABELS = {
    pdf: "PDF document", png: "PNG image", jpg: "JPG image", jpeg: "JPEG image",
    webp: "WEBP image", heic: "HEIC photo", heif: "HEIF photo", svg: "SVG vector", dxf: "DXF CAD", dwg: "DWG CAD"
  };

  var DEFAULT_SAMPLE = "home-alone";

  function svgText(x, y, txt, size, cls, anchor, fill, weight, spacing) {
    return '<text x="' + x + '" y="' + y + '" class="' + (cls || "bp-label") + '" font-family="IBM Plex Mono, monospace" font-size="' + (size || 12.5) + '" font-weight="' + (weight || 500) + '" fill="' + (fill || "#111315") + '"' +
      (anchor ? ' text-anchor="' + anchor + '"' : '') +
      (spacing ? ' letter-spacing="' + spacing + '"' : '') +
      '>' + txt + '</text>';
  }

  /* ---------- Plan model helpers ---------- */

  function room(x, y, w, h, name, sub, opts) {
    var o = { r: [x, y, w, h] }, k;
    if (name) o.name = name;
    if (sub) o.sub = sub;
    if (opts) for (k in opts) o[k] = opts[k];
    return o;
  }

  function zone(x, y, w, h, kind, opts) {
    var o = { r: [x, y, w, h], kind: kind }, k;
    if (opts) for (k in opts) o[k] = opts[k];
    return o;
  }

  function note(x, y, t, opts) {
    var o = { x: x, y: y, t: t }, k;
    if (opts) for (k in opts) o[k] = opts[k];
    return o;
  }

  function door(hx, hy, q, r) {
    return { h: [hx, hy], q: q, r: r || 36 };
  }

  function round1(n) { return Math.round(n * 10) / 10; }

  var ZONE_STYLES = {
    tint: ' fill="#1547d8" fill-opacity=".05"',
    prow: ' fill="#1547d8" fill-opacity=".08"',
    deck: ' fill="#d8a56c" fill-opacity=".32" stroke="#a7622a" stroke-width="1.4"',
    stone: ' fill="#b9b2a4" fill-opacity=".38" stroke="#1547d8" stroke-width="1.4"',
    garden: ' fill="#6fa85a" fill-opacity=".24" stroke="#3f7d3a" stroke-width="1.4"',
    pool: ' fill="#8ea6ff" fill-opacity=".32" stroke="#1547d8" stroke-width="2"',
    sky: ' fill="#d7ff55" fill-opacity=".42" stroke="#1547d8" stroke-width="3"',
    tennis: ' fill="#1547d8" fill-opacity=".04" stroke="#1547d8" stroke-width="2"',
    shade: ' fill="#ff5722" fill-opacity=".12" stroke="#1547d8" stroke-width="2"',
    sun: ' fill="#ff5722" fill-opacity=".13"'
  };

  function planShape(sh, attrs) {
    if (sh.c) return '<circle cx="' + sh.c[0] + '" cy="' + sh.c[1] + '" r="' + sh.c[2] + '"' + attrs + '/>';
    if (sh.p) return '<path d="M' + sh.p.map(function (pt) { return pt[0] + ' ' + pt[1]; }).join('L') + 'Z"' + attrs + '/>';
    return '<rect x="' + sh.r[0] + '" y="' + sh.r[1] + '" width="' + sh.r[2] + '" height="' + sh.r[3] + '"' +
      (sh.rx ? ' rx="' + sh.rx + '"' : '') + attrs + '/>';
  }

  function planBounds(sh) {
    if (sh.c) return { x: sh.c[0] - sh.c[2], y: sh.c[1] - sh.c[2], w: sh.c[2] * 2, h: sh.c[2] * 2 };
    if (sh.p) {
      var xs = sh.p.map(function (pt) { return pt[0]; });
      var ys = sh.p.map(function (pt) { return pt[1]; });
      var x0 = Math.min.apply(null, xs), y0 = Math.min.apply(null, ys);
      return { x: x0, y: y0, w: Math.max.apply(null, xs) - x0, h: Math.max.apply(null, ys) - y0 };
    }
    return { x: sh.r[0], y: sh.r[1], w: sh.r[2], h: sh.r[3] };
  }

  function planLabel(item) {
    if (!item.name) return '';
    var b = planBounds(item);
    var cx = item.at ? item.at[0] : b.x + b.w / 2;
    var cy = item.at ? item.at[1] : b.y + b.h / 2 + (item.sub ? -2 : 4);
    var anchor = item.anchor || 'middle';
    var maxW = item.maxW || (b.w - 14);
    if (anchor !== 'middle') maxW = b.w - 8;
    var cap = item.c ? 12.4 : 14.2;
    var size = item.nameSize || Math.min(cap, Math.max(8.6, maxW / (item.name.length * 0.62)));
    var out = svgText(cx, cy, item.name, round1(size), 'bp-label', anchor);
    if (item.sub) {
      var subSize = Math.min(9.6, Math.max(7.2, maxW / (item.sub.length * 0.6)));
      out += svgText(cx, cy + 17, item.sub, round1(subSize), 'bp-sub', anchor, '#5f6560', 400, 0.4);
    }
    return out;
  }

  function planArt(sample) {
    var p = sample.plan;
    if (!p) return '';
    var out = [];
    var shells = Array.isArray(p.shell) ? p.shell : [p.shell];
    var rooms = p.rooms || [];
    var zones = p.zones || [];
    var k;

    for (k = 0; k < zones.length; k++) {
      var z = zones[k];
      if (z.kind === 'dashed') continue;
      out.push(planShape(z, ZONE_STYLES[z.kind] || ''));
    }

    out.push('<g fill="none" stroke="#1547d8" stroke-linejoin="miter">');
    for (k = 0; k < shells.length; k++) {
      out.push(planShape(shells[k], ' stroke-width="' + (shells[k].w || 4) + '"'));
    }
    for (k = 0; k < rooms.length; k++) {
      if (rooms[k].wall === false) continue;
      out.push(planShape(rooms[k], ' stroke-width="' + (rooms[k].w || 2.5) + '"'));
    }
    var walls = p.walls || [];
    if (walls.length) {
      out.push('<path d="' + walls.map(function (w) { return 'M' + w[0] + ' ' + w[1] + 'L' + w[2] + ' ' + w[3]; }).join('') + '" stroke-width="2.5"/>');
    }
    out.push('</g>');

    for (k = 0; k < zones.length; k++) {
      if (zones[k].kind === 'dashed') out.push(planShape(zones[k], ' fill="none" stroke="#ff5722" stroke-width="1.6" stroke-dasharray="7 6"'));
    }

    var wins = p.windows || [];
    if (wins.length) {
      out.push('<g fill="none" stroke="#8ea6ff" stroke-width="7">');
      for (k = 0; k < wins.length; k++) {
        out.push('<path d="M' + wins[k][0] + ' ' + wins[k][1] + 'L' + wins[k][2] + ' ' + wins[k][3] + '"/>');
      }
      out.push('</g>');
    }

    var doors = p.doors || [];
    if (doors.length) {
      out.push('<g fill="#f2f6fb">');
      for (k = 0; k < doors.length; k++) {
        var d = doors[k], dx = d.h[0], dy = d.h[1], dr = d.r;
        var gx = (d.q === 'ne' || d.q === 'se') ? dx : dx - dr;
        out.push('<rect x="' + gx + '" y="' + (dy - 4) + '" width="' + dr + '" height="8"/>');
      }
      out.push('</g>');
      out.push('<g fill="none" stroke="#ff5722" stroke-width="1.8">');
      for (k = 0; k < doors.length; k++) {
        var dd = doors[k], hx = dd.h[0], hy = dd.h[1], rr = dd.r;
        if (dd.q === 'ne') out.push('<path d="M' + hx + ' ' + hy + 'a' + rr + ' ' + rr + ' 0 0 1 ' + rr + ' -' + rr + 'M' + hx + ' ' + hy + 'v-' + rr + '"/>');
        else if (dd.q === 'nw') out.push('<path d="M' + hx + ' ' + hy + 'a' + rr + ' ' + rr + ' 0 0 0 -' + rr + ' -' + rr + 'M' + hx + ' ' + hy + 'v-' + rr + '"/>');
        else if (dd.q === 'se') out.push('<path d="M' + hx + ' ' + hy + 'a' + rr + ' ' + rr + ' 0 0 0 ' + rr + ' ' + rr + 'M' + hx + ' ' + hy + 'v' + rr + '"/>');
        else out.push('<path d="M' + hx + ' ' + hy + 'a' + rr + ' ' + rr + ' 0 0 1 -' + rr + ' ' + rr + 'M' + hx + ' ' + hy + 'v' + rr + '"/>');
      }
      out.push('</g>');
    }

    var extras = p.extras || [];
    for (k = 0; k < extras.length; k++) out.push(extras[k]);
    for (k = 0; k < rooms.length; k++) out.push(planLabel(rooms[k]));
    var notes = p.notes || [];
    for (k = 0; k < notes.length; k++) {
      var n = notes[k];
      out.push(svgText(n.x, n.y, n.t, n.size || 9.2, n.cls || 'bp-note', n.anchor || 'middle', n.color || '#5f6560', n.weight || 400, n.spacing != null ? n.spacing : 0.6));
    }
    return out.join('');
  }

  var SAMPLES = {
    "home-alone": {
      id: "home-alone", group: "historic", area: 9126, stories: 3, finish: "complete", shape: "ortho", site: "easy",
      planId: "OF-HIST-HOMEALONE", factName: "Home Alone house (public record)", typeLabel: "Historic film house", sourceLabel: "Public record sample",
      shortMeta: "9,126 sq ft / 3 stories / public record",
      sampleNote: "Public-record base: 9,126 sq ft, 3 stories, built 1921 in Winnetka, Illinois. Robot replica study from public facts. Final dimensions follow a survey before production.",
      creditHtml: 'Public record: 9,126 sq ft, 3 stories, built 1921. Source: <a href="https://www.chicagotribune.com/2025/01/16/winnetka-home-alone-house/" target="_blank" rel="noopener">Chicago Tribune, 16 January 2025</a>. Robot replica study from public facts; final dimensions follow a survey before production.',
      sourceUrl: "https://www.chicagotribune.com/2025/01/16/winnetka-home-alone-house/",
      bpTitle: "OPENFRAME / SAMPLE / HOME ALONE HOUSE", bpRight: "9,126 SQ FT / 3 STORIES",
      dimBottom: "≈62'-0\"", dimLeft: "≈49'-0\"",
      alt: "Concept blueprint for a three-story Georgian house inspired by the Home Alone house, with living, dining, kitchen, library, foyer, stair hall, and side porch wings.",
      plan: {
      shell: [{ r: [150, 95, 420, 325] }, { r: [80, 280, 70, 120], w: 2.5 }, { r: [570, 280, 70, 120], w: 2.5 }],
      zones: [
        { r: [150, 95, 420, 325], kind: "tint" },
        { r: [80, 280, 70, 120], kind: "deck" },
        { r: [570, 280, 70, 120], kind: "deck" }
      ],
      rooms: [
        room(150, 95, 168, 160, "LIVING", "two rear bays"),
        room(150, 255, 168, 165, "DINING", "two front bays"),
        room(402, 95, 168, 160, "LIBRARY", "two rear bays"),
        room(402, 255, 168, 165, "KITCHEN", "two front bays"),
        { r: [318, 95, 84, 325], wall: false, name: "FOYER", sub: "central stair hall", at: [360, 185] },
        { r: [80, 280, 70, 120], wall: false, name: "PORCH", sub: "side wing", at: [115, 332] },
        { r: [570, 280, 70, 120], wall: false, name: "PORCH", sub: "side wing", at: [605, 332] }
      ],
      windows: [[174, 420, 218, 420], [252, 420, 294, 420], [426, 420, 468, 420], [504, 420, 548, 420], [174, 95, 218, 95], [252, 95, 294, 95], [426, 95, 468, 95], [504, 95, 548, 95], [150, 130, 150, 190], [150, 200, 150, 235], [570, 130, 570, 190], [570, 200, 570, 235]],
      doors: [door(342, 420, "ne", 30)],
      extras: [
        '<g fill="#f2f6fb" stroke="#1547d8" stroke-width="2"><rect x="152" y="80" width="26" height="15"/><rect x="542" y="80" width="26" height="15"/></g>',
        '<g fill="#f2f6fb" stroke="#1547d8" stroke-width="1.6"><rect x="220" y="76" width="28" height="16"/><rect x="346" y="76" width="28" height="16"/><rect x="472" y="76" width="28" height="16"/></g>',
        '<rect x="330" y="420" width="60" height="16" fill="#f2f6fb" stroke="#1547d8" stroke-width="1.6"/>',
        '<path d="M322 442h76M314 449h92M346 456v26M374 456v26" fill="none" stroke="#1547d8" stroke-width="1.4"/>'
      ],
      notes: [
        note(360, 68, "BRICK GEORGIAN / 5 BAYS / 3 DORMERS / 2 CHIMNEYS", { size: 8.6 })
      ]
    }
    },
    "godfather": {
      id: "godfather", group: "historic", area: 6248, stories: 3, finish: "complete", shape: "angles", site: "easy",
      planId: "OF-HIST-GODFATHER", factName: "The Godfather house (public record)", typeLabel: "Historic film house", sourceLabel: "Public record sample",
      shortMeta: "6,248 sq ft / 3 stories / public record",
      sampleNote: "Public-record base: 6,248 sq ft, 3 stories, built 1930 on Staten Island, New York. Robot replica study from public facts. Final dimensions follow a survey before production.",
      creditHtml: 'Public record: 6,248 sq ft, built 1930, 8 bedrooms, 7 baths. Source: <a href="https://www.6sqft.com/don-corleones-godfather-house-lists-for-3m-in-staten-islands-todt-hill" target="_blank" rel="noopener">6sqft, 12 November 2014</a>. Robot replica study from public facts; final dimensions follow a survey before production.',
      sourceUrl: "https://www.6sqft.com/don-corleones-godfather-house-lists-for-3m-in-staten-islands-todt-hill",
      bpTitle: "OPENFRAME / SAMPLE / THE GODFATHER HOUSE", bpRight: "6,248 SQ FT / 3 STORIES",
      dimBottom: "≈55'-0\"", dimLeft: "≈38'-0\"",
      alt: "Concept blueprint for a three-story Tudor manor inspired by the Godfather house, with living, dining, library, kitchen, grand hall, front porch, and a garage wing.",
      plan: {
      shell: { p: [[140, 100], [480, 100], [480, 250], [620, 250], [620, 365], [480, 365], [480, 410], [385, 410], [385, 380], [360, 380], [360, 438], [280, 438], [280, 380], [260, 380], [260, 410], [140, 410]] },
      zones: [
        { p: [[140, 100], [480, 100], [480, 250], [620, 250], [620, 365], [480, 365], [480, 410], [385, 410], [385, 380], [360, 380], [360, 438], [280, 438], [280, 380], [260, 380], [260, 410], [140, 410]], kind: "tint" },
        { r: [500, 372, 120, 62], kind: "deck" }
      ],
      rooms: [
        room(140, 110, 135, 145, "LIVING", "inglenook"),
        room(140, 255, 135, 155, "DINING", "front gable"),
        room(385, 110, 95, 145, "LIBRARY", "gabled wing"),
        room(385, 255, 95, 155, "KITCHEN", "front gable"),
        { r: [280, 110, 80, 328], wall: false, name: "GRAND HALL", sub: "stone entry", at: [320, 190] },
        { r: [480, 250, 140, 115], wall: false, name: "GARAGE", sub: "low wing", at: [545, 305] }
      ],
      windows: [[175, 100, 225, 100], [415, 100, 460, 100], [140, 150, 140, 200], [140, 300, 140, 360], [480, 140, 480, 200], [165, 410, 230, 410], [405, 410, 460, 410], [620, 290, 620, 340]],
      doors: [door(306, 438, "ne", 28)],
      extras: [
        '<g fill="#f2f6fb" stroke="#1547d8" stroke-width="2"><rect x="196" y="84" width="28" height="16"/><rect x="424" y="84" width="28" height="16"/></g>',
        '<path d="M292 444h56M286 451h68M286 458h68" fill="none" stroke="#1547d8" stroke-width="1.4"/>',
        '<path d="M500 388H620M500 404H620M510 374V436M610 374V436" fill="none" stroke="#1547d8" stroke-width="1.1" stroke-dasharray="5 5" stroke-opacity=".6"/>',
        '<g fill="#f2f6fb" stroke="#1547d8" stroke-width="1.8"><rect x="296" y="418" width="8" height="20"/><rect x="356" y="418" width="8" height="20"/></g>'
      ],
      notes: [
        note(360, 68, "THREE FRONT GABLES / STONE BASE / BRICK CHIMNEYS", { size: 8.6 }),
        note(555, 455, "GARAGE COURT", { size: 8.2, color: "#1547d8", weight: 500 }),
        note(320, 330, "STONE ENTRY PORCH", { size: 7.6, color: "#b43a10", weight: 500 })
      ]
    }
    },
    "gamble": {
      id: "gamble", group: "historic", area: 8100, stories: 2, finish: "complete", shape: "complex", site: "easy",
      planId: "OF-HIST-GAMBLE", factName: "Gamble House (public record)", typeLabel: "Historic film house", sourceLabel: "Public record sample",
      shortMeta: "8,100 sq ft / 2 stories / public record",
      sampleNote: "Public-record base: 8,100 sq ft, 2 stories, built 1908 in Pasadena, California. Robot replica study from public facts. Final dimensions follow a survey before production.",
      creditHtml: 'Public record: 8,100 sq ft, 2 stories, built 1908. Sources: <a href="https://pcad.lib.washington.edu/building/75" target="_blank" rel="noopener">PCAD</a> and <a href="https://gamblehouse.org/about/" target="_blank" rel="noopener">Gamble House Conservancy</a>. Robot replica study from public facts; final dimensions follow a survey before production.',
      sourceUrl: "https://pcad.lib.washington.edu/building/75",
      bpTitle: "OPENFRAME / SAMPLE / GAMBLE HOUSE", bpRight: "8,100 SQ FT / 2 STORIES",
      dimBottom: "≈75'-0\"", dimLeft: "≈54'-0\"",
      alt: "Concept blueprint for a two-story Arts and Crafts house inspired by the Gamble House, with living, dining, library, kitchen, hall, and a timber pergola porch.",
      plan: {
      shell: { p: [[150, 110], [480, 110], [480, 250], [500, 250], [500, 410], [390, 410], [390, 380], [280, 380], [280, 410], [130, 410], [130, 230], [150, 230]] },
      zones: [
        { p: [[150, 110], [480, 110], [480, 250], [500, 250], [500, 410], [390, 410], [390, 380], [280, 380], [280, 410], [130, 410], [130, 230], [150, 230]], kind: "tint" },
        { r: [500, 260, 130, 150], kind: "deck" },
        { r: [100, 420, 520, 26], kind: "garden" }
      ],
      rooms: [
        room(150, 120, 150, 125, "LIVING", "inglenook"),
        room(130, 245, 150, 155, "DINING", "window seat"),
        room(390, 120, 90, 125, "LIBRARY", "built-ins"),
        room(390, 245, 110, 155, "KITCHEN", "service porch"),
        { r: [280, 120, 110, 250], wall: false, name: "HALL", sub: "stair + entry", at: [335, 220] },
        { r: [500, 260, 130, 150], wall: false, name: "PERGOLA", sub: "timber porch", at: [565, 330] }
      ],
      windows: [[180, 110, 240, 110], [315, 110, 360, 110], [415, 110, 460, 110], [150, 150, 150, 210], [130, 280, 130, 340], [165, 410, 230, 410], [420, 410, 470, 410], [500, 285, 500, 335]],
      doors: [door(318, 380, "ne", 26)],
      extras: [
        '<g fill="none" stroke="#1547d8" stroke-width="1.2" stroke-opacity=".6"><path d="M520 260V410M550 260V410M580 260V410M610 260V410"/><path d="M508 268H628M508 400H628"/></g>',
        '<g fill="#f2f6fb" stroke="#1547d8" stroke-width="2"><rect x="154" y="94" width="26" height="16"/></g>',
        '<rect x="106" y="288" width="24" height="62" fill="#c9c2b4" stroke="#1547d8" stroke-width="1.6"/>',
        '<path d="M292 384H372V402H292Z" fill="#f2f6fb" stroke="#1547d8" stroke-width="1.6"/>',
        '<path d="M500 416h130M494 425h142M488 434h154M488 442h154" fill="none" stroke="#1547d8" stroke-width="1.4"/>',
        '<g fill="#1547d8"><rect x="514" y="262" width="7" height="7"/><rect x="623" y="262" width="7" height="7"/><rect x="514" y="403" width="7" height="7"/><rect x="623" y="403" width="7" height="7"/></g>'
      ],
      notes: [
        note(340, 68, "SHINGLE GABLE / TIMBER PERGOLA / STONE CHIMNEY", { size: 8.6 }),
        note(335, 397, "STONE PORCH", { size: 7.2, color: "#b43a10", weight: 500 })
      ]
    }
    },
    "twin-palms": {
      id: "twin-palms", group: "historic", area: 4500, stories: 1, finish: "complete", shape: "angles", site: "easy",
      planId: "OF-HIST-TWINPALMS", factName: "Twin Palms house (public record)", typeLabel: "Celebrity house", sourceLabel: "Public record sample",
      shortMeta: "4,500 sq ft / 1 story / public record",
      sampleNote: "Public-record base: 4,500 sq ft, 1 story, built 1947 in Palm Springs, California for Frank Sinatra. Robot replica study from public facts. Final dimensions follow a survey before production.",
      creditHtml: 'Public record: 4,500 sq ft, 4 bedrooms, 7 baths, built 1947, architect E. Stewart Williams. Sources: <a href="https://npgallery.nps.gov/pdfhost/docs/NRHP/Text/16000893.pdf" target="_blank" rel="noopener">National Register nomination</a> and <a href="https://visitpalmsprings.com/blog/post/frank-sinatras-twin-palm-estate" target="_blank" rel="noopener">Visit Palm Springs</a>. Robot replica study from public facts; final dimensions follow a survey before production. OPENFRAME is not affiliated with the estate.',
      sourceUrl: "https://npgallery.nps.gov/pdfhost/docs/NRHP/Text/16000893.pdf",
      bpTitle: "OPENFRAME / SAMPLE / TWIN PALMS", bpRight: "4,500 SQ FT / 1 STORY",
      dimBottom: "≈68'-0\"", dimLeft: "≈44'-0\"",
      alt: "Concept blueprint for a one-story desert-modern house inspired by Twin Palms, with solid end wings, a glass living and dining center, two bedrooms, kitchen, study, two palms, and a piano-shaped pool.",
      plan: {
      shell: { p: [[90, 120], [610, 120], [610, 300], [480, 300], [480, 275], [215, 275], [215, 300], [90, 300]] },
      zones: [
        { p: [[90, 120], [610, 120], [610, 300], [480, 300], [480, 275], [215, 275], [215, 300], [90, 300]], kind: "tint" },
        { r: [215, 278, 265, 62], kind: "deck" },
        { r: [190, 365, 310, 92], rx: 44, kind: "pool" },
        { r: [205, 108, 290, 190], kind: "dashed" }
      ],
      rooms: [
        room(90, 120, 125, 90, "BED 01"),
        room(90, 210, 125, 90, "BED 02"),
        { r: [215, 122, 175, 150], wall: false, name: "LIVING", sub: "glass wall opens to pool", at: [302, 190] },
        { r: [390, 122, 90, 150], wall: false, name: "DINING", at: [435, 194] },
        room(480, 120, 130, 90, "KITCHEN"),
        room(480, 210, 130, 90, "STUDY")
      ],
      windows: [[240, 275, 295, 275], [308, 275, 370, 275], [398, 275, 468, 275], [112, 300, 168, 300], [520, 300, 570, 300], [90, 140, 90, 190], [90, 230, 90, 280], [610, 140, 610, 190], [610, 230, 610, 280], [130, 120, 175, 120], [275, 120, 375, 120], [520, 120, 565, 120]],
      doors: [door(280, 275, "se", 30)],
      extras: [
        '<g fill="none" stroke="#3f7d3a" stroke-width="1.5"><circle cx="252" cy="330" r="10"/><path d="M252 320v20M242 330h20"/><circle cx="446" cy="330" r="10"/><path d="M446 320v20M436 330h20"/></g>'
      ],
      notes: [
        note(350, 100, "FLAT ROOF / DEEP OVERHANG / GLASS LIVING WING / TWO PALMS", { size: 8.2 }),
        note(345, 420, "PIANO-SHAPED POOL", { color: "#1547d8", weight: 500, spacing: 0.7 }),
        note(252, 352, "PALM", { size: 7.6 }),
        note(446, 352, "PALM", { size: 7.6 })
      ]
    }
    },
    "honeymoon-hideaway": {
      id: "honeymoon-hideaway", group: "historic", area: 4695, stories: 3, finish: "complete", shape: "complex", site: "easy",
      planId: "OF-HIST-HONEYMOON", factName: "Honeymoon Hideaway (public record)", typeLabel: "Celebrity house", sourceLabel: "Public record sample",
      shortMeta: "4,695 sq ft / 3 stories / public record",
      sampleNote: "Public-record base: 4,695 sq ft, 3 stories, built 1960 in Palm Springs, California. Leased by Elvis and Priscilla Presley for their 1967 honeymoon. Robot replica study from public facts. Final dimensions follow a survey before production.",
      creditHtml: 'Public record: 4,695 sq ft, 4 bedrooms, 5 baths, built 1960, architect William Krisel. Sources: <a href="https://www.dwell.com/article/elvis-presley-honeymoon-house-of-tomorrow-william-krisel-palm-springs-real-estate-028f0933" target="_blank" rel="noopener">Dwell</a> and <a href="https://www.visitcalifornia.com/experience/elvis-honeymoon-hideaway" target="_blank" rel="noopener">Visit California</a>. Robot replica study from public facts; final dimensions follow a survey before production. OPENFRAME is not affiliated with the estate.',
      sourceUrl: "https://www.dwell.com/article/elvis-presley-honeymoon-house-of-tomorrow-william-krisel-palm-springs-real-estate-028f0933",
      bpTitle: "OPENFRAME / SAMPLE / HONEYMOON", bpRight: "4,695 SQ FT / 3 STORIES",
      dimBottom: "≈66'-0\"", dimLeft: "≈50'-0\"",
      alt: "Concept blueprint for a three-level circular house inspired by the Honeymoon Hideaway, with round rooms around a central living room and fireplace, plus a pool on the right.",
      plan: {
      shell: [{ c: [310, 232, 82] }, { c: [310, 132, 50] }, { c: [176, 294, 58] }, { c: [444, 294, 58] }, { c: [310, 370, 40] }],
      zones: [
        { c: [310, 302, 142], kind: "deck" },
        { c: [310, 232, 82], kind: "tint" }, { c: [310, 132, 50], kind: "tint" },
        { c: [176, 294, 58], kind: "tint" }, { c: [444, 294, 58], kind: "tint" }, { c: [310, 370, 40], kind: "tint" },
        { p: [[470, 422], [520, 404], [575, 414], [606, 446], [590, 480], [536, 492], [486, 480], [456, 450]], kind: "pool" }
      ],
      rooms: [
        { c: [310, 232, 82], wall: false, name: "LIVING", at: [310, 220] },
        { c: [310, 132, 50], wall: false, name: "KITCHEN", sub: "round island", at: [310, 126] },
        { c: [176, 294, 58], wall: false, name: "OWNER SUITE", nameSize: 8.6, at: [176, 288] },
        { c: [444, 294, 58], wall: false, name: "GUEST SUITE", nameSize: 8.6, at: [444, 288] },
        { c: [310, 370, 40], wall: false, name: "ENTRY", at: [310, 370] }
      ],
      windows: [],
      doors: [door(296, 410, "se", 28)],
      extras: [
        '<g fill="none" stroke="#ff5722" stroke-width="1.8"><circle cx="310" cy="232" r="12"/><path d="M298 232h24M310 220v24"/></g>',
        '<g fill="none" stroke="#1547d8" stroke-width="1.2" stroke-opacity=".4" stroke-dasharray="4 5"><path d="M310 232V150M310 232H228M310 232H392M310 232L252 174M310 232L368 174"/></g>',
        '<g fill="none" stroke="#8ea6ff" stroke-width="6"><path d="M122 310A58 58 0 0 0 150 340M470 340A58 58 0 0 0 498 310M278 392A40 40 0 0 0 342 392M276 88A50 50 0 0 1 344 88"/></g>',
        '<path d="M288 416h44M282 424h56M276 432h68" fill="none" stroke="#1547d8" stroke-width="1.4"/>'
      ],
      notes: [
        note(310, 72, "FOUR ROUND PODS / WINGED ROOF / ROUND TERRACE", { size: 8.6 }),
        note(310, 262, "FIREPLACE", { size: 8.4, spacing: 0.5 }),
        note(536, 451, "POOL", { color: "#1547d8", weight: 500, spacing: 0.8, size: 10 }),
        note(176, 332, "OWNER POD", { size: 7.4 }),
        note(444, 332, "GUEST POD", { size: 7.4 })
      ]
    }
    },
    "monroe-house": {
      id: "monroe-house", group: "historic", area: 2624, stories: 1, finish: "complete", shape: "ortho", site: "easy",
      planId: "OF-HIST-MONROEHOUSE", factName: "Marilyn Monroe house (public record)", typeLabel: "Celebrity house", sourceLabel: "Public record sample",
      shortMeta: "2,624 sq ft / 1 story / public record",
      sampleNote: "Public-record base: 2,624 sq ft, 1 story, built 1929 in Brentwood, Los Angeles. Marilyn Monroe's only home that she owned herself. Robot replica study from public facts. Final dimensions follow a survey before production.",
      creditHtml: 'Public record: 2,624 sq ft, 4 bedrooms, 3 baths, built 1929 in Spanish Colonial Revival style. Sources: <a href="https://www.latimes.com/home/la-hm-hotprop-marilyn-monroe-20100913-story.html" target="_blank" rel="noopener">Los Angeles Times</a> and <a href="https://www.laconservancy.org/learn/historic-places/marilyn-monroes-house" target="_blank" rel="noopener">Los Angeles Conservancy</a>. Robot replica study from public facts; final dimensions follow a survey before production. OPENFRAME is not affiliated with the estate.',
      sourceUrl: "https://www.laconservancy.org/learn/historic-places/marilyn-monroes-house",
      bpTitle: "OPENFRAME / SAMPLE / MONROE HOUSE", bpRight: "2,624 SQ FT / 1 STORY",
      dimBottom: "≈52'-0\"", dimLeft: "≈34'-0\"",
      alt: "Concept blueprint for a one-story Spanish Colonial Revival house inspired by Marilyn Monroe's Brentwood home, with living, dining, kitchen, three bedrooms, a bath, a courtyard, an arched entry, and a pool.",
      plan: {
      shell: [{ r: [100, 120, 300, 240] }, { r: [500, 170, 110, 160], w: 3 }, { r: [400, 194, 100, 10], w: 2 }],
      zones: [
        { r: [100, 120, 300, 240], kind: "tint" },
        { r: [500, 170, 110, 160], kind: "tint" },
        { r: [400, 204, 100, 156], kind: "deck" },
        { r: [335, 368, 255, 42], kind: "deck" },
        { p: [[355, 426], [408, 406], [470, 408], [520, 426], [574, 430], [588, 458], [558, 480], [496, 478], [438, 472], [386, 460], [350, 444]], kind: "pool" }
      ],
      rooms: [
        { r: [100, 120, 130, 120], wall: false, name: "LIVING", sub: "fireplace", at: [113, 152], anchor: "start" },
        { r: [100, 240, 130, 120], wall: false, name: "DINING", sub: "courtyard side", at: [113, 272], anchor: "start" },
        room(230, 120, 100, 80, "KITCHEN"),
        room(230, 200, 100, 80, "BED 01"),
        room(230, 280, 100, 80, "BED 02"),
        room(330, 120, 70, 160, "ENTRY", "arched entry"),
        room(330, 280, 70, 80, "BATH"),
        { r: [500, 170, 110, 160], wall: false, name: "CASITA", sub: "guest house", at: [555, 248] },
        { r: [400, 204, 100, 156], wall: false, name: "COURTYARD", sub: "open to sky", at: [450, 274] }
      ],
      windows: [[135, 360, 190, 360], [250, 360, 300, 360], [520, 330, 555, 330], [568, 330, 595, 330], [610, 215, 610, 280], [530, 170, 580, 170], [100, 150, 100, 200], [100, 270, 100, 330], [140, 120, 190, 120], [250, 120, 290, 120], [500, 230, 500, 290]],
      doors: [door(336, 360, "ne", 28)],
      extras: [
        '<g fill="#f2f6fb" stroke="#1547d8" stroke-width="2"><rect x="298" y="106" width="26" height="14"/></g>',
        '<g fill="none" stroke="#1547d8" stroke-width="1.3" stroke-opacity=".5"><path d="M512 182h86M512 210h86M512 240h86M512 270h86M512 300h86"/></g>',
        '<rect x="330" y="360" width="62" height="18" fill="#f2f6fb" stroke="#1547d8" stroke-width="1.6"/>',
        '<path d="M342 378a20 20 0 0 1 40 0" fill="none" stroke="#ff5722" stroke-width="2"/>',
        '<path d="M352 388h20M344 394h36M338 400h48" fill="none" stroke="#1547d8" stroke-width="1.4"/>'
      ],
      notes: [
        note(350, 68, "TERRACOTTA ROOF / ARCHED ENTRY / BRICK CHIMNEY", { size: 8.8 }),
        note(470, 453, "POOL", { color: "#1547d8", weight: 500, spacing: 0.8, size: 10 }),
        note(450, 382, "PATIO", { size: 7.6, color: "#a7622a", weight: 500 })
      ]
    }
    },
    "nat-king-cole": {
      id: "nat-king-cole", group: "historic", area: 6800, stories: 2, finish: "complete", shape: "angles", site: "easy",
      planId: "OF-HIST-NATKINGCOLE", factName: "Nat King Cole house (public record)", typeLabel: "Celebrity house", sourceLabel: "Public record sample",
      shortMeta: "6,800 sq ft / 2 stories / public record",
      sampleNote: "Public-record base: 6,800 sq ft, 2 stories, built 1924 in Hancock Park, Los Angeles. Nat King Cole bought the house in 1948. Robot replica study from public facts. Final dimensions follow a survey before production.",
      creditHtml: 'Public record: 6,800 sq ft, five bedrooms, a library, and a guest house, built 1924 in English Tudor style. Sources: <a href="https://www.latimes.com/archives/la-xpm-1999-jul-18-re-56977-story.html" target="_blank" rel="noopener">Los Angeles Times</a> and <a href="https://la.curbed.com/2018/12/20/18140283/nat-king-cole-house-los-angeles-housing-segregation" target="_blank" rel="noopener">Curbed LA</a>. Robot replica study from public facts; final dimensions follow a survey before production. OPENFRAME is not affiliated with the estate.',
      sourceUrl: "https://www.latimes.com/archives/la-xpm-1999-jul-18-re-56977-story.html",
      bpTitle: "OPENFRAME / SAMPLE / COLE HOUSE", bpRight: "6,800 SQ FT / 2 STORIES",
      dimBottom: "≈64'-0\"", dimLeft: "≈46'-0\"",
      alt: "Concept blueprint for a two-story brick Tudor house inspired by Nat King Cole's Hancock Park home, with living, dining, library, kitchen, great hall, stair hall, three front gables, and a stone arch entry.",
      plan: {
      shell: { p: [[130, 100], [590, 100], [590, 405], [440, 405], [440, 360], [420, 360], [420, 432], [300, 432], [300, 360], [280, 360], [280, 400], [130, 400]] },
      zones: [
        { p: [[130, 100], [590, 100], [590, 405], [440, 405], [440, 360], [420, 360], [420, 432], [300, 432], [300, 360], [280, 360], [280, 400], [130, 400]], kind: "tint" }
      ],
      rooms: [
        room(130, 100, 150, 152, "LIVING", "fireplace"),
        room(130, 252, 150, 148, "DINING", "front gable"),
        room(440, 100, 150, 152, "LIBRARY", "panelled study"),
        room(440, 252, 150, 153, "KITCHEN", "front gable"),
        { r: [300, 100, 120, 160], wall: false, name: "GREAT HALL", sub: "double height", at: [360, 170] },
        room(300, 252, 120, 180, "STAIR HALL", "stone arch entry")
      ],
      windows: [[165, 100, 220, 100], [330, 100, 390, 100], [495, 100, 550, 100], [130, 140, 130, 210], [130, 290, 130, 350], [590, 140, 590, 210], [590, 290, 590, 350], [165, 400, 230, 400], [470, 405, 530, 405], [555, 405, 575, 405]],
      doors: [door(340, 432, "ne", 28)],
      extras: [
        '<g fill="#f2f6fb" stroke="#1547d8" stroke-width="2"><rect x="142" y="84" width="28" height="16"/><rect x="550" y="84" width="28" height="16"/></g>',
        '<g fill="#c9c2b4" stroke="#1547d8" stroke-width="1.5"><rect x="292" y="408" width="10" height="24"/><rect x="418" y="408" width="10" height="24"/></g>',
        '<path d="M310 444h100M304 450h112M310 458h100" fill="none" stroke="#1547d8" stroke-width="1.4"/>'
      ],
      notes: [
        note(360, 68, "THREE STEEP FRONT GABLES / STONE ARCH ENTRY / BRICK CHIMNEYS", { size: 8.4 })
      ]
    }
    },
    "dinah-shore": {
      id: "dinah-shore", group: "historic", area: 7022, stories: 1, finish: "complete", shape: "ortho", site: "easy",
      planId: "OF-HIST-DINAHSHORE", factName: "Dinah Shore estate (public record)", typeLabel: "Celebrity house", sourceLabel: "Public record sample",
      shortMeta: "7,022 sq ft / 1 story / public record",
      sampleNote: "Public-record base: 7,022 sq ft, 1 story, built 1964 in Palm Springs, California for Dinah Shore. Robot replica study from public facts. Final dimensions follow a survey before production.",
      creditHtml: 'Public record: 7,022 sq ft, 6 bedrooms, 7.5 baths, built 1964, architect Donald Wexler. Sources: <a href="https://www.palmspringslife.com/arts-culture/what-you-didnt-know-about-famous-celebrity-homes-in-palm-springs" target="_blank" rel="noopener">Palm Springs Life</a> and <a href="https://www.atomic-ranch.com/architecture-design/house-tours/dinah-shore-estate" target="_blank" rel="noopener">Atomic Ranch</a>. Robot replica study from public facts; final dimensions follow a survey before production. OPENFRAME is not affiliated with the estate.',
      sourceUrl: "https://www.palmspringslife.com/arts-culture/what-you-didnt-know-about-famous-celebrity-homes-in-palm-springs",
      bpTitle: "OPENFRAME / SAMPLE / DINAH SHORE", bpRight: "7,022 SQ FT / 1 STORY",
      dimBottom: "≈88'-0\"", dimLeft: "≈54'-0\"",
      alt: "Concept blueprint for a one-story desert-modern estate inspired by Dinah Shore's Palm Springs house, with living, dining and bar, kitchen, three bedrooms, an entry, a deep flat overhang, and a pool in front.",
      plan: {
      shell: { r: [90, 140, 500, 190] },
      zones: [
        { r: [90, 140, 500, 190], kind: "tint" },
        { r: [510, 140, 80, 190], kind: "stone" },
        { r: [92, 336, 498, 54], kind: "deck" },
        { r: [160, 392, 300, 96], rx: 20, kind: "pool" }
      ],
      rooms: [
        room(90, 140, 150, 190, "LIVING", "sunken / glass wall"),
        { r: [240, 140, 100, 105], wall: false, name: "DINING", sub: "+ bar", at: [290, 184] },
        { r: [240, 245, 100, 85], wall: false, name: "KITCHEN", sub: "flat roof", at: [290, 285] },
        { r: [340, 140, 90, 190], wall: false, name: "ENTRY", sub: "glass doors", at: [385, 225] },
        room(430, 140, 80, 95, "BED 01"),
        room(430, 235, 80, 95, "BED 02"),
        room(510, 140, 80, 95, "BED 03"),
        room(510, 235, 80, 95, "BATH")
      ],
      windows: [[110, 330, 215, 330], [258, 330, 326, 330], [402, 330, 424, 330], [120, 140, 190, 140], [270, 140, 330, 140], [460, 140, 490, 140], [530, 140, 570, 140], [90, 180, 90, 290], [590, 180, 590, 290]],
      doors: [door(360, 330, "se", 28)],
      extras: [
        '<path d="M82 358H598M82 132V358M598 132V358M82 132H598" fill="none" stroke="#ff5722" stroke-width="1.4" stroke-dasharray="7 6"/>',
        '<g fill="#f2f6fb" stroke="#1547d8" stroke-width="1.6"><rect x="89" y="354" width="7" height="7"/><rect x="224" y="354" width="7" height="7"/><rect x="350" y="354" width="7" height="7"/><rect x="476" y="354" width="7" height="7"/><rect x="585" y="354" width="7" height="7"/></g>'
      ],
      notes: [
        note(300, 100, "FLAT ROOF OVERHANG / STEEL POSTS / STONE END WALL", { size: 8.4 }),
        note(310, 446, "POOL", { color: "#1547d8", weight: 500, spacing: 0.8, size: 10 })
      ]
    }
    },
    "bing-crosby": {
      id: "bing-crosby", group: "historic", area: 7132, stories: 2, finish: "complete", shape: "ortho", site: "easy",
      planId: "OF-HIST-BINGCROSBY", factName: "Bing Crosby house (public record)", typeLabel: "Celebrity house", sourceLabel: "Public record sample",
      shortMeta: "7,132 sq ft / 2 stories / public record",
      sampleNote: "Public-record base: 7,132 sq ft, 2 stories, built in 1936 in Toluca Lake, Los Angeles for Bing Crosby and rebuilt after a 1943 fire. Robot replica study from public facts. Final dimensions follow a survey before production.",
      creditHtml: 'Public record: 7,132 sq ft, 6 bedrooms, 5.5 baths, five fireplaces. Built in 1936 and rebuilt after a 1943 fire. Sources: <a href="https://www.latimes.com/la-hmw-hotpropcrosby2-2009sep02-story.html" target="_blank" rel="noopener">Los Angeles Times</a> and <a href="https://tolucalake.com/2018/09/the-crosby-chronicles/" target="_blank" rel="noopener">Toluca Lake Magazine</a>. Robot replica study from public facts; final dimensions follow a survey before production. OPENFRAME is not affiliated with the estate.',
      sourceUrl: "https://www.latimes.com/la-hmw-hotpropcrosby2-2009sep02-story.html",
      bpTitle: "OPENFRAME / SAMPLE / BING CROSBY", bpRight: "7,132 SQ FT / 2 STORIES",
      dimBottom: "≈66'-0\"", dimLeft: "≈42'-0\"",
      alt: "Concept blueprint for a two-story Colonial Revival house inspired by Bing Crosby's Toluca Lake estate, with living, dining, entry hall, stair, library, billiards room, den, a columned portico, and end chimneys.",
      plan: {
      shell: [{ r: [170, 110, 340, 240] }, { r: [60, 250, 110, 110], w: 3 }, { r: [510, 270, 90, 80], w: 3 }],
      zones: [
        { r: [170, 110, 340, 240], kind: "tint" },
        { r: [60, 250, 110, 110], kind: "tint" },
        { r: [510, 270, 90, 80], kind: "tint" },
        { r: [166, 350, 348, 44], kind: "deck" }
      ],
      rooms: [
        room(170, 110, 130, 135, "LIVING", "marble fireplace"),
        room(170, 245, 130, 105, "DINING", "porch doors"),
        room(300, 110, 80, 145, "ENTRY HALL", "center hall"),
        room(300, 255, 80, 95, "STAIR", "to 6 bedrooms"),
        room(380, 110, 130, 135, "LIBRARY", "five fireplaces"),
        room(380, 245, 80, 105, "BILLIARDS"),
        room(460, 245, 50, 105, "DEN", "wet bar"),
        { r: [60, 250, 110, 110], wall: false, name: "GARAGE", sub: "one story", at: [115, 300] },
        { r: [510, 270, 90, 80], wall: false, name: "SUNROOM", sub: "side wing", at: [555, 304] }
      ],
      windows: [[195, 110, 250, 110], [410, 110, 475, 110], [170, 150, 170, 210], [510, 150, 510, 210], [190, 350, 265, 350], [395, 350, 440, 350], [525, 350, 550, 350], [562, 350, 590, 350], [550, 270, 575, 270]],
      doors: [door(326, 350, "ne", 28)],
      extras: [
        '<g fill="#f2f6fb" stroke="#1547d8" stroke-width="2"><rect x="178" y="94" width="26" height="16"/><rect x="476" y="94" width="26" height="16"/></g>',
        '<path d="M166 394H514" fill="none" stroke="#1547d8" stroke-width="2.2"/>',
        '<g fill="#f2f6fb" stroke="#1547d8" stroke-width="1.8"><rect x="174" y="380" width="8" height="8"/><rect x="238" y="380" width="8" height="8"/><rect x="302" y="380" width="8" height="8"/><rect x="366" y="380" width="8" height="8"/><rect x="430" y="380" width="8" height="8"/><rect x="492" y="380" width="8" height="8"/></g>',
        '<path d="M308 396h68M302 404h80M296 412h92" fill="none" stroke="#1547d8" stroke-width="1.5"/>',
        '<g fill="#f2f6fb" stroke="#1547d8" stroke-width="1.6"><rect x="76" y="352" width="24" height="12"/><rect x="104" y="352" width="24" height="12"/><rect x="132" y="352" width="24" height="12"/></g>',
        '<path d="M60 470C62 424 108 398 170 398H300" fill="none" stroke="#1547d8" stroke-width="1.2" stroke-dasharray="6 5" stroke-opacity=".6"/>'
      ],
      notes: [
        note(350, 72, "WHITE CLAPBOARD / COLUMNED PORCH / BRICK END CHIMNEYS", { size: 8.4 }),
        note(555, 476, "CURVED DRIVE TO GARAGE", { size: 7.8, color: "#1547d8", weight: 500 }),
        note(250, 432, "FULL-WIDTH PORCH", { size: 7.4 })
      ]
    }
    },
    "capone-estate": {
      id: "capone-estate", group: "historic", area: 6077, stories: 2, finish: "complete", shape: "angles", site: "easy",
      planId: "OF-HIST-CAPONE", factName: "Al Capone Miami Beach estate (public record)", typeLabel: "Celebrity house", sourceLabel: "Public record sample",
      shortMeta: "6,077 sq ft / 2 stories / public record",
      sampleNote: "Public-record base: 6,077 sq ft main house, 2 stories, built in 1922 on Palm Island, Miami Beach. Demolished in 2023. Robot replica study from public facts. Final dimensions follow a survey before production.",
      creditHtml: 'Public record: 6,077 sq ft main house, 2 stories, built in 1922 in Mediterranean Revival style, bought by Al Capone in 1928. Demolished in 2023. Sources: <a href="https://miamibeach.novusagenda.com/agendapublic/AttachmentViewer.ashx?AttachmentID=56898&ItemID=25797" target="_blank" rel="noopener">Miami Beach designation report</a> and <a href="https://www.miamiherald.com/news/business/real-estate-news/article268588727.html" target="_blank" rel="noopener">Miami Herald</a>. Robot replica study from public facts; final dimensions follow a survey before production. OPENFRAME is not affiliated with the estate.',
      sourceUrl: "https://www.miamiherald.com/news/business/real-estate-news/article268588727.html",
      bpTitle: "OPENFRAME / SAMPLE / CAPONE ESTATE", bpRight: "6,077 SQ FT / 2 STORIES",
      dimBottom: "≈70'-0\"", dimLeft: "≈45'-0\"",
      alt: "Concept blueprint for Al Capone's Miami Beach estate on Palm Island, with a two-story main block, one-story guest wing, living room, dining room, kitchen, library, entry hall, front porch, a 60-ft pool, cabana, and gatehouse.",
      plan: {
      shell: [{ r: [120, 95, 310, 145] }, { r: [120, 240, 150, 130], w: 3.5 }, { r: [460, 140, 140, 230], w: 3.5 }, { r: [470, 390, 100, 58], w: 2.5 }, { r: [75, 400, 70, 55], w: 2.5 }],
      zones: [
        { r: [120, 95, 310, 145], kind: "tint" },
        { r: [120, 240, 150, 130], kind: "tint" },
        { r: [460, 140, 140, 230], kind: "tint" },
        { r: [255, 240, 205, 160], kind: "deck" },
        { r: [278, 268, 160, 78], rx: 8, kind: "pool" },
        { r: [470, 390, 100, 58], kind: "stone" },
        { r: [75, 400, 70, 55], kind: "stone" },
        { r: [80, 250, 40, 150], kind: "garden" }
      ],
      rooms: [
        room(120, 95, 150, 125, "LIVING", "loggia"),
        room(120, 220, 150, 150, "DINING", "pool view"),
        room(270, 95, 160, 75, "KITCHEN"),
        { r: [270, 170, 70, 70], wall: false, name: "ENTRY", sub: "hall", at: [305, 198] },
        room(340, 170, 90, 70, "LIBRARY"),
        room(460, 140, 140, 110, "GUEST SUITE", "one story"),
        room(460, 250, 140, 120, "BATH"),
        { r: [470, 390, 100, 58], wall: false, name: "CABANA", at: [520, 420] },
        { r: [75, 400, 70, 55], wall: false, name: "GATE", sub: "house", at: [110, 424] }
      ],
      windows: [[150, 95, 200, 95], [300, 95, 360, 95], [120, 130, 120, 190], [120, 270, 120, 330], [270, 280, 270, 340], [490, 140, 560, 140], [600, 180, 600, 240], [600, 280, 600, 340], [460, 180, 460, 230], [460, 290, 460, 340], [360, 240, 420, 240]],
      doors: [door(300, 240, "ne", 26)],
      extras: [
        '<circle cx="360" cy="300" r="9" fill="none" stroke="#ffffff" stroke-width="3"/><circle cx="360" cy="300" r="9" fill="none" stroke="#1547d8" stroke-width="1.4"/>',
        '<g fill="#f2f6fb" stroke="#1547d8" stroke-width="1.8"><rect x="238" y="474" width="10" height="16"/><rect x="332" y="474" width="10" height="16"/></g>',
        '<path d="M248 480H332" fill="none" stroke="#1547d8" stroke-width="1.4" stroke-dasharray="4 4"/>',
        '<path d="M258 490V402M322 490V402" fill="none" stroke="#1547d8" stroke-width="1.2" stroke-dasharray="5 5" stroke-opacity=".55"/>'
      ],
      notes: [
        note(360, 76, "RED TILE ROOF / COURTYARD POOL / PALM ISLAND WATERFRONT", { size: 8.4 }),
        note(358, 330, "60 FT POOL", { color: "#1547d8", weight: 500, spacing: 0.6, size: 9.4 }),
        note(290, 466, "ENTRY GATE", { size: 7.6 }),
        note(360, 496, "DEMOLISHED 2023 / PUBLIC RECORD STUDY", { size: 8 })
      ]
    }
    },
    "anastasia-fortress": {
      id: "anastasia-fortress", group: "historic", area: 6529, stories: 3, finish: "complete", shape: "angles", site: "tight",
      planId: "OF-HIST-ANASTASIA", factName: "Albert Anastasia cliffside fortress (public record)", typeLabel: "Celebrity house", sourceLabel: "Public record sample",
      shortMeta: "6,529 sq ft / 3 stories / public record",
      sampleNote: "Public-record base: 6,529 sq ft, 3 levels, built in 1947 on the Palisades in Fort Lee, New Jersey. Some auction records list 8,551 sq ft. Robot replica study from public facts. Final dimensions follow a survey before production.",
      creditHtml: 'Public record: 6,529 sq ft, 3 levels, 7 bedrooms, built in 1947 in Italianate style on 1.2 acres atop the Palisades. Some auction records list 8,551 sq ft. Sources: <a href="https://www.guernseys.com/v2/anastasia.html" target="_blank" rel="noopener">Guernsey\'s</a> and <a href="https://www.nj.com/bergen/2017/11/clifftop_mansion_of_famed_mafia_kingpin_sure_to_be_a_hit_with_homebuyers.html" target="_blank" rel="noopener">NJ.com</a>. Robot replica study from public facts; final dimensions follow a survey before production. OPENFRAME is not affiliated with the estate.',
      sourceUrl: "https://www.guernseys.com/v2/anastasia.html",
      bpTitle: "OPENFRAME / SAMPLE / ANASTASIA FORTRESS", bpRight: "6,529 SQ FT / 3 STORIES",
      dimBottom: "≈65'-0\"", dimLeft: "≈48'-0\"",
      alt: "Concept blueprint for Albert Anastasia's cliffside mansion in Fort Lee, with a three-level main block, thick stone walls, living room, dining room, kitchen, library, great hall, garage wing, a front terrace, and a pool.",
      plan: {
      shell: [{ r: [170, 100, 280, 230], w: 5 }, { r: [100, 190, 70, 140], w: 3.5 }, { r: [450, 220, 140, 160], w: 3.5 }, { r: [270, 330, 80, 32], w: 3 }],
      zones: [
        { r: [170, 100, 280, 230], kind: "tint" },
        { r: [100, 190, 70, 140], kind: "tint" },
        { r: [450, 220, 140, 160], kind: "tint" },
        { r: [100, 362, 350, 58], kind: "stone" },
        { r: [110, 432, 195, 54], rx: 20, kind: "pool" },
        { r: [270, 330, 80, 32], kind: "stone" }
      ],
      rooms: [
        room(170, 100, 105, 125, "LIVING", "stone fireplace"),
        room(170, 225, 105, 105, "DINING", "city view"),
        room(345, 100, 105, 125, "LIBRARY", "panelled"),
        room(345, 225, 105, 105, "KITCHEN"),
        { r: [275, 100, 70, 230], wall: false, name: "GREAT HALL", sub: "three levels", at: [310, 180] },
        { r: [100, 190, 70, 140], wall: false, name: "WEST WING", sub: "stone bay", at: [135, 250] },
        { r: [450, 220, 140, 160], wall: false, name: "GARAGE", sub: "service wing", at: [520, 300] },
        { r: [100, 362, 350, 58], wall: false, name: "TERRACE", sub: "skyline view", at: [190, 393] }
      ],
      windows: [[200, 100, 250, 100], [290, 100, 320, 100], [360, 100, 420, 100], [170, 140, 170, 200], [170, 260, 170, 310], [450, 140, 450, 200], [590, 260, 590, 330], [195, 330, 245, 330], [365, 330, 415, 330], [490, 380, 520, 380], [540, 380, 570, 380]],
      doors: [door(296, 330, "ne", 28)],
      extras: [
        '<g fill="#f2f6fb" stroke="#1547d8" stroke-width="1.8"><rect x="274" y="346" width="8" height="14"/><rect x="338" y="346" width="8" height="14"/></g>',
        '<g fill="none" stroke="#1547d8" stroke-width="1.1" stroke-opacity=".25"><path d="M150 362V420M210 362V420M270 362V420M330 362V420M390 362V420"/><path d="M100 391H450"/></g>',
        '<path d="M280 420h50M274 426h62M268 432h74" fill="none" stroke="#1547d8" stroke-width="1.4"/>',
        '<path d="M70 124C58 230 62 350 86 476" fill="none" stroke="#1547d8" stroke-width="1.4" stroke-dasharray="6 5" stroke-opacity=".55"/>',
        '<path d="M372 492C440 488 498 472 520 424C532 398 534 384 540 386" fill="none" stroke="#1547d8" stroke-width="1.2" stroke-dasharray="6 5" stroke-opacity=".55"/>',
        '<g fill="#f2f6fb" stroke="#1547d8" stroke-width="2"><rect x="190" y="84" width="26" height="16"/><rect x="404" y="84" width="26" height="16"/></g>'
      ],
      notes: [
        note(320, 72, "THICK STONE WALLS / SPANISH TILE ROOF / CLIFF EDGE", { size: 8.4 }),
        note(207, 464, "POOL", { color: "#1547d8", weight: 500, spacing: 0.8, size: 10 })
      ]
    }
    },
    "graceland": {
      id: "graceland", group: "historic", area: 17552, stories: 2, finish: "complete", shape: "angles", site: "easy",
      planId: "OF-HIST-GRACELAND", factName: "Graceland (public record)", typeLabel: "Celebrity house", sourceLabel: "Public record sample",
      shortMeta: "17,552 sq ft / 2 stories / public record",
      sampleNote: "Public-record base: 17,552 sq ft today, 2 stories plus a basement, built in 1939 in Memphis, Tennessee. It was 10,266 sq ft when Elvis Presley bought it in 1957. A National Historic Landmark. Robot replica study from public facts. Final dimensions follow a survey before production.",
      creditHtml: 'Public record: 17,552 sq ft today, 2 stories plus a basement, built in 1939 in Classical Revival style on 13.8 acres. Bought by Elvis Presley in 1957. Sources: <a href="https://npgallery.nps.gov/NRHP/GetAsset/NHLS/91001585_text" target="_blank" rel="noopener">NPS National Historic Landmark nomination</a> and <a href="https://www.graceland.com/blog/posts/elvis-presleys-graceland-by-the-numbers" target="_blank" rel="noopener">Graceland</a>. Robot replica study from public facts; final dimensions follow a survey before production. OPENFRAME is not affiliated with the estate.',
      sourceUrl: "https://npgallery.nps.gov/NRHP/GetAsset/NHLS/91001585_text",
      bpTitle: "OPENFRAME / SAMPLE / GRACELAND", bpRight: "17,552 SQ FT / 2 STORIES",
      dimBottom: "≈86'-0\"", dimLeft: "≈56'-0\"",
      alt: "Concept blueprint for Graceland, with a two-story central block, one-story north and south wings, living and music room, dining room, entry, library, owner suite, guest suite, bath, kitchen, a columned portico, a pool, and a pool house.",
      plan: {
      shell: [{ r: [250, 100, 220, 220], w: 4 }, { r: [110, 160, 140, 160], w: 3 }, { r: [470, 160, 150, 160], w: 3 }, { r: [295, 320, 130, 52], w: 3 }, { r: [550, 420, 70, 60], w: 2.5 }],
      zones: [
        { r: [250, 100, 220, 220], kind: "tint" },
        { r: [110, 160, 140, 160], kind: "tint" },
        { r: [470, 160, 150, 160], kind: "tint" },
        { r: [295, 320, 130, 52], kind: "stone" },
        { r: [395, 414, 135, 62], rx: 6, kind: "pool" },
        { r: [550, 420, 70, 60], kind: "stone" }
      ],
      rooms: [
        room(250, 100, 220, 115, "LIVING", "music room"),
        room(250, 215, 80, 105, "DINING"),
        { r: [330, 215, 60, 105], wall: false, name: "ENTRY", sub: "stair", at: [360, 262] },
        room(390, 215, 80, 105, "LIBRARY"),
        room(110, 160, 140, 80, "OWNER SUITE", "suite"),
        room(110, 240, 140, 80, "BATH"),
        room(470, 160, 150, 80, "KITCHEN", "service"),
        room(470, 240, 150, 80, "GUEST SUITE"),
        { r: [550, 420, 70, 60], wall: false, name: "POOL", sub: "house", at: [585, 446] }
      ],
      windows: [[280, 100, 330, 100], [390, 100, 440, 100], [250, 140, 250, 190], [470, 140, 470, 190], [130, 320, 200, 320], [500, 320, 570, 320], [260, 320, 285, 320], [430, 320, 455, 320], [110, 200, 110, 250], [620, 200, 620, 250]],
      doors: [door(344, 320, "ne", 28)],
      extras: [
        '<g fill="#f2f6fb" stroke="#1547d8" stroke-width="2"><rect x="258" y="84" width="26" height="16"/><rect x="438" y="84" width="26" height="16"/></g>',
        '<g fill="#f2f6fb" stroke="#1547d8" stroke-width="2"><rect x="303" y="362" width="9" height="9"/><rect x="338" y="362" width="9" height="9"/><rect x="374" y="362" width="9" height="9"/><rect x="409" y="362" width="9" height="9"/></g>',
        '<path d="M295 372H425M330 378h60M324 386h72M318 394h84" fill="none" stroke="#1547d8" stroke-width="1.4"/>',
        '<ellipse cx="205" cy="440" rx="86" ry="46" fill="none" stroke="#1547d8" stroke-width="1.3" stroke-dasharray="6 5" stroke-opacity=".6"/>'
      ],
      notes: [
        note(360, 72, "LIMESTONE / FOUR-COLUMN PORTICO / SIDE WINGS", { size: 8.4 }),
        note(360, 349, "PORTICO", { size: 8.2 }),
        note(462, 450, "POOL", { color: "#1547d8", weight: 500, spacing: 0.8, size: 10 }),
        note(205, 444, "CIRCULAR DRIVE", { size: 8.2 })
      ]
    }
    },
    "breakwater": {
      id: "breakwater", group: "future", area: 2100, stories: 2, finish: "complete", shape: "complex", site: "remote",
      planId: "OF-CONCEPT-MAINSAIL", factName: "Mainsail (concept)", typeLabel: "Original concept model", sourceLabel: "Available concept sample",
      shortMeta: "2,100 sq ft / 2 stories / concept",
      sampleNote: "Available OPENFRAME Signature Collection model. 2,100 sq ft, 2 stories, private ocean flagship. Not built; all numbers are planning targets.",
      creditHtml: 'Available OPENFRAME Signature Collection model, 18 December 2026. Not built; planning targets only. No public record.',
      bpTitle: "OPENFRAME / SIGNATURE / MAINSAIL", bpRight: "2,100 SQ FT / 2 STORIES",
      dimBottom: "≈45'-0\"", dimLeft: "≈24'-0\"",
      alt: "Concept blueprint for Mainsail, a private two-story ocean house on a hydrofoil platform with an owner suite, guest suite, bath, kitchen, a glass living salon, side decks, and a drone pad.",
      plan: {
      shell: { p: [[132, 170], [430, 170], [488, 204], [502, 244], [488, 284], [430, 318], [132, 318]] },
      zones: [
        { p: [[90, 146], [438, 146], [524, 194], [548, 244], [524, 294], [438, 342], [90, 342]], kind: "deck" },
        { p: [[132, 170], [430, 170], [488, 204], [502, 244], [488, 284], [430, 318], [132, 318]], kind: "tint" },
        { p: [[94, 138], [444, 138], [536, 190], [560, 244], [536, 298], [444, 350], [94, 350]], kind: "dashed" }
      ],
      rooms: [
        room(132, 170, 104, 74, "OWNER SUITE"),
        room(132, 244, 104, 74, "GUEST SUITE"),
        room(236, 170, 94, 74, "BATH"),
        room(236, 244, 94, 74, "KITCHEN"),
        { p: [[330, 170], [430, 170], [488, 204], [502, 244], [488, 284], [430, 318], [330, 318]], wall: false, name: "LIVING", sub: "glass salon", at: [402, 238] }
      ],
      windows: [[352, 170, 420, 170], [336, 318, 372, 318], [132, 190, 132, 224], [132, 264, 132, 298], [276, 318, 306, 318]],
      doors: [door(388, 318, "se", 28)],
      extras: [
        '<g fill="none" stroke="#1547d8" stroke-width="1.6"><path d="M330 170V318"/></g>',
        '<g fill="none" stroke="#ff5722" stroke-width="1.8"><circle cx="516" cy="278" r="26"/><circle cx="516" cy="278" r="15" stroke-dasharray="4 4"/><path d="M516 262v32M500 278h32"/></g>',
        '<g fill="#e8f0ff" stroke="#1547d8" stroke-width="1.8"><path d="M512 98H612L632 116L612 134H512Z"/><path d="M528 106h70M528 126h70" fill="none"/></g>',
        '<path d="M498 90H636M498 142H636" fill="none" stroke="#1547d8" stroke-width="1.2" stroke-opacity=".5"/>',
        '<g fill="none" stroke="#1547d8" stroke-width="1.4" stroke-opacity=".65"><rect x="176" y="346" width="54" height="9" rx="4.5"/><rect x="300" y="346" width="54" height="9" rx="4.5"/></g>'
      ],
      notes: [
        note(300, 68, "CURVED SHELL POD / WRAP TEAK DECK / SOLAR WING ROOF", { size: 8.2 }),
        note(574, 86, "YACHT SLIP", { size: 8.2, color: "#1547d8", weight: 500 }),
        note(516, 282, "DRONE", { size: 7.6, color: "#b43a10", weight: 500 }),
        note(236, 366, "HYDROFOIL LEGS BELOW", { size: 8, color: "#1547d8", weight: 500 })
      ]
    }
    },
    "canopy": {
      id: "canopy", group: "future", area: 2200, stories: 2, finish: "complete", shape: "angles", site: "tight",
      planId: "OF-CONCEPT-SKYCOURT", factName: "Skycourt (concept)", typeLabel: "Original concept model", sourceLabel: "Available concept sample",
      shortMeta: "2,200 sq ft / 2 stories / concept",
      sampleNote: "Available OPENFRAME Signature Collection model. 2,200 sq ft, 2 stories, private sky court with car lift. Not built; all numbers are planning targets.",
      creditHtml: 'Available OPENFRAME Signature Collection model, 18 December 2026. Not built; planning targets only. No public record.',
      bpTitle: "OPENFRAME / SIGNATURE / SKYCOURT", bpRight: "2,200 SQ FT / 2 STORIES",
      dimBottom: "≈46'-0\"", dimLeft: "≈40'-0\"",
      alt: "Concept blueprint for Skycourt, a private two-story sky-court house under a retractable glass roof, with living, chef's kitchen, studio, two bedrooms, bath, entry, a glass car lift, and a cantilever pool.",
      plan: {
      shell: { r: [100, 90, 410, 262], w: 4 },
      zones: [
        { r: [100, 90, 410, 262], kind: "tint" },
        { r: [210, 160, 140, 140], kind: "sky" },
        { r: [82, 100, 12, 240], kind: "garden" },
        { r: [100, 76, 410, 10], kind: "garden" },
        { r: [420, 372, 180, 86], rx: 8, kind: "pool" },
        { r: [94, 82, 422, 276], kind: "dashed" }
      ],
      rooms: [
        { r: [100, 90, 110, 210], wall: false, name: "LIVING", sub: "opens to sky court", at: [155, 190] },
        room(210, 90, 140, 70, "KITCHEN", "chef's table"),
        { r: [210, 300, 140, 52], wall: false, name: "ENTRY", at: [280, 330] },
        room(100, 300, 110, 52, "STUDIO"),
        room(350, 90, 160, 60, "BED 01"),
        room(350, 150, 160, 60, "BED 02"),
        room(350, 210, 160, 45, "BATH"),
        { r: [350, 255, 160, 97], wall: false, name: "CAR LIFT", sub: "glass shaft", at: [430, 280] }
      ],
      windows: [[130, 90, 190, 90], [230, 90, 330, 90], [370, 90, 470, 90], [100, 120, 100, 180], [100, 220, 100, 270], [510, 120, 510, 190], [510, 165, 510, 195], [510, 220, 510, 250], [100, 310, 100, 335], [210, 300, 210, 340], [350, 300, 350, 340]],
      doors: [door(264, 352, "se", 28)],
      extras: [
        '<g fill="none" stroke="#1547d8" stroke-width="1.8"><rect x="358" y="306" width="46" height="22" rx="6"/><rect x="438" y="306" width="46" height="22" rx="6"/><path d="M368 312h24M368 320h24M448 312h24M448 320h24" stroke-width="1.2"/></g>',
        '<g fill="none" stroke="#ff5722" stroke-width="1.4" stroke-dasharray="5 5"><path d="M210 170H350M220 160V300M340 160V300"/></g>',
        '<path d="M210 300V352M350 255V352M210 160V300M210 160H350" fill="none" stroke="#1547d8" stroke-width="1.6"/>',
        '<path d="M96 366H250M306 366H410" fill="none" stroke="#1547d8" stroke-width="5"/>',
        '<path d="M268 358V484M288 358V484" fill="none" stroke="#1547d8" stroke-width="1.2" stroke-dasharray="5 5" stroke-opacity=".6"/>',
        '<path d="M70 484H640" fill="none" stroke="#1547d8" stroke-width="1.3" stroke-opacity=".5"/>'
      ],
      notes: [
        note(300, 68, "MASS TIMBER / RETRACTABLE GLASS ROOF / ROOFTOP GARDENS", { size: 8.2 }),
        note(280, 232, "SKY COURT", { cls: "bp-label", size: 11, color: "#111315" }),
        note(280, 248, "retractable glass roof", { size: 8.2, spacing: 0.4 }),
        note(516, 421, "CANTILEVER POOL", { color: "#1547d8", weight: 500, spacing: 0.6, size: 9.4 }),
        note(76, 468, "STREET", { anchor: "start", size: 7.6, color: "#1547d8" })
      ]
    }
    },
    "dune": {
      id: "dune", group: "future", area: 1600, stories: 1, finish: "complete", shape: "complex", site: "remote",
      planId: "OF-CONCEPT-SOLSTICE", factName: "Solstice (concept)", typeLabel: "Original concept model", sourceLabel: "Available concept sample",
      shortMeta: "1,600 sq ft / 1 story / concept",
      sampleNote: "Available OPENFRAME Signature Collection model. 1,600 sq ft, 1 story, private solar observatory. Not built; all numbers are planning targets.",
      creditHtml: 'Available OPENFRAME Signature Collection model, 18 December 2026. Not built; planning targets only. No public record.',
      bpTitle: "OPENFRAME / SIGNATURE / SOLSTICE", bpRight: "1,600 SQ FT / 1 STORY",
      dimBottom: "≈50'-0\"", dimLeft: "≈36'-0\"",
      alt: "Concept blueprint for Solstice, a private one-story desert observatory house with living, kitchen, dining, owner suite, guest suite, bath and plant room, a round glass oculus observatory, a tilted solar-skin roof, and an infinity pool.",
      plan: {
      shell: [{ r: [110, 90, 280, 230], w: 4 }, { c: [462, 196, 66], w: 3.5 }, { c: [478, 332, 38], w: 3 }],
      zones: [
        { r: [110, 90, 280, 230], kind: "tint" },
        { c: [462, 196, 66], kind: "tint" },
        { c: [478, 332, 38], kind: "tint" },
        { r: [84, 342, 326, 66], kind: "stone" },
        { p: [[84, 410], [546, 410], [546, 220], [606, 220], [606, 468], [84, 468]], kind: "pool" },
        { p: [[92, 74], [432, 88], [420, 342], [92, 330]], kind: "dashed" }
      ],
      rooms: [
        room(110, 90, 105, 100, "OWNER SUITE"),
        room(215, 90, 65, 100, "BATH / PLANT"),
        room(280, 90, 110, 100, "GUEST SUITE"),
        room(110, 190, 105, 130, "LIVING", "glass wall"),
        room(215, 190, 85, 130, "DINING", "canyon view"),
        room(300, 190, 90, 130, "KITCHEN", "stone bench"),
        { c: [462, 196, 66], wall: false, name: "OBSERVATORY", sub: "glass dome", at: [462, 194] },
        { c: [478, 332, 38], wall: false, name: "DOME 02", nameSize: 8.6, at: [478, 330] },
        { r: [90, 352, 74, 48], wall: false, name: "GARAGE", sub: "below", at: [127, 374] }
      ],
      windows: [[135, 90, 190, 90], [305, 90, 365, 90], [110, 215, 110, 290], [124, 320, 168, 320], [230, 320, 285, 320], [315, 320, 370, 320]],
      doors: [door(180, 320, "se", 28)],
      extras: [
        '<g fill="none" stroke="#8ea6ff" stroke-width="6"><path d="M405 163A66 66 0 0 1 460 130M514 236A66 66 0 0 1 466 262M444 316A38 38 0 0 1 470 295M506 354A38 38 0 0 1 482 370"/></g>',
        '<rect x="90" y="352" width="74" height="48" fill="none" stroke="#1547d8" stroke-width="2"/><path d="M94 360h66M94 368h66M94 376h66M94 384h66M94 392h66" fill="none" stroke="#1547d8" stroke-width="1" stroke-opacity=".4"/>',
        '<path d="M210 406h40M204 414h52" fill="none" stroke="#1547d8" stroke-width="1.4"/>',
        '<path d="M70 482C140 468 190 492 270 484S410 478 490 484 590 494 646 480" fill="none" stroke="#1547d8" stroke-width="1.2" stroke-dasharray="8 6" stroke-opacity=".45"/>'
      ],
      notes: [
        note(310, 66, "STONE DESERT HOUSE / TILTED SOLAR-SKIN ROOF / TWO DOMES", { size: 8.2 }),
        note(212, 444, "INFINITY POOL", { color: "#1547d8", weight: 500, spacing: 0.6, size: 10 }),
        note(76, 500, "CANYON EDGE", { anchor: "start", size: 7.4 })
      ]
    }
    },
    "sundial": {
      id: "sundial", group: "daily", area: 2300, stories: 1, finish: "complete", shape: "complex", site: "remote",
      planId: "OF-DAILY-SUNDIAL", factName: "Sundial (Daily build)", typeLabel: "Daily build concept", sourceLabel: "Daily build sample",
      shortMeta: "2,300 sq ft / 1 story / Daily build",
      sampleNote: "OPENFRAME Daily. 2,300 sq ft, 1 story, a stone courtyard house under a pivoting shade sail. Not built; all numbers are planning targets.",
      creditHtml: 'OPENFRAME Daily concept, 20 December 2026. Not built; planning targets only. No public record.',
      bpTitle: "OPENFRAME DAILY / SUNDIAL", bpRight: "2,300 SQ FT / 1 STORY",
      dimBottom: "≈62'-0\"", dimLeft: "≈49'-0\"",
      alt: "Concept blueprint for Sundial, a one-story desert house with buff stone end wings, a glass living and dining center, owner suite, second bedroom, bath, kitchen, and a circular reflecting pool under a pivoting bronze shade sail.",
      plan: {
      shell: [{ r: [100, 128, 135, 222], w: 3.5 }, { r: [235, 144, 190, 206], w: 3 }, { r: [425, 128, 135, 222], w: 3.5 }],
      zones: [
        { r: [100, 128, 135, 222], kind: "stone" },
        { r: [425, 128, 135, 222], kind: "stone" },
        { r: [235, 144, 190, 206], kind: "tint" },
        { r: [92, 364, 476, 126], kind: "deck" },
        { c: [330, 450, 52], kind: "stone" },
        { c: [330, 450, 42], kind: "pool" },
        { r: [86, 114, 488, 250], kind: "dashed" }
      ],
      rooms: [
        room(100, 128, 135, 112, "OWNER SUITE", "stone wing"),
        room(100, 240, 135, 110, "KITCHEN", "stone bench"),
        { r: [235, 144, 95, 206], wall: false, name: "LIVING", sub: "glass wall", at: [282, 198] },
        { r: [330, 144, 95, 206], wall: false, name: "DINING", sub: "opens to pool", at: [377, 198] },
        room(425, 128, 135, 112, "BED 02", "guest suite"),
        room(425, 240, 135, 110, "BATH", "stone wing")
      ],
      windows: [[140, 128, 200, 128], [460, 128, 520, 128], [140, 350, 200, 350], [460, 350, 520, 350], [248, 350, 308, 350], [352, 350, 412, 350], [100, 160, 100, 215], [100, 270, 100, 320], [560, 160, 560, 215], [560, 270, 560, 320], [235, 200, 235, 260], [425, 200, 425, 260]],
      doors: [door(316, 350, "se", 26)],
      extras: [
        '<path d="M330 232 Q220 306 118 390 Q320 396 542 390 Q440 300 330 232 Z" fill="#ff5722" fill-opacity=".05" stroke="#ff5722" stroke-width="1.8" stroke-dasharray="6 4"/>',
        '<g fill="#ff5722"><circle cx="118" cy="390" r="5.5"/><circle cx="542" cy="390" r="5.5"/><circle cx="330" cy="232" r="4.5"/></g>',
        '<g fill="none" stroke="#1547d8" stroke-width="1.4"><circle cx="330" cy="450" r="52"/></g>'
      ],
      notes: [
        note(330, 68, "STONE END WINGS / GLASS CENTER / PIVOTING SHADE SAIL", { size: 8.4 }),
        note(330, 454, "REFLECTING POOL", { color: "#1547d8", weight: 500, spacing: 0.2, size: 8.2 }),
        note(150, 438, "SHADE SAIL", { size: 7.8, color: "#b43a10", weight: 500 })
      ]
    }
    },
    "tide": {
      id: "tide", group: "daily", area: 1900, stories: 2, finish: "complete", shape: "complex", site: "remote",
      planId: "OF-DAILY-TIDE", factName: "Tide (Daily build)", typeLabel: "Daily build concept", sourceLabel: "Daily build sample",
      shortMeta: "1,900 sq ft / 2 stories / Daily build",
      sampleNote: "OPENFRAME Daily. 1,900 sq ft, 2 stories, a curved glass tower on a tidal cove with a stone sea wall and a deck over the water. Not built; all numbers are planning targets.",
      creditHtml: 'OPENFRAME Daily concept, 20 December 2026. Not built; planning targets only. No public record.',
      bpTitle: "OPENFRAME DAILY / TIDE", bpRight: "1,900 SQ FT / 2 STORIES",
      dimBottom: "≈62'-0\"", dimLeft: "≈38'-0\"",
      alt: "Concept blueprint for Tide, a two-story curved glass tower on a tidal cove with living, kitchen and dining, owner suite, second bedroom, bath, stair lantern, a timber deck on the right, and a curved stone sea wall around a tidal pool in front.",
      plan: {
      shell: [{ c: [280, 206, 104], w: 4 }, { c: [280, 206, 38], w: 2.5 }, { p: [[384, 166], [628, 176], [628, 236], [384, 250]], w: 3 }],
      zones: [
        { c: [280, 206, 119], kind: "stone" },
        { c: [280, 206, 104], kind: "tint" },
        { p: [[384, 166], [628, 176], [628, 236], [384, 250]], kind: "deck" },
        { p: [[127, 165], [124, 233], [151, 297], [201, 343], [266, 363], [334, 354], [392, 318], [428, 260], [400, 250], [371, 297], [324, 326], [269, 334], [216, 317], [175, 279], [154, 228], [156, 173]], kind: "pool" }
      ],
      rooms: [
        { c: [280, 206, 104], wall: false, name: "KITCHEN + DINING", nameSize: 9.6, at: [280, 132] },
        { c: [280, 206, 104], wall: false, name: "OWNER SUITE", at: [280, 272] },
        { c: [280, 206, 104], wall: false, name: "BED 02", at: [350, 206] },
        { c: [280, 206, 104], wall: false, name: "LIVING", at: [206, 208] },
        { p: [[384, 166], [628, 176], [628, 236], [384, 250]], wall: false, name: "TIMBER DECK", sub: "over the tide", at: [508, 204] }
      ],
      windows: [],
      doors: [],
      extras: [
        '<g fill="none" stroke="#1547d8" stroke-width="1.5"><path d="M253 179L207 279M307 179L354 279M307 233L354 133M253 233L207 133"/></g>',
        '<g fill="none" stroke="#8ea6ff" stroke-width="6"><path d="M197 144A104 104 0 0 1 245 112M320 115A104 104 0 0 1 365 141M184 238A104 104 0 0 0 203 277M357 274A104 104 0 0 0 383 233"/></g>',
        '<path d="M112 161A174 174 0 0 0 448 251" fill="none" stroke="#1547d8" stroke-width="10" stroke-opacity=".2"/>',
        '<path d="M112 161A174 174 0 0 0 448 251" fill="none" stroke="#1547d8" stroke-width="1.6"/>',
        '<path d="M258 378h44M252 385h56M246 392h68" fill="none" stroke="#1547d8" stroke-width="1.4"/>',
        '<path d="M462 170l14 10M476 170l-14 10M520 172l14 10M534 172l-14 10M578 174l14 10M592 174l-14 10" fill="none" stroke="#ff5722" stroke-width="1.5"/>'
      ],
      notes: [
        note(300, 68, "CURVED GLASS TOWER / COPPER ROOF / TIDAL POOL", { size: 8.4 }),
        note(280, 186, "STAIR", { cls: "bp-label", size: 8.8, color: "#111315" }),
        note(280, 199, "LANTERN", { size: 7.6, spacing: 0.4 }),
        note(280, 350, "TIDAL POOL", { color: "#1547d8", weight: 500, size: 8.8, spacing: 0.4 }),
        note(82, 340, "SEA WALL", { anchor: "start", size: 8.2 })
      ]
    }
    },
    "terrace": {
      id: "terrace", group: "daily", area: 2600, stories: 2, finish: "complete", shape: "complex", site: "remote",
      planId: "OF-DAILY-TERRACE", factName: "Terrace (Daily build)", typeLabel: "Daily build concept", sourceLabel: "Daily build sample",
      shortMeta: "2,600 sq ft / 2 stories / Daily build",
      sampleNote: "OPENFRAME Daily. 2,600 sq ft, 2 stories, a stepped concrete and stone hillside house. Not built; all numbers are planning targets.",
      creditHtml: 'OPENFRAME Daily concept, 20 December 2026. Not built; planning targets only. No public record.',
      bpTitle: "OPENFRAME DAILY / TERRACE", bpRight: "2,600 SQ FT / 2 STORIES",
      dimBottom: "≈66'-0\"", dimLeft: "≈44'-0\"",
      alt: "Concept blueprint for Terrace, a stepped two-story hillside house with living, dining, kitchen, owner suite, second bedroom, guest suite, bath and plant room, entry, and an open terrace.",
      plan: {
      shell: [{ r: [100, 96, 290, 154], w: 4 }, { r: [150, 250, 320, 150], w: 3 }],
      zones: [
        { r: [100, 96, 290, 154], kind: "tint" },
        { r: [150, 250, 320, 150], kind: "tint" },
        { p: [[470, 250], [624, 250], [624, 440], [280, 440], [280, 400], [470, 400]], kind: "deck" },
        { r: [82, 412, 196, 12], kind: "stone" },
        { r: [82, 434, 170, 12], kind: "stone" },
        { r: [82, 456, 140, 12], kind: "stone" },
        { r: [82, 478, 100, 10], kind: "stone" },
        { r: [82, 80, 332, 170], kind: "dashed" }
      ],
      rooms: [
        room(100, 96, 120, 154, "LIVING", "glass wall"),
        room(220, 96, 90, 64, "KITCHEN", "stone bench"),
        { r: [220, 160, 90, 90], wall: false, name: "OWNER SUITE", sub: "terrace door", at: [265, 200] },
        room(310, 96, 80, 74, "BED 02", "guest"),
        room(310, 170, 80, 80, "GUEST SUITE", "canyon view"),
        room(150, 250, 130, 150, "DINING", "canyon side"),
        { r: [280, 250, 100, 150], wall: false, name: "ENTRY", sub: "front door", at: [330, 322] },
        room(380, 250, 90, 150, "BATH / PLANT", "service"),
        { p: [[470, 250], [624, 250], [624, 440], [280, 440], [280, 400], [470, 400]], wall: false, name: "TERRACE", sub: "open air", at: [546, 334] }
      ],
      windows: [[130, 96, 190, 96], [240, 96, 290, 96], [335, 96, 365, 96], [100, 130, 100, 190], [150, 280, 150, 350], [290, 400, 310, 400], [350, 400, 370, 400], [405, 400, 445, 400], [470, 280, 470, 350], [390, 170, 390, 230]],
      doors: [door(316, 400, "se", 28)],
      extras: [
        '<path d="M470 250H624V440H280" fill="none" stroke="#1547d8" stroke-width="2.2"/>',
        '<path d="M470 256H618V434H286" fill="none" stroke="#1547d8" stroke-width="1.3"/>',
        '<path d="M298 432h34M292 438h46" fill="none" stroke="#1547d8" stroke-width="1.3"/>'
      ],
      notes: [
        note(340, 66, "STEPPED CONCRETE TRAYS / STONE RETAINING WALLS / CANTILEVER TERRACE", { size: 8 }),
        note(300, 470, "STONE GARDEN STEPS", { anchor: "start", size: 7.6 })
      ]
    }
    }
  };

  /* ---------- Exterior renders ---------- */

  var RENDERS = {
    'home-alone': {
      views: [
        { label: 'Exterior', src: 'assets/renders/home-alone.jpg', alt: 'Concept exterior render of a three-story red brick Georgian house in winter, with white trim, black shutters, a green front door, and snow on the lawn.' },
        { label: 'Aerial', src: 'assets/renders/home-alone-aerial.jpg', alt: 'Concept aerial render of the Home Alone house study from the front, showing a symmetric three-story red brick Georgian house with a slate roof, three dormers, brick chimneys, white one-story side porch wings, a snow-covered lawn, and a path to the green front door.' },
        { label: 'Interior', src: 'assets/renders/home-alone-interior.jpg', alt: 'Concept interior render of the living room in the Home Alone house study: hardwood floor, white plaster walls, fireplace with a white mantel, tall windows with black shutters looking out to snow, cream seating, warm lamps, and holiday greenery.' }
      ]
    },
    'godfather': {
      views: [
        { label: 'Exterior', src: 'assets/renders/godfather.jpg', alt: 'Concept exterior render of a three-story English Tudor manor with steep gables, dark timber beams, pale stucco, a stone base, tall chimneys, and a broad lawn.' },
        { label: 'Aerial', src: 'assets/renders/godfather-aerial.jpg', alt: 'Concept aerial render of the Godfather house study from the front, showing a three-story English Tudor manor with a stone ground floor, central stone entry porch, steep gables, tall brick chimneys, a small dark-roofed wing on the right, a broad lawn, and mature trees.' },
        { label: 'Interior', src: 'assets/renders/godfather-interior.jpg', alt: 'Concept interior render of the grand entry hall in the Godfather house study: stone floor, carved dark oak staircase, timber beams, a stone fireplace, warm wall lamps, and tall leaded windows.' }
      ]
    },
    'gamble': {
      views: [
        { label: 'Exterior', src: 'assets/renders/gamble.jpg', alt: 'Concept exterior render of a two-story Arts and Crafts house with a low hipped roof, wide eaves, a timber porch, a stone base, and a warm garden.' },
        { label: 'Aerial', src: 'assets/renders/gamble-aerial.jpg', alt: 'Concept aerial render of the Gamble House study from the front, showing a shingled Arts and Crafts house with a gabled roof, stone chimney, stone base, a timber pergola porch with broad steps on the right, and a garden with camellias and oak trees.' },
        { label: 'Interior', src: 'assets/renders/gamble-interior.jpg', alt: 'Concept interior render of the living room in the Gamble House study: warm oak woodwork, built-in bench, stone fireplace, leaded glass bookcase, beamed ceiling, Arts and Crafts armchairs, and a green garden view through wide windows.' }
      ]
    },
    'twin-palms': {
      views: [
        { label: 'Exterior', src: 'assets/renders/twin-palms.jpg', alt: 'Concept exterior render at sunset of a single-story white desert-modern house with low flat wings, glass walls, two tall palm trees, a piano-shaped turquoise pool, and mountains behind.' },
        { label: 'Aerial', src: 'assets/renders/twin-palms-aerial.jpg', alt: 'Concept aerial render of the Twin Palms house study from the front, showing a long white flat-roof bar with solid end wings, a glass living center, two tall palms, a piano-shaped turquoise pool, a concrete deck, and desert mountains behind at sunset.' },
        { label: 'Interior', src: 'assets/renders/twin-palms-interior.jpg', alt: 'Concept interior render of the living room in the Twin Palms house study: white walls, polished concrete floor, floor-to-ceiling glass looking out to the turquoise pool, two palms and desert mountains, low cream sofas, round coffee table, and a slim bronze fireplace at sunset.' }
      ]
    },
    'honeymoon-hideaway': {
      views: [
        { label: 'Exterior', src: 'assets/renders/honeymoon-hideaway.jpg', alt: 'Concept exterior render at dusk of a three-level circular mid-century house with four stone and glass round pavilions, a wide winged roof, palm trees, mountains, and a pool.' },
        { label: 'Aerial', src: 'assets/renders/honeymoon-hideaway-aerial.jpg', alt: 'Concept aerial render of the Honeymoon Hideaway study from the front, showing a three-level circular house of stacked round stone and glass drums under a winged copper roof, a kidney-shaped pool to the right, palm trees, and desert mountains at dusk.' },
        { label: 'Interior', src: 'assets/renders/honeymoon-hideaway-interior.jpg', alt: 'Concept interior render of the round living room in the Honeymoon Hideaway study: curved glass wall looking out to palms and desert mountains at dusk, central round stone fireplace, circular cream sofa, and a warm wood ceiling.' }
      ]
    },
    'monroe-house': {
      views: [
        { label: 'Exterior', src: 'assets/renders/monroe-house.jpg', alt: 'Concept exterior render of a one-story white Spanish Colonial Revival house with a terracotta tile roof, arched wood entry, brick chimney, Saltillo tile patio, kidney-shaped pool, small guest casita, and citrus trees.' },
        { label: 'Aerial', src: 'assets/renders/monroe-house-aerial.jpg', alt: 'Concept aerial render of the Monroe house study from the front, showing an L-shaped one-story white Spanish Colonial Revival house with a terracotta tile roof, open courtyard, arched entry, brick chimney, kidney-shaped pool in front, guest casita, and citrus trees.' },
        { label: 'Interior', src: 'assets/renders/monroe-house-interior.jpg', alt: 'Concept interior render of the living room in the Monroe house study: white stucco walls, dark wood ceiling beams, tiled fireplace, arched doorway, terracotta floor, French doors to a sunny patio, and cream seating.' }
      ]
    },
    'nat-king-cole': {
      views: [
        { label: 'Exterior', src: 'assets/renders/nat-king-cole.jpg', alt: 'Concept exterior render of a two-story red-brick English Tudor mansion with steep gables, tall chimneys, stone trim, an arched entry, a clipped lawn, and mature trees.' },
        { label: 'Aerial', src: 'assets/renders/nat-king-cole-aerial.jpg', alt: 'Concept aerial render of the Nat King Cole house study from the front, showing a two-story red brick English Tudor mansion with three steep front gables, projecting bay windows, a stone arched entry porch, tall brick chimneys, a front lawn, and mature trees.' },
        { label: 'Interior', src: 'assets/renders/nat-king-cole-interior.jpg', alt: 'Concept interior render of the library in the Nat King Cole house study: dark wood paneling, built-in bookshelves, leaded glass windows, carved stone fireplace, leather armchairs, and brass reading lamps.' }
      ]
    },
    'dinah-shore': {
      views: [
        { label: 'Exterior', src: 'assets/renders/dinah-shore.jpg', alt: 'Concept exterior render of a long single-story desert-modern house with buff brick and stone walls, deep flat wood-lined overhangs, walls of glass, thin steel posts, a pool, palm trees, and mountains behind.' },
        { label: 'Aerial', src: 'assets/renders/dinah-shore-aerial.jpg', alt: 'Concept aerial render of the Dinah Shore estate study from the front, showing a long single-story desert-modern house with buff stone end walls, a deep flat overhanging roof, a glass front, a long pool in front, palm trees, and desert mountains at golden hour.' },
        { label: 'Interior', src: 'assets/renders/dinah-shore-interior.jpg', alt: 'Concept interior render of the sunken living room in the Dinah Shore estate study: low cream sofas, a glass wall with thin steel posts looking out to the pool and mountains, a buff stone wall with a linear fireplace, and warm evening light.' }
      ]
    },
    'bing-crosby': {
      views: [
        { label: 'Exterior', src: 'assets/renders/bing-crosby.jpg', alt: 'Concept exterior render of a stately two-story white Colonial Revival house with brick end chimneys, dark shutters, a columned entry porch, a gray roof, a curved drive, and a wide green lawn.' },
        { label: 'Aerial', src: 'assets/renders/bing-crosby-aerial.jpg', alt: 'Concept aerial render of the Bing Crosby house study from the front, showing a symmetric two-story white Colonial Revival house with a gray hipped roof, brick end chimneys, dark shutters, a central columned entry portico, a curved drive, and a wide green lawn.' },
        { label: 'Interior', src: 'assets/renders/bing-crosby-interior.jpg', alt: 'Concept interior render of the center entry hall in the Bing Crosby house study: black and white marble floor, curved staircase with dark wood rails, white wainscot walls, tall windows, and a round table with flowers.' }
      ]
    },
    'capone-estate': {
      views: [
        { label: 'Exterior', src: 'assets/renders/capone-estate.jpg', alt: 'Concept exterior render at golden hour of the Al Capone Miami Beach estate study: a two-story cream stucco Mediterranean Revival villa with a red clay tile roof, arched entry, dark wood door, black iron gate, palm trees, and a long turquoise pool.' },
        { label: 'Aerial', src: 'assets/renders/capone-estate-aerial.jpg', alt: 'Concept aerial render of the Al Capone Miami Beach estate study on Palm Island, showing an L-shaped two-story cream stucco villa with a red clay tile roof and one-story wing, a 60-ft pool with a cabana, a small gatehouse, palms, a stone seawall, and Biscayne Bay behind.' },
        { label: 'Interior', src: 'assets/renders/capone-estate-interior.jpg', alt: 'Concept interior render of the living room in the Al Capone Miami Beach estate study: cream stucco walls, beamed ceiling, terracotta tile floor, arched French doors open to a palm garden and pool, a stucco fireplace, dark wood furniture, and rattan chairs.' }
      ]
    },
    'anastasia-fortress': {
      views: [
        { label: 'Exterior', src: 'assets/renders/anastasia-fortress.jpg', alt: 'Concept exterior render at late afternoon of the Albert Anastasia cliffside fortress study: a three-level Italianate mansion of buff stucco and stone with a Spanish tile roof, arched windows, stone retaining walls and terraced gardens on the Palisades above a wide river, with the Manhattan skyline in the distance.' },
        { label: 'Aerial', src: 'assets/renders/anastasia-fortress-aerial.jpg', alt: 'Concept aerial render of the Albert Anastasia cliffside fortress study on its 1.2-acre clifftop estate, showing a three-level Italianate mansion with a Spanish tile roof, stone retaining walls, a terrace and pool at the cliff edge, a curved drive and garage wing, autumn trees, and the Manhattan skyline across the river.' },
        { label: 'Interior', src: 'assets/renders/anastasia-fortress-interior.jpg', alt: 'Concept interior render of the great hall in the Albert Anastasia cliffside fortress study: dark wood-panelled walls, heavy timber ceiling, a large stone fireplace, tall arched windows with a river and Manhattan skyline view, leather armchairs, a Persian rug, brass lamps, and a bar cabinet.' }
      ]
    },
    'graceland': {
      views: [
        { label: 'Exterior', src: 'assets/renders/graceland.jpg', alt: 'Concept exterior render at golden hour of the Graceland study: a two-story cream limestone Classical Revival mansion with tall white columns, a pedimented portico, one-story side wings, green lawn, circular drive, black iron gates, and mature oak trees.' },
        { label: 'Aerial', src: 'assets/renders/graceland-aerial.jpg', alt: 'Concept aerial render of the Graceland study in Memphis, showing a two-story cream limestone Classical Revival mansion with a columned portico, one-story wings, a curved driveway and lawn, a rectangular pool with a small pool house, and mature trees on green grounds.' },
        { label: 'Interior', src: 'assets/renders/graceland-interior.jpg', alt: 'Concept interior render of the living room in the Graceland study: white walls, white columns separating a music room with a grand piano, cream and gold sofas, heavy green drapes on tall windows, an ornate mirror, patterned carpet, and warm lamps.' }
      ]
    },
    'breakwater': {
      views: [
        { label: 'Exterior', src: 'assets/renders/breakwater.jpg', alt: 'Concept exterior render at dusk of Mainsail, a private white ocean house raised on hydrofoil legs, with a glass salon prow, solar wing roof, drone pad, and yacht slip.' },
        { label: 'Aerial', src: 'assets/renders/breakwater-aerial.jpg', alt: 'Concept aerial render of Mainsail from the front left at dusk, showing a white ocean pod raised on hydrofoil legs, a curved glass salon facing a wide timber deck, a circular drone pad and yacht slip on the right, and calm blue sea behind.' },
        { label: 'Interior', src: 'assets/renders/breakwater-interior.jpg', alt: 'Concept interior render of the glass salon in Mainsail: curved white shell walls, a wide curved glass wall looking out to open sea and a timber deck at dusk, cream curved sofa, and warm wood floor.' }
      ]
    },
    'canopy': {
      views: [
        { label: 'Exterior', src: 'assets/renders/canopy.jpg', alt: 'Concept exterior render at dusk of Skycourt, a private mass timber and black steel sky-court house with a retractable glass roof, vertical gardens, glass car lift, and a cantilevered pool over the street.' },
        { label: 'Aerial', src: 'assets/renders/canopy-aerial.jpg', alt: 'Concept aerial render of Skycourt from the street corner at dusk, showing a multi-level mass-timber and black steel house with a retractable glass roof over a central atrium, a glass car lift with white cars, roof gardens, and a pool cantilevered over the front sidewalk.' },
        { label: 'Interior', src: 'assets/renders/canopy-interior.jpg', alt: 'Concept interior render of the living room in Skycourt: warm oak timber walls and ceiling, black steel columns, cream sofas, and glass doors looking into the central sky court and glass car lift with a white car.' }
      ]
    },
    'dune': {
      views: [
        { label: 'Exterior', src: 'assets/renders/dune.jpg', alt: 'Concept exterior render at sunset of Solstice, a private stone desert observatory with a tilted solar-skin roof, glass oculus, and an infinity pool over the canyon.' },
        { label: 'Aerial', src: 'assets/renders/dune-aerial.jpg', alt: 'Concept aerial render of Solstice from the canyon side at sunset, showing a buff stone house with glass oculus observatory drums, tilted solar-skin roof wings, stone retaining walls with a garage below, and an infinity pool extending over the canyon rim.' },
        { label: 'Interior', src: 'assets/renders/dune-interior.jpg', alt: 'Concept interior render of the living room in Solstice: warm buff stone walls, stone fireplace, wide glass wall with timber mullions looking out to the infinity pool and red canyon at sunset, and low cream sofas.' }
      ]
    },
    'sundial': {
      views: [
        { label: 'Exterior', src: 'assets/renders/day02-sundial.jpg', alt: 'Concept exterior render at golden hour of Sundial, a single-story buff stone and timber desert house with a circular stone court and reflecting pool under a large pivoting bronze shade sail, with glass walls, gravel planting, and mountains behind.' },
        { label: 'Aerial', src: 'assets/renders/day02-sundial-aerial.jpg', alt: 'Concept aerial render of Sundial from the front at golden hour, showing a long single-story buff stone house with solid end wings, a glass center wall, two bronze poles holding a bronze shade sail, and a circular stone reflecting pool in the front court, with desert mountains behind.' },
        { label: 'Interior', src: 'assets/renders/day02-sundial-interior.jpg', alt: 'Concept interior render of the open living and dining room in Sundial: buff stone walls, warm timber ceiling, floor-to-ceiling glass looking out to the circular reflecting pool, the bronze shade sail and desert mountains, cream sofas, and a timber dining table at golden hour.' }
      ]
    },
    'tide': {
      views: [
        { label: 'Exterior', src: 'assets/renders/day03-tide.jpg', alt: 'Concept exterior render at golden hour of Tide, a sculptural two-story coastal observatory with a curved glass drum tower and copper roof on a stone plinth, a curved stone sea wall around a tidal pool, and a cantilevered timber deck on thin steel legs over the water.' },
        { label: 'Aerial', src: 'assets/renders/day03-tide-aerial.jpg', alt: 'Concept aerial render of Tide from the sea side at golden hour, showing a round stone tower with a curved glass upper drum and copper roof, a curved stone sea wall ring around a tidal pool, and a cantilevered timber deck on thin steel legs over the water.' },
        { label: 'Interior', src: 'assets/renders/day03-tide-interior.jpg', alt: 'Concept interior render of the upper living room in Tide: curved floor-to-ceiling glass with slim bronze mullions looking out to sea stacks and the water at golden hour, round timber floor, cream curved sofa, stone fireplace, and copper ceiling.' }
      ]
    },
    'terrace': {
      views: [
        { label: 'Exterior', src: 'assets/renders/day04-terrace.jpg', alt: 'Concept exterior render at late afternoon of Terrace, a stepped two-story hillside house of cantilevered concrete trays and stone retaining walls with glass walls, terraces, native grasses, and a canyon beyond.' },
        { label: 'Aerial', src: 'assets/renders/day04-terrace-aerial.jpg', alt: 'Concept aerial render of Terrace from the canyon side at golden hour, showing a stepped two-story concrete house with deep cantilevered trays, glass walls, an open terrace, and stepped stone retaining walls with native grasses on a canyon slope.' },
        { label: 'Interior', src: 'assets/renders/day04-terrace-interior.jpg', alt: 'Concept interior render of the living and dining room in Terrace: polished concrete floor, board-formed concrete ceiling, glass sliding wall open to a terrace with glass rail, dining table, cream sofas, and a canyon view in late afternoon light.' }
      ]
    }
  };

  function sampleRenderHtml(sample, variant, viewIndex) {
    var r = RENDERS[sample.id];
    if (!r || !r.views || !r.views.length) return '';
    var v = r.views[viewIndex || 0] || r.views[0];
    var base = v.src.replace(/\.jpg$/, '');
    var sizes = variant === 'card'
      ? '(max-width: 720px) 100vw, (max-width: 1100px) 50vw, 420px'
      : '(max-width: 760px) 100vw, 800px';
    return '<picture class="render-pic">' +
      '<source type="image/webp" srcset="' + base + '-560.webp 560w, ' + base + '-1124.webp 1124w" sizes="' + sizes + '">' +
      '<img class="render-img" src="' + v.src + '" alt="' + esc(v.alt) + '" width="1124" height="750"' +
      (variant === 'card' ? ' loading="lazy"' : '') + ' decoding="async">' +
      '</picture>';
  }

  var reduceMotion = !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);

  var state = {
    area: DEFAULTS.area, stories: DEFAULTS.stories, finish: DEFAULTS.finish,
    shape: DEFAULTS.shape, site: DEFAULTS.site, sample: null,
    file: null, busy: false, planView: "plan", areaConfirmed: true, areaRead: false
  };

  /* ---------- Helpers ---------- */

  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  function esc(value) {
    return String(value).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function round100(n) { return Math.round(n / 100) * 100; }
  function money(n) { return "$" + Math.round(n).toLocaleString("en-US"); }
  function fmtBytes(bytes) {
    if (bytes < 1024 * 1024) return Math.max(1, Math.round(bytes / 1024)) + " KB";
    return (bytes / (1024 * 1024)).toFixed(1) + " MB";
  }
  function extOf(name) {
    var i = String(name).lastIndexOf(".");
    return i >= 0 ? String(name).slice(i + 1).toLowerCase() : "";
  }
  function badgeFor(ext) { return ext === "jpeg" ? "JPG" : String(ext).toUpperCase(); }

  /* ---------- Elements ---------- */

  var els = {
    header: $(".site-head"),
    navToggle: $(".nav-toggle"),
    nav: $("#site-nav"),
    fileInput: $("#fileInput"),
    dropzone: $("#dropzone"),
    dropTitle: $("#dropTitle"),
    dropText: $("#dropText"),
    dropError: $("#dropError"),
    dropFile: $("#dropFile"),
    dropFileBadge: $("#dropFileBadge"),
    dropFileName: $("#dropFileName"),
    dropFileMeta: $("#dropFileMeta"),
    chooseBtn: $("#chooseBtn"),
    sampleBtn: $("#sampleBtn"),
    removeFile: $("#removeFile"),
    reader: $("#reader"),
    planStage: $("#planStage"),
    planStatus: $("#planStatus"),
    planViews: $("#planViews"),
    factName: $("#factName"),
    factType: $("#factType"),
    factSize: $("#factSize"),
    factId: $("#factId"),
    readList: $("#readList"),
    readCount: $("#readCount"),
    sampleCredit: $("#sampleCredit"),
    areaInput: $("#areaInput"),
    finishSelect: $("#finishSelect"),
    shapeSelect: $("#shapeSelect"),
    siteSelect: $("#siteSelect"),
    finishHint: $("#finishHint"),
    shapeHint: $("#shapeHint"),
    siteHint: $("#siteHint"),
    estimateSource: $("#estimateSource"),
    totalOut: $("#totalOut"),
    perSqftOut: $("#perSqftOut"),
    estimateSub: $("#estimateSub"),
    matOut: $("#matOut"),
    machOut: $("#machOut"),
    siteOut: $("#siteOut"),
    deskOut: $("#deskOut"),
    passOut: $("#passOut"),
    feeOut: $("#feeOut"),
    weeksOut: $("#weeksOut"),
    daysOut: $("#daysOut"),
    gatePermitOut: $("#gatePermitOut"),
    gateFactoryOut: $("#gateFactoryOut"),
    gateSiteOut: $("#gateSiteOut"),
    equationTotal: $("#equationTotal"),
    downloadBtn: $("#downloadBtn"),
    printBtn: $("#printBtn"),
    shareBtn: $("#shareBtn"),
    resetBtn: $("#resetBtn"),
    toast: $("#toast"),
    areaCheck: $("#areaCheck"),
    heroWeeks: $("#heroWeeks")
  };

  var toastTimer = 0;
  function toast(message) {
    if (!els.toast) return;
    els.toast.textContent = message;
    els.toast.classList.add("is-on");
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(function () { els.toast.classList.remove("is-on"); }, 4600);
  }

  function showDropError(message) {
    if (!els.dropError) return;
    els.dropError.textContent = message;
    els.dropError.hidden = false;
  }
  function clearDropError() {
    if (!els.dropError) return;
    els.dropError.hidden = true;
    els.dropError.textContent = "";
  }

  /* ---------- Sample blueprints ---------- */

  function sampleShortName(sample) {
    return sample.factName.replace(/ \((public record|concept)\)$/, "");
  }

  function planTitleSize(sample) {
    var rightW = sample.bpRight.length * (11 * 0.62 + 1.4);
    var avail = 600 - 100 - rightW - 24;
    var perChar = avail / sample.bpTitle.length;
    return round1(Math.max(7.5, Math.min(11, (perChar - 1.4) / 0.62)));
  }

  function samplePlanSvg(sample, variant) {
    var uid = "planGrid-" + sample.id + "-" + (variant || "view");
    return '<svg class="plan-svg" viewBox="0 0 720 550" role="img" aria-label="' + esc(sample.alt) + '">' +
      '<defs><pattern id="' + uid + '" width="20" height="20" patternUnits="userSpaceOnUse"><path d="M20 0H0V20" fill="none" stroke="#111315" stroke-opacity=".09" stroke-width="1"/></pattern></defs>' +
      '<rect width="720" height="550" fill="#f2f6fb"/><rect width="720" height="550" fill="url(#' + uid + ')"/>' +
      svgText(100, 48, sample.bpTitle, planTitleSize(sample), 'bp-head', null, '#111315', 500, 1.4) +
      svgText(600, 48, sample.bpRight, 11, 'bp-head', 'end', '#111315', 400, 1.4) +
      planArt(sample) +
      '<g transform="translate(676 22)" fill="#111315"><path d="M8 22L15 2L22 22L15 17Z"/><text x="15" y="-2" text-anchor="middle" font-family="IBM Plex Mono, monospace" font-size="8" font-weight="500" letter-spacing=".4">N</text></g>' +
      '<g fill="none" stroke="#111315" stroke-width="1.2"><path d="M100 506H600M100 500V512M600 500V512M72 80V480M66 80H78M66 480H78"/></g>' +
      svgText(350, 530, sample.dimBottom, 10.5, 'bp-dim', 'middle', '#111315', 400, 0.5) +
      '<text x="50" y="280" class="bp-dim" transform="rotate(-90 50 280)" font-family="IBM Plex Mono, monospace" font-size="10.5" fill="#111315" text-anchor="middle">' + sample.dimLeft + '</text>' +
      '</svg>';
  }

  function buildSampleMedia() {
    $$("[data-sample-media]").forEach(function (el) {
      var id = el.getAttribute("data-sample-media");
      var s = SAMPLES[id], r = RENDERS[id];
      if (!s || !r || !r.views) return;
      var html = '<div class="sample-media__bar">';
      var i;
      for (i = 0; i < r.views.length; i++) {
        html += '<button class="media-tab' + (i === 0 ? ' is-active' : '') + '" type="button" data-sample-view="' + i + '" aria-pressed="' + (i === 0 ? 'true' : 'false') + '">' + esc(r.views[i].label) + '</button>';
      }
      html += '<button class="media-tab" type="button" data-sample-view="plan" aria-pressed="false">Floor plan</button></div>';
      for (i = 0; i < r.views.length; i++) {
        html += '<div class="sample-panel sample-render" data-sample-panel="' + i + '" aria-hidden="' + (i === 0 ? 'false' : 'true') + '"' + (i === 0 ? '' : ' hidden') + '>' + sampleRenderHtml(s, "card", i) + '</div>';
      }
      html += '<div class="sample-panel sample-thumb" data-sample-panel="plan" data-sample-thumb="' + id + '" aria-hidden="true" hidden>' + samplePlanSvg(s, "thumb") + '</div>';
      el.innerHTML = html;
    });
  }

  function renderPlanViews() {
    if (!els.planViews) return;
    var show = !!(state.sample && SAMPLES[state.sample] && !state.file);
    els.planViews.hidden = !show;
    $$("[data-plan-view]", els.planViews).forEach(function (btn) {
      var active = btn.getAttribute("data-plan-view") === state.planView;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-pressed", active ? "true" : "false");
    });
  }

  function renderSampleCredit() {
    if (!els.sampleCredit) return;
    var s = state.sample ? SAMPLES[state.sample] : null;
    if (!s || state.file) {
      els.sampleCredit.hidden = true;
      els.sampleCredit.innerHTML = "";
      return;
    }
    els.sampleCredit.innerHTML = "<strong>Sample basis:</strong> " + s.sampleNote + " " + s.creditHtml;
    els.sampleCredit.hidden = false;
  }

  /* ---------- File reading ---------- */

  async function makePlanId(buffer, fallback) {
    if (window.crypto && window.crypto.subtle && buffer) {
      try {
        var digest = await window.crypto.subtle.digest("SHA-256", buffer);
        var bytes = new Uint8Array(digest);
        return "OF-" + Array.prototype.slice.call(bytes, 0, 3).map(function (b) {
          return b.toString(16).padStart(2, "0");
        }).join("").toUpperCase();
      } catch (err) { /* fall through to the text hash */ }
    }
    var text = String(fallback);
    var h = 2166136261;
    for (var i = 0; i < text.length; i++) {
      h ^= text.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return "OF-" + (h >>> 0).toString(16).padStart(8, "0").slice(0, 6).toUpperCase();
  }

  function imageDims(url) {
    return new Promise(function (resolve, reject) {
      var img = new Image();
      img.onload = function () { resolve({ w: img.naturalWidth, h: img.naturalHeight }); };
      img.onerror = reject;
      img.src = url;
    });
  }

  function dropCurrentFile() {
    if (state.file && state.file.url) {
      try { URL.revokeObjectURL(state.file.url); } catch (err) { /* no-op */ }
    }
    state.file = null;
  }

  /* ---------- Read the floor area from the plan ---------- */

  function parseAreaNumber(raw) {
    var n = Number(String(raw || "").replace(/,/g, "").trim());
    return Number.isFinite(n) ? n : NaN;
  }

  function areaToSqFt(value, unit) {
    var n = parseAreaNumber(value);
    if (!Number.isFinite(n) || n <= 0) return NaN;
    if (/^sq\.?\s*m|^m/.test(String(unit || "").toLowerCase())) n = n * 10.7639;
    return n;
  }

  function findAreaInText(text) {
    if (!text) return null;
    var flat = String(text).replace(/\s+/g, " ");
    var re = /([0-9][0-9,.]*)\s*(sq\.?\s*ft|sqft|square\s+f(?:ee|oo)t|ft\u00b2|ft2|sq\.?\s*m(?:et(?:er|re)?s?)?|m\u00b2|m2)(?![a-z0-9])/gi;
    var best = null;
    var m;
    while ((m = re.exec(flat))) {
      var v = areaToSqFt(m[1], m[2]);
      if (!(v >= 600 && v <= 20000)) continue;
      var before = flat.slice(Math.max(0, m.index - 48), m.index).toLowerCase();
      var score = /(total|gross|floor|finished|heated|living|conditioned)\s*(floor\s*)?area/.test(before) ? 2 : (/area|footage/.test(before) ? 1 : 0);
      if (!best || score > best.score) best = { value: v, score: score };
    }
    return best ? Math.round(best.value) : null;
  }

  function svgTextSample(buffer) {
    var raw = new TextDecoder("utf-8").decode(new Uint8Array(buffer, 0, Math.min(buffer.byteLength, 600000)));
    return raw.replace(/<script[\s\S]*?<\/script>/gi, " ").replace(/<style[\s\S]*?<\/style>/gi, " ").replace(/<[^>]+>/g, " ");
  }

  function dxfTextSample(buffer) {
    var raw = new TextDecoder("latin1").decode(new Uint8Array(buffer, 0, Math.min(buffer.byteLength, 600000)));
    var lines = raw.split(/\r?\n/);
    var out = [];
    for (var i = 0; i < lines.length - 1; i++) {
      var code = lines[i].trim();
      if (code === "1" || code === "3") out.push(lines[i + 1]);
    }
    return out.join(" ");
  }

  function unescapePdfString(s) {
    return s.replace(/\\([nrtbf()\\]|[0-7]{1,3})/g, function (all, g) {
      var map = { n: " ", r: " ", t: " ", b: "", f: "", "(": "(", ")": ")", "\\": "\\" };
      if (map[g] != null) return map[g];
      return String.fromCharCode(parseInt(g, 8));
    });
  }

  function pdfTextFromContent(content) {
    var out = [];
    var re = /\[((?:[^\[\]\\]|\\.)*)\]\s*TJ|\(((?:[^()\\]|\\.)*)\)\s*Tj/g;
    var m;
    while ((m = re.exec(content))) {
      if (m[1] != null) {
        var inner = [];
        var reStr = /\(((?:[^()\\]|\\.)*)\)/g;
        var s;
        while ((s = reStr.exec(m[1]))) inner.push(unescapePdfString(s[1]));
        out.push(inner.join(""));
      } else {
        out.push(unescapePdfString(m[2]));
      }
    }
    return out.join(" ");
  }

  async function inflateBytes(bytes) {
    if (typeof DecompressionStream === "undefined") return null;
    try {
      var stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream("deflate"));
      return new Uint8Array(await new Response(stream).arrayBuffer());
    } catch (err) {
      return null;
    }
  }

  async function pdfTextSample(buffer) {
    var bytes = new Uint8Array(buffer);
    var latin = new TextDecoder("latin1").decode(bytes);
    var pieces = [pdfTextFromContent(latin)];
    var re = /stream\r?\n/g;
    var m;
    var count = 0;
    while ((m = re.exec(latin)) && count < 60) {
      var start = m.index + m[0].length;
      var end = latin.indexOf("endstream", start);
      if (end === -1) break;
      re.lastIndex = end;
      count++;
      var raw = bytes.subarray(start, end);
      while (raw.length && (raw[raw.length - 1] === 10 || raw[raw.length - 1] === 13)) raw = raw.subarray(0, raw.length - 1);
      if (raw.length && raw.length < 200000) {
        var out = await inflateBytes(raw);
        if (out) pieces.push(pdfTextFromContent(new TextDecoder("latin1").decode(out)));
      }
    }
    return pieces.join(" ");
  }

  async function readPlanArea(ext, buffer) {
    try {
      if (ext === "svg") return findAreaInText(svgTextSample(buffer));
      if (ext === "dxf") return findAreaInText(dxfTextSample(buffer));
      if (ext === "pdf") return findAreaInText(await pdfTextSample(buffer));
    } catch (err) { /* no area found */ }
    return null;
  }

  async function handleFile(file) {
    if (!file || state.busy) return;
    var ext = extOf(file.name);
    var isPhotoExt = ["jpg", "jpeg", "png", "webp", "heic", "heif"].indexOf(ext) !== -1;
    if (ACCEPT.indexOf(ext) === -1) {
      showDropError("That file type is not supported here. Use PDF, PNG, JPG, WebP, HEIC, SVG, DXF, or DWG.");
      toast("Unsupported file type. Use PDF, PNG, JPG, WebP, HEIC, SVG, DXF, or DWG.");
      return;
    }
    if (file.size > MAX_BYTES) {
      showDropError("That file is larger than 25 MB. Use a smaller file or split the set.");
      toast("File is larger than 25 MB. Use a smaller file or split the set.");
      return;
    }

    clearDropError();
    state.busy = true;
    els.dropzone.setAttribute("aria-busy", "true");
    els.dropTitle.textContent = isPhotoExt ? "Reading your photo..." : "Reading your file...";
    els.dropText.textContent = "Making the Plan ID in your browser.";

    try {
      var buffer = await file.arrayBuffer();
      var planId = await makePlanId(buffer, file.name + "|" + file.size + "|" + file.lastModified);
      var meta = {
        name: file.name, ext: ext, badge: badgeFor(ext), typeLabel: TYPE_LABELS[ext] || badgeFor(ext),
        sizeLabel: fmtBytes(file.size), details: "", planId: planId, kind: "cad", url: null
      };

      if (isPhotoExt) {
        meta.kind = "photo";
        if (ext === "heic" || ext === "heif") {
          meta.details = "preview is made at the plan desk";
        } else {
          meta.url = URL.createObjectURL(file);
          try {
            var dims = await imageDims(meta.url);
            if (dims && dims.w && dims.h) {
              meta.width = dims.w;
              meta.height = dims.h;
              meta.details = dims.w + " × " + dims.h + " px";
            }
          } catch (err) {
            meta.details = "photo preview ready";
          }
        }
      } else if (ext === "svg") {
        meta.kind = "image";
        meta.url = URL.createObjectURL(file);
        var svgText = new TextDecoder().decode(buffer.slice(0, Math.min(buffer.byteLength, 300000)));
        var shapes = (svgText.match(/<(?:path|rect|line|polyline|polygon|circle|ellipse)\b/gi) || []).length;
        meta.details = shapes ? shapes + (shapes === 1 ? " vector shape" : " vector shapes") : "vector drawing";
      } else if (ext === "pdf") {
        meta.kind = "pdf";
        meta.url = URL.createObjectURL(file);
        var head = new TextDecoder("latin1").decode(new Uint8Array(buffer, 0, Math.min(buffer.byteLength, 512 * 1024)));
        var pageMatch = head.match(/\/Type\s*\/Pages\b[\s\S]{0,200}?\/Count\s+(\d+)/);
        var pages = pageMatch ? parseInt(pageMatch[1], 10) : 0;
        if (!pages) pages = (head.match(/\/Type\s*\/Page\b(?!s)/g) || []).length;
        if (pages > 0 && pages < 5000) {
          meta.pages = pages;
          meta.details = pages + (pages === 1 ? " page" : " pages");
        } else {
          meta.details = "PDF document";
        }
      } else if (ext === "dxf") {
        var dxfText = new TextDecoder("latin1").decode(new Uint8Array(buffer, 0, Math.min(buffer.byteLength, 300000)));
        var entities = (dxfText.match(/\b(?:LINE|LWPOLYLINE|POLYLINE|ARC|CIRCLE|ELLIPSE|SPLINE|INSERT|TEXT|MTEXT|HATCH)\b/g) || []).length;
        meta.kind = "cad";
        meta.badge = "DXF";
        meta.entities = entities;
        meta.details = entities ? entities + (entities === 1 ? " CAD entity" : " CAD entities") : "CAD text file";
      } else {
        meta.kind = "cad";
        meta.badge = "DWG";
        meta.details = "binary CAD file";
      }

      var areaRead = isPhotoExt ? null : await readPlanArea(ext, buffer);
      dropCurrentFile();
      state.file = meta;
      meta.areaRead = areaRead;
      state.sample = null;
      state.planView = "plan";
      state.stories = DEFAULTS.stories;
      state.finish = DEFAULTS.finish;
      state.shape = DEFAULTS.shape;
      state.site = DEFAULTS.site;
      if (areaRead) {
        state.area = areaRead;
        state.areaConfirmed = true;
        state.areaRead = true;
      } else {
        state.area = DEFAULTS.area;
        state.areaConfirmed = false;
        state.areaRead = false;
      }
      renderAll();
      if (areaRead) toast("Area read from your plan: " + areaRead.toLocaleString("en-US") + " sq ft. Change it below if the plan says otherwise.");
      else toast(isPhotoExt ? "Photo added. Enter the floor area below to see your estimate." : "Design added. Enter the floor area below to see your estimate.");
      window.setTimeout(scrollToReader, 280);
    } catch (err) {
      renderAll();
      showDropError("The file could not be read in this browser. Try another copy or export a PDF.");
      toast("File could not be read. Try another copy or export a PDF.");
    } finally {
      state.busy = false;
      els.dropzone.removeAttribute("aria-busy");
    }
  }

  /* ---------- Estimates ---------- */

  function calc() {
    var f = FINISH[state.finish];
    var s = STORY_DATA[state.stories];
    var sh = SHAPES[state.shape];
    var si = SITES[state.site];

    var pass = round100(state.area * f.rate * s.factor * sh.factor * si.factor);
    var materials = round100(pass * 0.58);
    var machine = round100(pass * 0.23);
    var siteCrew = round100(pass * 0.13);
    var desk = pass - materials - machine - siteCrew;
    var fee = round100(pass * 0.05);
    var total = pass + fee;
    var perSqft = Math.round(total / state.area);

    var permitLow = 4 + state.stories + (sh.idx > 0 ? 1 : 0) + (si.idx > 0 ? 1 : 0);
    var permitHigh = permitLow + 3 + (si.idx > 0 ? 1 : 0) + (sh.idx > 1 ? 1 : 0);
    var factoryLow = 3 + Math.ceil(state.area / 1200) + f.idx;
    var factoryHigh = factoryLow + 2 + (state.stories > 1 ? 1 : 0) + (sh.idx > 1 ? 1 : 0);
    var weeksLow = permitLow + factoryLow;
    var weeksHigh = permitHigh + factoryHigh;
    var daysLow = 3 + state.stories + (state.area > 2500 ? 1 : 0) + (sh.idx > 1 ? 1 : 0) + (si.idx > 0 ? 1 : 0);
    var daysHigh = daysLow + 2 + (state.stories > 1 ? 1 : 0);

    return {
      area: state.area, pass: pass, materials: materials, machine: machine, site: siteCrew, desk: desk,
      fee: fee, total: total, perSqft: perSqft, weeksLow: weeksLow, weeksHigh: weeksHigh,
      permitLow: permitLow, permitHigh: permitHigh, factoryLow: factoryLow, factoryHigh: factoryHigh,
      daysLow: daysLow, daysHigh: daysHigh
    };
  }

  function updateHints() {
    els.finishHint.textContent = FINISH[state.finish].hint;
    els.shapeHint.textContent = SHAPES[state.shape].hint;
    els.siteHint.textContent = SITES[state.site].hint;
  }

  function renderEstimate() {
    var c = calc();
    if (els.areaCheck) {
      if (state.file && !state.areaConfirmed) {
        els.areaCheck.hidden = false;
        els.areaCheck.classList.remove("area-check--ok");
        els.areaCheck.innerHTML = "<strong>Next step</strong> Enter the floor area from your plan. The estimate uses the 2,000 sq ft baseline until you do.";
      } else if (state.file && state.areaRead) {
        els.areaCheck.hidden = false;
        els.areaCheck.classList.add("area-check--ok");
        els.areaCheck.innerHTML = "<strong>Area read from your plan</strong> " + c.area.toLocaleString("en-US") + " sq ft. Change it below if the plan shows a different finished floor area.";
      } else {
        els.areaCheck.hidden = true;
      }
    }
    els.totalOut.textContent = money(c.total);
    els.perSqftOut.textContent = "$" + c.perSqft.toLocaleString("en-US") + " / sq ft estimate";
    els.estimateSub.textContent = "Factory cost + 5% fee. Planning estimate for " + c.area.toLocaleString("en-US") + " sq ft.";
    els.matOut.textContent = money(c.materials);
    els.machOut.textContent = money(c.machine);
    els.siteOut.textContent = money(c.site);
    els.deskOut.textContent = money(c.desk);
    els.passOut.textContent = money(c.pass);
    els.feeOut.textContent = money(c.fee);
    els.equationTotal.textContent = money(c.total);
    els.weeksOut.innerHTML = c.weeksLow + "–" + c.weeksHigh + " wks <small>target</small>";
    if (els.heroWeeks) els.heroWeeks.textContent = c.weeksLow + "–" + c.weeksHigh;
    els.daysOut.innerHTML = c.daysLow + "–" + c.daysHigh + " days <small>target</small>";
    if (els.gatePermitOut) els.gatePermitOut.textContent = c.permitLow + "–" + c.permitHigh + " wks target";
    if (els.gateFactoryOut) els.gateFactoryOut.textContent = c.factoryLow + "–" + c.factoryHigh + " wks target";
    if (els.gateSiteOut) els.gateSiteOut.textContent = c.daysLow + "–" + c.daysHigh + " days target";
    if (state.file) {
      els.estimateSource.textContent = (state.file.kind === "photo" ? "Photo added: " : "File added: ") + state.file.badge +
        (state.areaRead ? " / area read from plan" : (state.areaConfirmed ? " / area set" : " / baseline area"));
    } else if (state.sample && SAMPLES[state.sample]) {
      els.estimateSource.textContent = "Sample loaded: " + sampleShortName(SAMPLES[state.sample]);
    } else {
      els.estimateSource.textContent = "Planning assumptions";
    }
  }

  function reviewItems() {
    var items = [];
    var f = state.file;

    if (f) {
      if (f.kind === "photo") {
        if (f.url) items.push(["Photo", "Photo added. The plan desk reads the visible roof, shape, doors, and windows for a first model.", false]);
        else items.push(["Photo", "HEIC photo added. The plan desk converts it and builds a first model from the visible shape and openings.", false]);
        items.push(["Size", "Scale and hidden dimensions get confirmed before we fix the price.", true]);
      } else if (f.kind === "image") {
        items.push(["File", "SVG vector added. Confirm drawing units before machine export.", false]);
      } else if (f.kind === "pdf") {
        items.push(["File", (f.pages ? f.pages + (f.pages === 1 ? " page" : " pages") + " found. " : "") + "Confirm sheet scale and revision date.", false]);
      } else if (f.ext === "dxf") {
        items.push(["File", "DXF text added. Confirm layers and units before machine export.", false]);
      } else {
        items.push(["File", "DWG file added. The plan desk converts it to DXF before machine export.", false]);
      }
      if (state.areaRead) items.push(["Area", "Floor area read from the plan file: " + state.area.toLocaleString("en-US") + " sq ft. Check that it matches the finished floor area.", false]);
      else if (!state.areaConfirmed) items.push(["Area", "The floor area is still the 2,000 sq ft baseline. Enter the floor area from your plan so the estimate fits your file.", true]);
    } else if (state.sample && SAMPLES[state.sample]) {
      var s = SAMPLES[state.sample];
      if (s.group === "historic") items.push(["Sample", s.factName + " loaded from the public record. New-build concept; the estimate follows the size you set.", false]);
      else items.push(["Sample", s.factName + " loaded. Original concept model, not built. The estimate follows the size you set.", false]);
    } else {
      items.push(["File", "No file yet. The estimate uses a 2,000 sq ft baseline until you add a design or a sample.", true]);
    }

    if (state.shape === "ortho") items.push(["Shape", "Right angles only. Uses the standard panel path.", false]);
    else if (state.shape === "angles") items.push(["Shape", "Angled walls or cantilevers add a structural review.", false]);
    else items.push(["Shape", "Curves, faceted roofs, or long spans need an outside engineer sign-off.", false]);

    if (state.stories === 1) items.push(["Frame", "One story uses a slab-on-grade set plan.", false]);
    else if (state.stories === 2) items.push(["Frame", "Two stories add a floor cassette and stair core.", false]);
    else items.push(["Frame", "Three stories add a shear check and a larger crane plan.", false]);

    if (state.finish === "shell") items.push(["Finish", "Shell stops at weather-tight: frame, roof, windows, and exterior doors.", false]);
    else if (state.finish === "standard") items.push(["Finish", "Standard adds interior walls, floors, kitchen and bath rough-ins, and electrical.", false]);
    else items.push(["Finish", "Complete adds factory finishes, built-ins, a solar-ready roof, and a battery bay.", false]);

    if (state.site === "easy") items.push(["Site", "A truck and crane can reach the lot on a standard set plan.", false]);
    else if (state.site === "tight") items.push(["Site", "Tight lot: smaller crane and a staged panel set.", false]);
    else items.push(["Site", "Remote or steep: crew travel and material staging join the budget.", false]);

    items.push(["Code", "Local code, permits, and utility capacity stay in the plan check.", true]);
    return items;
  }

  function renderReadList() {
    var items = reviewItems();
    els.readList.innerHTML = items.map(function (item) {
      return '<li class="read-item' + (item[2] ? " read-item--soft" : "") + '">' +
        '<span class="read-tag">' + esc(item[0]) + '</span><p>' + esc(item[1]) + '</p></li>';
    }).join("");
    els.readCount.textContent = items.length + " checks";
  }

  /* ---------- Rendering ---------- */

  function renderDropzone() {
    var hasDesign = !!(state.file || state.sample);
    els.dropzone.classList.toggle("has-file", hasDesign);

    if (state.file) {
      var f = state.file;
      var isPhoto = f.kind === "photo";
      els.dropTitle.textContent = isPhoto ? "Photo added" : "Design added";
      els.dropText.textContent = isPhoto ? (f.url ? "Photo added. Enter the floor area from your plan below." : "HEIC photo added. Enter the floor area from your plan below. The plan desk converts the photo before pricing.") : (state.areaRead ? "File added. Area read from your plan: " + state.area.toLocaleString("en-US") + " sq ft." : "File added. Enter the floor area from your plan below.");
      els.dropFile.hidden = false;
      els.dropFileBadge.textContent = f.badge;
      els.dropFileName.textContent = f.name;
      els.dropFileName.title = f.name;
      els.dropFileMeta.textContent = [f.typeLabel, f.sizeLabel, f.details].filter(Boolean).join(" / ");
      els.chooseBtn.textContent = "Choose another file";
      els.sampleBtn.textContent = "Use the Home Alone sample";
      els.dropzone.setAttribute("aria-label", (isPhoto ? "Photo added: " : "Design added: ") + f.name + ". Press Enter to choose another file.");
    } else if (state.sample && SAMPLES[state.sample]) {
      var s = SAMPLES[state.sample];
      els.dropTitle.textContent = "Sample loaded";
      els.dropText.textContent = s.shortMeta + ". Planning estimate only.";
      els.dropFile.hidden = false;
      els.dropFileBadge.textContent = "SAMPLE";
      els.dropFileName.textContent = s.factName;
      els.dropFileName.title = s.factName;
      els.dropFileMeta.textContent = s.shortMeta + " / " + s.planId;
      els.chooseBtn.textContent = "Use my own file";
      els.sampleBtn.textContent = "Reload " + sampleShortName(s);
      els.dropzone.setAttribute("aria-label", "Sample loaded: " + sampleShortName(s) + ". Press Enter to add your own design file or photo.");
    } else {
      els.dropTitle.textContent = "Drop a plan or house photo here";
      els.dropText.textContent = "Start with one file: a plan, a sketch, or a photo of a house.";
      els.dropFile.hidden = true;
      els.chooseBtn.textContent = "Choose a file";
      els.sampleBtn.textContent = "No file handy? Try the Home Alone house";
      els.dropzone.setAttribute("aria-label", "Add a design file or a photo of a house. PDF, image, SVG, DXF, or DWG up to 25 megabytes. Press Enter to choose a file.");
    }
  }

  function renderPreview() {
    if (state.file) {
      var f = state.file;
      var isPhoto = f.kind === "photo";
      els.planStatus.textContent = isPhoto ? "PHOTO ADDED" : "FILE ADDED";
      els.planStatus.classList.add("is-ready");
      if (f.kind === "image" && f.url) {
        els.planStage.innerHTML = '<img class="plan-img" src="' + f.url + '" alt="Uploaded design preview: ' + esc(f.name) + '">';
      } else if (isPhoto && f.url) {
        els.planStage.innerHTML = '<img class="plan-img plan-photo" src="' + f.url + '" alt="House photo preview: ' + esc(f.name) + '">';
      } else if (f.kind === "pdf" && f.url) {
        els.planStage.innerHTML = '<iframe class="plan-frame" src="' + f.url + '" title="Uploaded PDF plan preview: ' + esc(f.name) + '"></iframe>';
      } else {
        var tail = isPhoto ? " The plan desk converts it and builds a first model from the visible shape and openings. We confirm hidden dimensions before we fix the price." : ". Layers and units are read in the plan check after you share the file.";
        els.planStage.innerHTML = '<div class="plan-cad"><strong>' + esc(f.badge) + '</strong><span>' + esc(f.name) + '</span><span>' +
          esc(f.details || (isPhoto ? "Photo" : "CAD file")) + tail + '</span></div>';
      }
    } else if (state.sample && SAMPLES[state.sample]) {
      var showRender = state.planView === "render";
      els.planStatus.textContent = showRender ? "CONCEPT RENDER" : "SAMPLE READY";
      els.planStatus.classList.add("is-ready");
      els.planStage.innerHTML = showRender ? sampleRenderHtml(SAMPLES[state.sample], "stage") : samplePlanSvg(SAMPLES[state.sample]);
    } else {
      els.planStatus.textContent = "NO FILE YET";
      els.planStatus.classList.remove("is-ready");
      els.planStage.innerHTML = '<div class="plan-empty"><div class="plan-empty__mark" aria-hidden="true">NO FILE</div>' +
        '<b>Your design appears here.</b><span>Add a plan or a photo in the box at the top, or load a sample to see how this works.</span>' +
        '<button class="link-btn" type="button" data-sample="home-alone">Try the Home Alone house</button></div>';
    }
  }

  function renderFacts() {
    if (state.file) {
      var f = state.file;
      els.factName.textContent = f.name;
      els.factName.title = f.name;
      var typeText = f.typeLabel + (f.details ? " / " + f.details : "");
      els.factType.textContent = typeText;
      els.factType.title = typeText;
      els.factSize.textContent = f.sizeLabel;
      els.factId.textContent = f.planId;
    } else if (state.sample && SAMPLES[state.sample]) {
      var s = SAMPLES[state.sample];
      els.factName.textContent = s.factName;
      els.factName.title = s.factName;
      els.factType.textContent = s.typeLabel;
      els.factType.title = s.typeLabel;
      els.factSize.textContent = "Sample data";
      els.factId.textContent = s.planId;
    } else {
      els.factName.textContent = "None yet";
      els.factName.title = "No file added yet";
      els.factType.textContent = "No file";
      els.factType.title = "No file";
      els.factSize.textContent = "0 KB";
      els.factId.textContent = "OF-PENDING";
    }
  }

  function renderControls() {
    els.areaInput.value = state.area;
    $$('input[name="stories"]').forEach(function (r) { r.checked = Number(r.value) === state.stories; });
    els.finishSelect.value = state.finish;
    els.shapeSelect.value = state.shape;
    els.siteSelect.value = state.site;
  }

  function renderAll() {
    renderControls();
    renderDropzone();
    renderPlanViews();
    renderPreview();
    renderFacts();
    renderSampleCredit();
    renderReadList();
    renderEstimate();
    updateHints();
    save();
  }

  function onScopeChange() {
    renderReadList();
    renderEstimate();
    updateHints();
    save();
  }

  /* ---------- State, links, and files ---------- */

  function normalizeScope(raw) {
    var out = {
      area: DEFAULTS.area, stories: DEFAULTS.stories, finish: DEFAULTS.finish,
      shape: DEFAULTS.shape, site: DEFAULTS.site, sample: DEFAULTS.sample
    };
    if (!raw || typeof raw !== "object") return out;
    var area = Number(raw.a != null ? raw.a : raw.area);
    if (Number.isFinite(area)) out.area = Math.min(20000, Math.max(600, Math.round(area)));
    var stories = Number(raw.s != null ? raw.s : raw.stories);
    if (stories === 1 || stories === 2 || stories === 3) out.stories = stories;
    var finish = raw.f != null ? raw.f : raw.finish;
    if (FINISH[finish]) out.finish = finish;
    var shape = raw.sh != null ? raw.sh : raw.shape;
    if (SHAPES[shape]) out.shape = shape;
    var site = raw.si != null ? raw.si : raw.site;
    if (SITES[site]) out.site = site;
    var rawSample = raw.sp != null ? raw.sp : (raw.sm != null ? raw.sm : raw.sample);
    if (typeof rawSample === "string" && SAMPLES[rawSample]) {
      out.sample = rawSample;
    } else if (rawSample === true || rawSample === 1 || rawSample === "1" || rawSample === "true") {
      out.sample = DEFAULT_SAMPLE;
      var legacy = SAMPLES[DEFAULT_SAMPLE];
      out.area = legacy.area;
      out.stories = legacy.stories;
      out.finish = legacy.finish;
      out.shape = legacy.shape;
      out.site = legacy.site;
    } else {
      out.sample = null;
    }
    return out;
  }

  function encodePlanToken() {
    var payload = { v: 2, a: state.area, s: state.stories, f: state.finish, sh: state.shape, si: state.site, sp: state.sample || null };
    return btoa(JSON.stringify(payload)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  }

  function decodePlanToken(token) {
    try {
      var text = String(token).replace(/-/g, "+").replace(/_/g, "/");
      while (text.length % 4) text += "=";
      return JSON.parse(atob(text));
    } catch (err) { return null; }
  }

  function save() {
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify({
        area: state.area, stories: state.stories, finish: state.finish,
        shape: state.shape, site: state.site, sample: state.sample
      }));
    } catch (err) { /* storage can be blocked */ }
  }

  function scrollToReader() {
    if (!els.reader) return;
    els.reader.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "start" });
  }

  function loadSample(sampleId, resetChoices) {
    var s = SAMPLES[sampleId] || SAMPLES[DEFAULT_SAMPLE];
    dropCurrentFile();
    state.sample = s.id;
    state.busy = false;
    state.planView = "plan";
    state.areaConfirmed = true;
    state.areaRead = false;
    if (resetChoices !== false) {
      state.area = s.area;
      state.stories = s.stories;
      state.finish = s.finish;
      state.shape = s.shape;
      state.site = s.site;
    }
    els.fileInput.value = "";
    clearDropError();
    renderAll();
    if (s.group === "historic") toast("Sample loaded: " + sampleShortName(s) + " from the public record. Planning estimate only.");
    else toast("Concept sample loaded: " + sampleShortName(s) + ". Not built.");
    window.setTimeout(scrollToReader, 220);
  }

  function removeDesign() {
    dropCurrentFile();
    state.sample = null;
    state.planView = "plan";
    state.areaConfirmed = true;
    state.areaRead = false;
    els.fileInput.value = "";
    clearDropError();
    renderAll();
    toast("Design removed. The estimate uses a 2,000 sq ft baseline.");
  }

  function planBrief() {
    var c = calc();
    var f = state.file;
    var now = new Date();
    var lines = [];
    lines.push("OPENFRAME PLAN SUMMARY");
    lines.push("Generated: " + now.toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" }));
    lines.push("Status: Planning estimate, not a quote.");
    lines.push("");
    lines.push("DESIGN FILE");
    if (f) {
      lines.push("File: " + f.name);
      lines.push("Type: " + f.typeLabel + (f.details ? " / " + f.details : ""));
      lines.push("Size: " + f.sizeLabel);
      lines.push("Plan ID: " + f.planId);
    } else if (state.sample && SAMPLES[state.sample]) {
      var sample = SAMPLES[state.sample];
      lines.push("File: Sample, " + sample.factName + " (built into the page)");
      lines.push("Plan ID: " + sample.planId);
      lines.push("Basis: " + sample.sampleNote);
    } else {
      lines.push("File: None added. A 2,000 sq ft baseline is used.");
      lines.push("Plan ID: OF-PENDING");
    }
    if (f && f.kind === "photo") {
      lines.push("Read: Photo. First model comes from the visible shape and openings. Confirm hidden dimensions before we fix the price.");
    }
    lines.push("");
    lines.push("YOUR CHOICES");
    lines.push("Area: " + c.area.toLocaleString("en-US") + " sq ft" + (state.areaRead ? " (read from the plan file)" : ""));
    lines.push("Stories: " + state.stories + " (" + STORY_DATA[state.stories].label + ")");
    lines.push("Finish level: " + FINISH[state.finish].label);
    lines.push("House shape: " + SHAPES[state.shape].label);
    lines.push("Truck access to the lot: " + SITES[state.site].label);
    lines.push("");
    lines.push("COST BREAKDOWN (planning estimate, rounded to the nearest $100)");
    lines.push("Materials and parts (58%): " + money(c.materials));
    lines.push("Robot cells and factory labor (23%): " + money(c.machine));
    lines.push("Site crew and set (13%): " + money(c.site));
    lines.push("Shipping, quality checks, and plan desk (6%): " + money(c.desk));
    lines.push("Factory cost (at invoice): " + money(c.pass));
    lines.push("OPENFRAME fee (5% of factory cost): " + money(c.fee));
    lines.push("ESTIMATED TOTAL: " + money(c.total));
    lines.push("Estimated per sq ft: $" + c.perSqft.toLocaleString("en-US"));
    lines.push("");
    lines.push("SCHEDULE (planning targets)");
    lines.push("Plan check: 2 days");
    lines.push("Permit window: " + c.permitLow + " to " + c.permitHigh + " weeks");
    lines.push("Factory window: " + c.factoryLow + " to " + c.factoryHigh + " weeks");
    lines.push("Permit + factory: " + c.weeksLow + " to " + c.weeksHigh + " weeks");
    lines.push("Site days: " + c.daysLow + " to " + c.daysHigh + " days");
    lines.push("");
    lines.push("HOW THE RUN EXECUTES (target)");
    lines.push("Gate 01 Plan read: plan desk. Output: measured model and gap list. Target: 2 days. Your sign-off: confirm the facts and add missing dimensions.");
    lines.push("Gate 02 Fixed scope: project lead. Output: written scope, target cost, and schedule. Target: 2 days. Your sign-off: approve one scope and one estimated total.");
    lines.push("Gate 03 Permit and machine files: engineer and production planner. Output: permit set, panel cut files, and set sequence. Target: " + c.permitLow + " to " + c.permitHigh + " weeks. Your sign-off: release the job to production.");
    lines.push("Gate 04 Factory build: factory manager. Output: numbered kit, QA photo log, and packing list. Target: " + c.factoryLow + " to " + c.factoryHigh + " weeks. Your sign-off: release the kit to ship.");
    lines.push("Gate 05 Site set and handover: site lead. Output: set checklist and handover file. Target: " + c.daysLow + " to " + c.daysHigh + " site days. The site crew and autonomous units set the kit and scan each day. Your sign-off: walk the set and sign handover.");
    lines.push("Release rule: no material is cut and no factory slot is booked until Gate 03 is signed.");
    lines.push("");
    lines.push("ROBOT CELLS ON THE RUN (planning targets)");
    lines.push("Cell 01 Laser scan: map slab grid and check set frame. Target 3 mm in 3 m.");
    lines.push("Cell 02 Timber cut: cut and label wall, floor, and trim parts. Target 1 mm cut tolerance.");
    lines.push("Cell 03 Steel weld: weld and check connectors and frame nodes. Target 1 mm jig tolerance.");
    lines.push("Cell 04 Stone cut: cut and place stone slabs, sills, and hearths. Target 1 mm joint tolerance.");
    lines.push("Cell 05 Finish spray: seal, finish, and measure every coated part. Target within 5% of spec.");
    lines.push("Cell 06 Panel set: hold panels on the grid and check plumb and square. Target 3 mm in 3 m.");
    lines.push("Cell 07 Stone carve: carve relief, fluting, lettering, and mantels. Target 0.5 mm surface tolerance.");
    lines.push("Cell 08 Cast iron: cast grates, railings, firebacks, and bases. Target 2 mm casting tolerance.");
    lines.push("Cell 09 Pattern print: print full-scale patterns, molds, jigs, and detail parts. Target 0.5 mm layer tolerance.");
    lines.push("Cell 10 Tile print: print and glaze tile and mosaic panels. Target 1 mm print registration.");
    lines.push("Cell 11 Metal print: print steel and bronze nodes and brackets. Target 1 mm print tolerance.");
    lines.push("Cell 12 Glass form: bend and laminate curved glass panes. Target 1 mm bend tolerance.");
    lines.push("");
    lines.push("ON-SITE AUTONOMOUS CREW (planning targets)");
    lines.push("Site unit 01 Stone setter: set cut stone on straight or curved art walls and cladding. Target 2 mm joint tolerance.");
    lines.push("Site unit 02 Form, rebar, and concrete: tie rebar, set formwork, and print sculpted concrete. Target 5 mm placement tolerance.");
    lines.push("Site unit 03 Survey drone: scan the site, compare it with the plan, and flag misses. Target 3 mm in 3 m.");
    lines.push("Site unit 04 Panel and glass setter: hold and align panels, glass, and stone slabs. Target 3 mm in 3 m.");
    lines.push("Site unit 05 Robotic stone carver: carve relief and lettering on set stone. Target 0.5 mm carve tolerance.");
    lines.push("Site unit 06 Surface print rover: print tile and surface texture on set walls and decks. Target 1 mm registration.");
    lines.push("Tolerance note: planning targets, not certified limits. Final tolerances follow the engineer's drawings and local code.");
    lines.push("");
    lines.push("CUSTOM COST RULE");
    lines.push("One approved plan drives the twelve factory cells and the six site units. A one-off shape does not add a custom design fee or a custom tooling line. More material, more machine hours, and harder site access add cost. A complex shape carries a higher planning factor in the estimate.");
    lines.push("");
    lines.push("NOT INCLUDED");
    lines.push("Land, site work, utility hookups, local permits, taxes, and outside engineers.");
    lines.push("");
    lines.push("NOTES");
    lines.push("Planning estimate only. Final scope and price follow a plan check and a written site report.");
    return lines.join("\n");
  }

  function buildPrintSheet() {
    var el = document.getElementById("printSheet");
    if (!el) return;
    var lines = planBrief().split("\n");
    var html = [];
    for (var i = 0; i < lines.length; i++) {
      var line = lines[i];
      if (!line) continue;
      if (i === 0) { html.push("<h1>" + esc(line) + "</h1>"); continue; }
      var isHead = /^[A-Z0-9][A-Z0-9 +()%./-]+$/.test(line) && line.length > 2;
      if (isHead) html.push("<h2>" + esc(line) + "</h2>");
      else if (i <= 2) html.push('<p class="print-meta">' + esc(line) + "</p>");
      else if (line.indexOf("ESTIMATED TOTAL:") === 0) html.push('<p class="print-total">' + esc(line) + "</p>");
      else html.push("<p>" + esc(line) + "</p>");
    }
    el.innerHTML = html.join("");
  }

  function printSummary() {
    buildPrintSheet();
    window.print();
  }

  function downloadBrief() {
    var c = calc();
    var f = state.file;
    var id = f ? f.planId : (state.sample && SAMPLES[state.sample] ? SAMPLES[state.sample].planId : "OF-DRAFT");
    var blob = new Blob([planBrief()], { type: "text/plain;charset=utf-8" });
    var url = URL.createObjectURL(blob);
    var a = document.createElement("a");
    a.href = url;
    a.download = "openframe-summary-" + id.replace(/[^A-Za-z0-9-]/g, "") + ".txt";
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(function () { URL.revokeObjectURL(url); }, 1200);
    toast("Summary downloaded.");
  }

  function legacyCopy(text) {
    var ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.style.position = "fixed";
    ta.style.top = "-1000px";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    var ok = false;
    try { ok = document.execCommand("copy"); } catch (err) { ok = false; }
    ta.remove();
    return ok;
  }

  function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) {
      return navigator.clipboard.writeText(text).then(function () { return true; }).catch(function () { return legacyCopy(text); });
    }
    return Promise.resolve(legacyCopy(text));
  }

  function sharePlan() {
    var token = encodePlanToken();
    var base = location.origin + location.pathname;
    var url = base + "?plan=" + token + "#reader";
    copyText(url).then(function (ok) {
      if (!ok) {
        toast("Copy failed in this browser. Use Download summary instead.");
        return;
      }
      try { history.replaceState(null, "", "?plan=" + token + location.hash); } catch (err) { /* no-op */ }
      toast(state.file ? "Share link copied. It carries your numbers, not your file." : "Share link copied.");
    });
  }

  /* ---------- Events ---------- */

  function openFileDialog() { els.fileInput.click(); }

  $$("[data-open-file]").forEach(function (btn) { btn.addEventListener("click", openFileDialog); });
  els.chooseBtn.addEventListener("click", function (e) { e.stopPropagation(); openFileDialog(); });
  els.sampleBtn.addEventListener("click", function (e) { e.stopPropagation(); loadSample(state.sample || DEFAULT_SAMPLE, true); });
  document.addEventListener("click", function (e) {
    var btn = e.target.closest ? e.target.closest("[data-sample]") : null;
    if (!btn) return;
    e.preventDefault();
    loadSample(btn.getAttribute("data-sample"), true);
  });
  document.addEventListener("click", function (e) {
    var tab = e.target.closest ? e.target.closest("[data-sample-view]") : null;
    if (tab) {
      var media = tab.closest(".sample-media");
      if (!media) return;
      var view = tab.getAttribute("data-sample-view");
      $$("[data-sample-view]", media).forEach(function (b) {
        var on = b === tab;
        b.classList.toggle("is-active", on);
        b.setAttribute("aria-pressed", on ? "true" : "false");
      });
      $$("[data-sample-panel]", media).forEach(function (panel) {
        panel.hidden = panel.getAttribute("data-sample-panel") !== view;
        panel.setAttribute("aria-hidden", panel.hidden ? "true" : "false");
      });
      return;
    }
    var viewBtn = e.target.closest ? e.target.closest("[data-plan-view]") : null;
    if (!viewBtn) return;
    state.planView = viewBtn.getAttribute("data-plan-view") === "render" ? "render" : "plan";
    renderPlanViews();
    renderPreview();
  });
  if (els.removeFile) els.removeFile.addEventListener("click", function (e) { e.stopPropagation(); removeDesign(); });
  els.fileInput.addEventListener("change", function () {
    var picked = els.fileInput.files && els.fileInput.files[0];
    els.fileInput.value = "";
    if (picked) handleFile(picked);
  });

  els.dropzone.addEventListener("click", function (e) {
    if (e.target.closest("button, a, input")) return;
    openFileDialog();
  });
  els.dropzone.addEventListener("keydown", function (e) {
    if (e.target !== els.dropzone) return;
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      openFileDialog();
    }
  });
  ["dragenter", "dragover"].forEach(function (evt) {
    els.dropzone.addEventListener(evt, function (e) {
      e.preventDefault();
      e.stopPropagation();
      els.dropzone.classList.add("is-drag");
    });
  });
  els.dropzone.addEventListener("dragleave", function (e) {
    if (!els.dropzone.contains(e.relatedTarget)) els.dropzone.classList.remove("is-drag");
  });
  els.dropzone.addEventListener("drop", function (e) {
    e.preventDefault();
    e.stopPropagation();
    els.dropzone.classList.remove("is-drag");
    var files = e.dataTransfer && e.dataTransfer.files;
    if (files && files[0]) handleFile(files[0]);
  });
  ["dragover", "drop"].forEach(function (evt) {
    window.addEventListener(evt, function (e) { if (!els.dropzone.contains(e.target)) e.preventDefault(); });
  });

  els.areaInput.addEventListener("input", function () {
    var v = Number(els.areaInput.value);
    if (els.areaInput.value === "" || !Number.isFinite(v)) return;
    if (v < 600 || v > 20000) return;
    state.area = v;
    state.areaConfirmed = true;
    state.areaRead = false;
    onScopeChange();
  });
  els.areaInput.addEventListener("change", function () {
    var v = Number(els.areaInput.value);
    if (!Number.isFinite(v) || v <= 0) v = DEFAULTS.area;
    v = Math.min(20000, Math.max(600, Math.round(v / 50) * 50));
    state.area = v;
    state.areaConfirmed = true;
    state.areaRead = false;
    els.areaInput.value = v;
    onScopeChange();
  });
  $$('input[name="stories"]').forEach(function (radio) {
    radio.addEventListener("change", function () {
      if (!radio.checked) return;
      state.stories = Number(radio.value);
      onScopeChange();
    });
  });
  els.finishSelect.addEventListener("change", function () { state.finish = els.finishSelect.value; onScopeChange(); });
  els.shapeSelect.addEventListener("change", function () { state.shape = els.shapeSelect.value; onScopeChange(); });
  els.siteSelect.addEventListener("change", function () { state.site = els.siteSelect.value; onScopeChange(); });

  els.resetBtn.addEventListener("click", function () {
    var s = state.sample ? SAMPLES[state.sample] : null;
    if (s) {
      state.area = s.area;
      state.stories = s.stories;
      state.finish = s.finish;
      state.shape = s.shape;
      state.site = s.site;
      state.areaConfirmed = true;
      state.areaRead = false;
      renderAll();
      toast("Estimate reset to the " + sampleShortName(s) + " sample.");
      return;
    }
    state.area = DEFAULTS.area;
    state.stories = DEFAULTS.stories;
    state.finish = DEFAULTS.finish;
    state.shape = DEFAULTS.shape;
    state.site = DEFAULTS.site;
    state.sample = null;
    state.areaConfirmed = true;
    state.areaRead = false;
    renderAll();
    toast("Estimate reset to the 2,000 sq ft Standard baseline.");
  });
  els.downloadBtn.addEventListener("click", downloadBrief);
  els.printBtn.addEventListener("click", printSummary);
  els.shareBtn.addEventListener("click", sharePlan);

  /* ---------- Header, nav, and reveal ---------- */

  function onScroll() {
    if (els.header) els.header.classList.toggle("is-solid", window.scrollY > 16);
  }
  onScroll();
  window.addEventListener("scroll", onScroll, { passive: true });

  function closeNav() {
    if (!els.nav || !els.navToggle) return;
    els.nav.classList.remove("is-open");
    els.navToggle.setAttribute("aria-expanded", "false");
  }
  if (els.navToggle && els.nav) {
    els.navToggle.addEventListener("click", function () {
      var open = els.nav.classList.toggle("is-open");
      els.navToggle.setAttribute("aria-expanded", open ? "true" : "false");
    });
    $$("a, [data-open-file]", els.nav).forEach(function (el) { el.addEventListener("click", closeNav); });
    document.addEventListener("click", function (e) {
      if (!els.header.contains(e.target)) closeNav();
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape") closeNav();
    });
  }

  var revealEls = $$(".reveal");
  if ("IntersectionObserver" in window && !reduceMotion) {
    var io = new IntersectionObserver(function (entries, observer) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add("in");
          observer.unobserve(entry.target);
        }
      });
    }, { rootMargin: "0px 0px -8% 0px", threshold: 0.08 });
    revealEls.forEach(function (el) { io.observe(el); });
    /* Safety net: content never stays hidden if the observer misses an element. */
    window.setTimeout(function () {
      revealEls.forEach(function (el) { el.classList.add("in"); });
    }, 1500);
  } else {
    revealEls.forEach(function (el) { el.classList.add("in"); });
  }

  /* ---------- Boot ---------- */

  function boot() {
    var params = new URLSearchParams(location.search);
    var token = params.get("plan");
    var restored = null;
    var fromLink = false;

    if (token) {
      var decoded = decodePlanToken(token);
      if (decoded) {
        restored = normalizeScope(decoded);
        fromLink = true;
      }
    }
    if (!restored) {
      try {
        restored = normalizeScope(JSON.parse(localStorage.getItem(STORE_KEY) || "null"));
      } catch (err) {
        restored = normalizeScope(null);
      }
    }

    state.area = restored.area;
    state.stories = restored.stories;
    state.finish = restored.finish;
    state.shape = restored.shape;
    state.site = restored.site;
    state.sample = restored.sample;
    state.file = null;
    state.areaConfirmed = true;
    state.areaRead = false;

    buildSampleMedia();
    renderAll();
    if (fromLink) toast("Estimate loaded from the link.");
  }

  boot();
})();
