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
      alt: "Concept blueprint for a three-story Georgian house inspired by the Home Alone house, with living, dining, kitchen, library, foyer, and stair hall.",
      art: [
        '<g fill="none" stroke="#1547d8" stroke-linejoin="miter">',
        '<rect x="110" y="80" width="500" height="400" stroke-width="4"/>',
        '<path d="M300 80V480M420 80V480M110 280H300M420 280H600" stroke-width="2.5"/>',
        '</g>',
        '<g fill="none" stroke="#8ea6ff" stroke-width="7">',
        '<path d="M162 80H238M462 80H538M110 152V228M600 152V228M110 332V408M600 332V408M162 480H238M462 480H538"/>',
        '</g>',
        '<g fill="#f2f6fb"><rect x="342" y="476" width="36" height="8"/><rect x="296" y="156" width="8" height="38"/><rect x="416" y="156" width="8" height="38"/><rect x="296" y="332" width="8" height="38"/><rect x="416" y="332" width="8" height="38"/></g>',
        '<g fill="none" stroke="#ff5722" stroke-width="1.8">',
        '<path d="M342 480a36 36 0 0 1 36-36M342 480v-36"/>',
        '<path d="M300 156h-36M300 156v36M420 156h36M420 156v36M300 332h-36M300 332v36M420 332h36M420 332v36"/>',
        '</g>',
        svgText(128, 140, 'LIVING', 14.5),
        svgText(128, 158, "20'-0\" × 20'-0\"", 9.6, 'bp-sub', null, '#5f6560', 400, 0.5),
        svgText(128, 338, 'DINING', 14.5),
        svgText(128, 356, "20'-0\" × 20'-0\"", 9.6, 'bp-sub', null, '#5f6560', 400, 0.5),
        svgText(438, 140, 'LIBRARY', 14.5),
        svgText(438, 158, "19'-0\" × 20'-0\"", 9.6, 'bp-sub', null, '#5f6560', 400, 0.5),
        svgText(438, 338, 'KITCHEN', 14.5),
        svgText(438, 356, "19'-0\" × 20'-0\"", 9.6, 'bp-sub', null, '#5f6560', 400, 0.5),
        svgText(360, 156, 'FOYER', 11.2, 'bp-label', 'middle'),
        svgText(360, 332, 'STAIR HALL', 10.6, 'bp-label', 'middle')
      ].join('')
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
      alt: "Concept blueprint for a three-story Tudor manor inspired by the Godfather house, with living, dining, library, kitchen, grand hall, porch, and pool.",
      art: [
        '<path d="M280 410V450H360V410" fill="none" stroke="#1547d8" stroke-width="4"/>',
        '<g fill="none" stroke="#1547d8" stroke-linejoin="miter">',
        '<rect x="120" y="70" width="400" height="340" stroke-width="4"/>',
        '<path d="M270 70V410M370 70V410M120 240H270M370 240H520M190 240V410M450 240V410" stroke-width="2.5"/>',
        '</g>',
        '<g fill="none" stroke="#8ea6ff" stroke-width="7">',
        '<path d="M150 70H230M410 70H490M120 130V210M520 130V210M120 300V370M520 300V370M170 410H240M400 410H470"/>',
        '</g>',
        '<rect x="548" y="306" width="64" height="76" rx="24" fill="#8ea6ff" fill-opacity=".32" stroke="#1547d8" stroke-width="2"/>',
        '<path d="M86 450H520" fill="none" stroke="#ff5722" stroke-width="1.3" stroke-dasharray="6 5"/>',
        '<g fill="#f2f6fb"><rect x="302" y="446" width="36" height="8"/></g>',
        '<g fill="none" stroke="#ff5722" stroke-width="1.8"><path d="M302 450a36 36 0 0 1 36-36M302 450v-36"/></g>',
        svgText(136, 124, 'LIVING', 14.5),
        svgText(136, 142, "24'-0\" × 18'-0\"", 9.6, 'bp-sub', null, '#5f6560', 400, 0.5),
        svgText(136, 300, 'DINING', 14.5),
        svgText(136, 318, "15'-0\" × 17'-0\"", 9.6, 'bp-sub', null, '#5f6560', 400, 0.5),
        svgText(386, 124, 'LIBRARY', 14.5),
        svgText(386, 142, "19'-0\" × 18'-0\"", 9.6, 'bp-sub', null, '#5f6560', 400, 0.5),
        svgText(386, 300, 'KITCHEN', 14.5),
        svgText(386, 318, "15'-0\" × 17'-0\"", 9.6, 'bp-sub', null, '#5f6560', 400, 0.5),
        svgText(320, 156, 'GRAND HALL', 10.2, 'bp-label', 'middle'),
        svgText(320, 174, 'ENTRY', 9.2, 'bp-sub', 'middle', '#5f6560', 400, 0.6),
        svgText(320, 304, 'FOYER', 10.6, 'bp-label', 'middle'),
        svgText(320, 436, 'PORCH', 9.2, 'bp-sub', 'middle', '#5f6560', 400, 0.7),
        svgText(580, 402, 'POOL', 9.6, 'bp-sub', 'middle', '#1547d8', 500, 0.8)
      ].join('')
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
      alt: "Concept blueprint for a two-story Arts and Crafts house inspired by the Gamble House, with living, dining, library, kitchen, hall, and sleeping porch.",
      art: [
        '<path d="M100 100H500V140H620V300H500V430H160V480H100Z" fill="#1547d8" fill-opacity=".05"/>',
        '<g fill="none" stroke="#1547d8" stroke-linejoin="miter">',
        '<path d="M100 100H500V140H620V300H500V430H160V480H100Z" stroke-width="4"/>',
        '<path d="M270 100V430M350 100V430M100 250H270M350 300H500" stroke-width="2.5"/>',
        '</g>',
        '<g fill="none" stroke="#8ea6ff" stroke-width="7">',
        '<path d="M138 100H236M392 100H478M100 150V220M100 318V392M620 178V252M220 430H270M370 430H462"/>',
        '</g>',
        '<g fill="#f2f6fb"><rect x="116" y="476" width="28" height="8"/></g>',
        '<g fill="none" stroke="#ff5722" stroke-width="1.8">',
        '<path d="M116 480a28 28 0 0 1 28-28M116 480v-28"/>',
        '<path d="M160 430h42M500 262h40" stroke-width="1.5" stroke-dasharray="6 5"/>',
        '</g>',
        svgText(120, 142, 'LIVING', 14.5),
        svgText(120, 160, "22'-0\" × 19'-0\"", 9.6, 'bp-sub', null, '#5f6560', 400, 0.5),
        svgText(120, 302, 'DINING', 14.5),
        svgText(120, 320, "22'-0\" × 19'-0\"", 9.6, 'bp-sub', null, '#5f6560', 400, 0.5),
        svgText(370, 142, 'LIBRARY', 14.5),
        svgText(370, 160, "19'-0\" × 20'-0\"", 9.6, 'bp-sub', null, '#5f6560', 400, 0.5),
        svgText(370, 334, 'KITCHEN', 14.5),
        svgText(370, 352, "19'-0\" × 13'-0\"", 9.6, 'bp-sub', null, '#5f6560', 400, 0.5),
        svgText(310, 196, 'HALL', 11.4, 'bp-label', 'middle'),
        svgText(310, 214, 'STAIR', 9.2, 'bp-sub', 'middle', '#5f6560', 400, 0.6),
        svgText(560, 214, 'SLEEPING', 11.2, 'bp-label', 'middle'),
        svgText(560, 230, 'PORCH', 9.2, 'bp-sub', 'middle', '#5f6560', 400, 0.6)
      ].join('')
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
      alt: "Concept blueprint for a one-story desert-modern house inspired by Twin Palms, with living, dining, kitchen, study, bedroom, and a piano-shaped pool.",
      art: [
        '<rect x="470" y="330" width="88" height="86" rx="20" fill="#8ea6ff" fill-opacity=".32" stroke="#1547d8" stroke-width="2"/>',
        '<g fill="none" stroke="#1547d8" stroke-linejoin="miter">',
        '<rect x="120" y="100" width="330" height="330" stroke-width="4"/>',
        '<path d="M285 100V430M285 265H450M285 335H450" stroke-width="2.5"/>',
        '</g>',
        '<g fill="none" stroke="#8ea6ff" stroke-width="7">',
        '<path d="M160 100H260M310 100H420M120 140V230M120 300V390M450 140V230M450 300V390"/>',
        '</g>',
        '<g fill="none" stroke="#ff5722" stroke-width="1.8">',
        '<path d="M285 180h36M285 180v36M285 380h36M285 380v36"/>',
        '</g>',
        svgText(134, 138, 'LIVING', 14.2),
        svgText(134, 155, 'opens to pool', 9.2, 'bp-sub', null, '#5f6560', 400, 0.4),
        svgText(134, 302, 'DINING', 14.2),
        svgText(134, 319, "18'-0\" × 16'-0\"", 9.6, 'bp-sub', null, '#5f6560', 400, 0.5),
        svgText(300, 138, 'KITCHEN', 13.4),
        svgText(300, 155, 'flat roof', 9.2, 'bp-sub', null, '#5f6560', 400, 0.4),
        svgText(300, 300, 'STUDY', 14.2),
        svgText(300, 372, 'BED 01', 13.8),
        svgText(514, 360, 'POOL', 10.4, 'bp-sub', 'middle', '#1547d8', 500, 0.8),
        svgText(514, 377, 'piano shape', 8.8, 'bp-sub', 'middle', '#5f6560', 400, 0.4),
        svgText(528, 78, 'PATIO / TWO PALMS', 9.2, 'bp-note', 'middle', '#5f6560', 400, 0.6),
        svgText(360, 462, 'GUEST WING / CARPORT', 9.2, 'bp-note', 'middle', '#5f6560', 400, 0.6)
      ].join('')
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
      alt: "Concept blueprint for a three-level circular house inspired by the Honeymoon Hideaway, with round rooms around a central living room and fireplace, plus a pool.",
      art: [
        '<path d="M532 86L598 112L586 170L518 162L502 112Z" fill="#8ea6ff" fill-opacity=".32" stroke="#1547d8" stroke-width="2"/>',
        '<g fill="#1547d8" fill-opacity=".05" stroke="#1547d8" stroke-width="4">',
        '<circle cx="350" cy="255" r="92"/>',
        '<circle cx="350" cy="142" r="58"/>',
        '<circle cx="204" cy="318" r="68"/>',
        '<circle cx="496" cy="318" r="68"/>',
        '<circle cx="350" cy="414" r="48"/>',
        '</g>',
        '<g fill="none" stroke="#ff5722" stroke-width="1.8">',
        '<circle cx="350" cy="255" r="12"/>',
        '<path d="M338 255h24M350 243v24"/>',
        '</g>',
        svgText(350, 240, 'LIVING', 13.6, 'bp-label', 'middle'),
        svgText(350, 282, 'FIREPLACE', 8.8, 'bp-sub', 'middle', '#5f6560', 400, 0.5),
        svgText(350, 130, 'KITCHEN', 11.2, 'bp-label', 'middle'),
        svgText(350, 146, 'round island', 8.6, 'bp-sub', 'middle', '#5f6560', 400, 0.4),
        svgText(204, 312, 'OWNER SUITE', 10.6, 'bp-label', 'middle'),
        svgText(204, 328, 'view deck', 8.8, 'bp-sub', 'middle', '#5f6560', 400, 0.4),
        svgText(496, 312, 'GUEST SUITE', 10.6, 'bp-label', 'middle'),
        svgText(496, 328, 'bath', 8.8, 'bp-sub', 'middle', '#5f6560', 400, 0.4),
        svgText(350, 412, 'ENTRY', 10.2, 'bp-label', 'middle'),
        svgText(550, 134, 'POOL', 9.2, 'bp-sub', 'middle', '#1547d8', 500, 0.8),
        svgText(178, 88, '4 ROUND ROOMS', 9.2, 'bp-note', 'middle', '#5f6560', 400, 0.6),
        svgText(178, 102, 'WINGED ROOF', 9.2, 'bp-note', 'middle', '#5f6560', 400, 0.6)
      ].join('')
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
      alt: "Concept blueprint for a one-story Spanish Colonial Revival house inspired by Marilyn Monroe's Brentwood home, with living, dining, kitchen, three bedrooms, a bath, a courtyard, and a pool.",
      art: [
        '<rect x="350" y="424" width="220" height="44" rx="20" fill="#8ea6ff" fill-opacity=".32" stroke="#1547d8" stroke-width="2"/>',
        '<path d="M110 100H580V290H450V400H110Z" fill="#1547d8" fill-opacity=".05"/>',
        '<g fill="none" stroke="#1547d8" stroke-linejoin="miter">',
        '<path d="M110 100H580V290H450V400H110Z" stroke-width="4"/>',
        '<path d="M290 100V400M290 250H450M290 325H450M450 290V400M450 345H580" stroke-width="2.5"/>',
        '</g>',
        '<g fill="none" stroke="#8ea6ff" stroke-width="7">',
        '<path d="M150 100H250M320 100H400M500 100H560M110 140V220M110 300V370M580 310V370M320 400H420"/>',
        '</g>',
        '<g fill="none" stroke="#ff5722" stroke-width="1.8">',
        '<path d="M290 170h32M290 170v32M450 180a36 36 0 0 1 36 36M450 216v-36" stroke-width="1.5"/>',
        '<path d="M132 322h32v32h-32z"/>',
        '</g>',
        '<g fill="#f2f6fb"><rect x="292" y="396" width="36" height="8"/></g>',
        '<g fill="none" stroke="#ff5722" stroke-width="1.8"><path d="M292 400a36 36 0 0 1 36-36M292 400v-36"/></g>',
        svgText(124, 138, 'LIVING', 14.2),
        svgText(124, 155, 'fireplace', 9.2, 'bp-sub', null, '#5f6560', 400, 0.4),
        svgText(124, 292, 'DINING', 14.2),
        svgText(124, 309, "18'-0\" × 15'-0\"", 9.6, 'bp-sub', null, '#5f6560', 400, 0.5),
        svgText(304, 138, 'KITCHEN', 13.4),
        svgText(304, 262, 'BED 01', 13.4),
        svgText(304, 352, 'BED 02', 13.4),
        svgText(515, 326, 'BED 03', 11.2, 'bp-label', 'middle'),
        svgText(515, 380, 'BATH', 10.8, 'bp-label', 'middle'),
        svgText(518, 190, 'COURTYARD', 11.6, 'bp-label', 'middle'),
        svgText(518, 207, 'open to sky', 8.8, 'bp-sub', 'middle', '#5f6560', 400, 0.4),
        svgText(460, 452, 'POOL', 10.4, 'bp-sub', 'middle', '#1547d8', 500, 0.8),
        svgText(346, 78, 'TERRACOTTA ROOF / ARCHED ENTRY', 9.2, 'bp-note', 'middle', '#5f6560', 400, 0.6)
      ].join('')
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
      alt: "Concept blueprint for a two-story brick Tudor house inspired by Nat King Cole's Hancock Park home, with living, dining, library, kitchen, great hall, stair hall, and porch.",
      art: [
        '<path d="M288 430V462H412V430" fill="none" stroke="#1547d8" stroke-width="4"/>',
        '<g fill="none" stroke="#1547d8" stroke-linejoin="miter">',
        '<rect x="110" y="80" width="480" height="350" stroke-width="4"/>',
        '<path d="M250 80V430M430 80V430M110 250H250M430 250H590M250 330H430" stroke-width="2.5"/>',
        '</g>',
        '<g fill="none" stroke="#8ea6ff" stroke-width="7">',
        '<path d="M150 80H220M470 80H550M110 130V210M110 300V380M590 300V380M470 430H540"/>',
        '</g>',
        '<g fill="#f2f6fb"><rect x="332" y="426" width="36" height="8"/></g>',
        '<g fill="none" stroke="#ff5722" stroke-width="1.8"><path d="M332 430a36 36 0 0 1 36-36M332 430v-36"/></g>',
        svgText(126, 134, 'LIVING', 14.2),
        svgText(126, 151, 'fireplace', 9.2, 'bp-sub', null, '#5f6560', 400, 0.4),
        svgText(126, 304, 'DINING', 14.2),
        svgText(126, 321, "22'-0\" × 18'-0\"", 9.6, 'bp-sub', null, '#5f6560', 400, 0.5),
        svgText(446, 134, 'LIBRARY', 14.2),
        svgText(446, 151, 'panelled study', 9.2, 'bp-sub', null, '#5f6560', 400, 0.4),
        svgText(446, 304, 'KITCHEN', 14.2),
        svgText(446, 321, 'service stair', 9.2, 'bp-sub', null, '#5f6560', 400, 0.4),
        svgText(340, 140, 'GREAT HALL', 12.4, 'bp-label', 'middle'),
        svgText(340, 157, 'double height', 8.8, 'bp-sub', 'middle', '#5f6560', 400, 0.5),
        svgText(340, 296, 'STAIR HALL', 11.2, 'bp-label', 'middle'),
        svgText(340, 364, 'PORCH', 11.4, 'bp-label', 'middle'),
        svgText(340, 381, 'front entry', 8.8, 'bp-sub', 'middle', '#5f6560', 400, 0.5)
      ].join('')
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
      alt: "Concept blueprint for a one-story desert-modern estate inspired by Dinah Shore's Palm Springs house, with living, dining and bar, kitchen, three bedrooms, an entry, a pool, and a tennis court.",
      art: [
        '<rect x="500" y="120" width="94" height="106" rx="8" fill="#8ea6ff" fill-opacity=".32" stroke="#1547d8" stroke-width="2"/>',
        '<rect x="490" y="262" width="104" height="156" fill="#1547d8" fill-opacity=".04" stroke="#1547d8" stroke-width="2"/>',
        '<path d="M490 340H594" fill="none" stroke="#ff5722" stroke-width="1.5" stroke-dasharray="6 5"/>',
        '<path d="M100 100H470V400H100Z" fill="#1547d8" fill-opacity=".05"/>',
        '<g fill="none" stroke="#1547d8" stroke-linejoin="miter">',
        '<rect x="100" y="100" width="370" height="300" stroke-width="4"/>',
        '<path d="M280 100V400M100 270H280M400 100V400M280 220H400M280 300H400M400 200H470M400 300H470" stroke-width="2.5"/>',
        '</g>',
        '<g fill="none" stroke="#8ea6ff" stroke-width="7">',
        '<path d="M150 100H230M300 100H370M420 100H455M100 140V230M100 300V370M470 130V180M470 320V380M420 400H455"/>',
        '</g>',
        '<g fill="#f2f6fb"><rect x="322" y="396" width="36" height="8"/></g>',
        '<g fill="none" stroke="#ff5722" stroke-width="1.8"><path d="M322 400a36 36 0 0 1 36-36M322 400v-36"/></g>',
        svgText(116, 140, 'LIVING', 13.8),
        svgText(116, 157, 'sunken / glass wall', 9.2, 'bp-sub', null, '#5f6560', 400, 0.4),
        svgText(116, 304, 'DINING + BAR', 13.4),
        svgText(116, 321, 'opens to pool', 9.2, 'bp-sub', null, '#5f6560', 400, 0.4),
        svgText(294, 140, 'KITCHEN', 13.4),
        svgText(294, 157, 'flat roof', 9.2, 'bp-sub', null, '#5f6560', 400, 0.4),
        svgText(340, 258, 'BED 01', 11.6, 'bp-label', 'middle'),
        svgText(340, 274, 'pool side', 8.8, 'bp-sub', 'middle', '#5f6560', 400, 0.4),
        svgText(340, 344, 'ENTRY', 11.2, 'bp-label', 'middle'),
        svgText(340, 359, 'front door', 8.8, 'bp-sub', 'middle', '#5f6560', 400, 0.4),
        svgText(435, 154, 'BED 02', 10.2, 'bp-label', 'middle'),
        svgText(435, 250, 'BED 03', 10.2, 'bp-label', 'middle'),
        svgText(435, 354, 'BATH', 10.6, 'bp-label', 'middle'),
        svgText(547, 178, 'POOL', 10.4, 'bp-sub', 'middle', '#1547d8', 500, 0.8),
        svgText(542, 318, 'TENNIS', 9.2, 'bp-sub', 'middle', '#1547d8', 500, 0.7),
        svgText(542, 368, 'COURT', 9.2, 'bp-sub', 'middle', '#1547d8', 500, 0.7),
        svgText(300, 78, 'DEEP OVERHANG / STEEL POSTS', 9.2, 'bp-note', 'middle', '#5f6560', 400, 0.6)
      ].join('')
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
      alt: "Concept blueprint for a two-story Colonial Revival house inspired by Bing Crosby's Toluca Lake estate, with living, dining, entry hall, stair, library, billiards room, and den.",
      art: [
        '<g fill="none" stroke="#1547d8" stroke-linejoin="miter">',
        '<rect x="130" y="100" width="440" height="320" stroke-width="4"/>',
        '<path d="M300 100V420M400 100V420M130 260H300M400 260H570M300 250H400M485 260V420" stroke-width="2.5"/>',
        '</g>',
        '<g fill="none" stroke="#8ea6ff" stroke-width="7">',
        '<path d="M170 100H240M430 100H530M130 150V220M130 300V370M570 310V370M170 420H260M420 420H460"/>',
        '</g>',
        '<g fill="#f2f6fb"><rect x="332" y="416" width="36" height="8"/></g>',
        '<g fill="none" stroke="#ff5722" stroke-width="1.8"><path d="M332 420a36 36 0 0 1 36-36M332 420v-36"/></g>',
        svgText(144, 142, 'LIVING', 14.2),
        svgText(144, 159, 'marble fireplace', 9.2, 'bp-sub', null, '#5f6560', 400, 0.4),
        svgText(144, 304, 'DINING', 14.2),
        svgText(144, 321, "20'-0\" × 18'-0\"", 9.6, 'bp-sub', null, '#5f6560', 400, 0.5),
        svgText(350, 148, 'ENTRY HALL', 11.6, 'bp-label', 'middle'),
        svgText(350, 165, 'center hall', 8.8, 'bp-sub', 'middle', '#5f6560', 400, 0.5),
        svgText(350, 300, 'STAIR', 11.8, 'bp-label', 'middle'),
        svgText(350, 317, 'to 6 bedrooms', 8.8, 'bp-sub', 'middle', '#5f6560', 400, 0.5),
        svgText(490, 142, 'LIBRARY', 14.2, 'bp-label', 'middle'),
        svgText(490, 159, 'five fireplaces', 8.8, 'bp-sub', 'middle', '#5f6560', 400, 0.5),
        svgText(442, 306, 'BILLIARDS', 10.2, 'bp-label', 'middle'),
        svgText(527, 306, 'DEN', 11.2, 'bp-label', 'middle'),
        svgText(527, 324, 'wet bar', 8.8, 'bp-sub', 'middle', '#5f6560', 400, 0.4)
      ].join('')
    },
    "breakwater": {
      id: "breakwater", group: "future", area: 2100, stories: 2, finish: "complete", shape: "complex", site: "remote",
      planId: "OF-CONCEPT-BREAKWATER", factName: "Breakwater 2100 (concept)", typeLabel: "Original concept model", sourceLabel: "Available concept sample",
      shortMeta: "2,100 sq ft / 2 stories / concept",
      sampleNote: "Available OPENFRAME concept model. 2,100 sq ft, 2 stories, private hydrofoil flagship. Not built; all numbers are planning targets.",
      creditHtml: 'Available OPENFRAME concept model, 18 December 2026. Not built; planning targets only. No public record.',
      bpTitle: "OPENFRAME / CONCEPT / BREAKWATER 2100", bpRight: "2,100 SQ FT / 2 STORIES",
      dimBottom: "≈45'-0\"", dimLeft: "≈24'-0\"",
      alt: "Concept blueprint for Breakwater 2100, a private two-story ocean house on a hydrofoil platform with an owner suite, guest suite, bath, kitchen, a glass living prow, and a tidal deck.",
      art: [
        '<path d="M84 260L184 116H498L636 260L498 404H184Z" fill="none" stroke="#ff5722" stroke-width="1.5" stroke-dasharray="7 6"/>',
        '<path d="M520 140L620 260L520 380Z" fill="#1547d8" fill-opacity=".08"/>',
        '<g fill="none" stroke="#1547d8" stroke-linejoin="miter">',
        '<path d="M100 140H520L620 260L520 380H100Z" stroke-width="4"/>',
        '<path d="M250 140V380M430 140V380M100 260H430" stroke-width="2.5"/>',
        '</g>',
        '<g fill="none" stroke="#8ea6ff" stroke-width="6">',
        '<path d="M526 148L612 260L526 372M130 140H210M130 380H210"/>',
        '</g>',
        '<g fill="#f2f6fb"><rect x="246" y="290" width="8" height="32"/><rect x="426" y="170" width="8" height="32"/></g>',
        '<g fill="none" stroke="#ff5722" stroke-width="1.8"><path d="M250 290h-32M250 290v-32M430 170h32M430 170v32"/></g>',
        svgText(360, 106, 'HYDROFOIL PLATFORM / SOLAR WING', 9.2, 'bp-note', 'middle', '#5f6560', 400, 0.6),
        svgText(118, 196, 'OWNER SUITE', 11.2),
        svgText(118, 212, 'private deck', 8.8, 'bp-sub', null, '#5f6560', 400, 0.4),
        svgText(118, 322, 'GUEST SUITE', 11.2),
        svgText(118, 338, 'private deck', 8.8, 'bp-sub', null, '#5f6560', 400, 0.4),
        svgText(266, 196, 'BATH', 11.2),
        svgText(266, 330, 'KITCHEN', 11.2),
        svgText(498, 254, 'LIVING', 14.2, 'bp-label', 'middle'),
        svgText(498, 271, 'GLASS PROW', 9.2, 'bp-sub', 'middle', '#5f6560', 400, 0.6),
        svgText(360, 432, 'TIDAL DECK / LIFTS ABOVE CHOP', 9.2, 'bp-note', 'middle', '#b43a10', 500, 0.6)
      ].join('')
    },
    "canopy": {
      id: "canopy", group: "future", area: 2200, stories: 2, finish: "complete", shape: "angles", site: "tight",
      planId: "OF-CONCEPT-CANOPY", factName: "Canopy 2200 (concept)", typeLabel: "Original concept model", sourceLabel: "Available concept sample",
      shortMeta: "2,200 sq ft / 2 stories / concept",
      sampleNote: "Available OPENFRAME concept model. 2,200 sq ft, 2 stories, private sky court with car lift. Not built; all numbers are planning targets.",
      creditHtml: 'Available OPENFRAME concept model, 18 December 2026. Not built; planning targets only. No public record.',
      bpTitle: "OPENFRAME / CONCEPT / CANOPY 2200", bpRight: "2,200 SQ FT / 2 STORIES",
      dimBottom: "≈46'-0\"", dimLeft: "≈40'-0\"",
      alt: "Concept blueprint for Canopy 2200, a private two-story sky-court house under a retractable glass roof, with living, chef's kitchen, studio, two bedrooms, bath, entry, and car lift.",
      art: [
        '<g fill="none" stroke="#1547d8" stroke-linejoin="miter">',
        '<rect x="130" y="80" width="460" height="400" stroke-width="4"/>',
        '<path d="M300 80V200M440 80V200M130 280H280M440 280H590M300 360V480M440 360V480" stroke-width="2.5"/>',
        '<rect x="280" y="200" width="160" height="160" fill="#d7ff55" fill-opacity=".42" stroke-width="3"/>',
        '</g>',
        '<g fill="none" stroke="#8ea6ff" stroke-width="7">',
        '<path d="M168 80H264M458 80H554M130 150V224M130 338V410M590 150V224M590 338V410"/>',
        '</g>',
        '<g fill="none" stroke="#111315" stroke-width="1.6">',
        '<circle cx="330" cy="292" r="19"/><path d="M330 311v18M330 329l-10 10M330 329l10 10"/>',
        '<circle cx="392" cy="318" r="14"/><path d="M392 332v14M392 346l-8 8M392 346l8 8"/>',
        '</g>',
        svgText(360, 104, 'MASS TIMBER / RETRACTABLE GLASS ROOF', 9.2, 'bp-note', 'middle', '#5f6560', 400, 0.6),
        svgText(148, 150, 'LIVING', 14.2),
        svgText(148, 168, 'opens to sky court', 9.2, 'bp-sub', null, '#5f6560', 400, 0.4),
        svgText(458, 150, 'KITCHEN', 14.2),
        svgText(458, 168, "chef's table", 9.2, 'bp-sub', null, '#5f6560', 400, 0.4),
        svgText(370, 148, 'ENTRY', 10.6, 'bp-label', 'middle'),
        svgText(148, 334, 'STUDIO', 14.2),
        svgText(458, 334, 'BED 01', 14.2),
        svgText(148, 440, 'CAR LIFT', 13.4),
        svgText(458, 440, 'BED 02', 14.2),
        svgText(370, 424, 'BATH', 10.6, 'bp-label', 'middle'),
        svgText(360, 244, 'SKY COURT', 10.8, 'bp-label', 'middle'),
        svgText(360, 260, 'RETRACTABLE ROOF', 8.8, 'bp-sub', 'middle', '#5f6560', 400, 0.5)
      ].join('')
    },
    "dune": {
      id: "dune", group: "future", area: 1600, stories: 1, finish: "complete", shape: "complex", site: "remote",
      planId: "OF-CONCEPT-DUNE", factName: "Dune 2085 (concept)", typeLabel: "Original concept model", sourceLabel: "Available concept sample",
      shortMeta: "1,600 sq ft / 1 story / concept",
      sampleNote: "Available OPENFRAME concept model. 1,600 sq ft, 1 story, private solar observatory. Not built; all numbers are planning targets.",
      creditHtml: 'Available OPENFRAME concept model, 18 December 2026. Not built; planning targets only. No public record.',
      bpTitle: "OPENFRAME / CONCEPT / DUNE 2085", bpRight: "1,600 SQ FT / 1 STORY",
      dimBottom: "≈50'-0\"", dimLeft: "≈36'-0\"",
      alt: "Concept blueprint for Dune 2085, a private one-story desert observatory house around an open sun court, with living, kitchen, dining, owner suite, guest suite, bath, plant room, and observatory.",
      art: [
        '<rect x="300" y="90" width="120" height="240" fill="#ff5722" fill-opacity=".13"/>',
        '<g fill="none" stroke="#1547d8" stroke-linejoin="miter">',
        '<path d="M120 90H300V330H420V90H600V460H120Z" stroke-width="5"/>',
        '<path d="M210 90V300M120 300H300M510 90V300M420 300H600M300 390H420" stroke-width="2.5"/>',
        '<rect x="300" y="90" width="120" height="240" fill="none" stroke="#ff5722" stroke-width="1.6" stroke-dasharray="6 5"/>',
        '</g>',
        '<g fill="none" stroke="#8ea6ff" stroke-width="6">',
        '<path d="M120 146V216M120 334V404M600 146V216M600 334V404"/>',
        '</g>',
        '<g fill="none" stroke="#ff5722" stroke-width="1.8">',
        '<circle cx="360" cy="286" r="14"/><path d="M360 264v-7M360 308v7M338 286h-7M389 286h7M345 271l-5-5M380 306l5 5M375 271l5-5M340 306l-5 5"/>',
        '</g>',
        '<g fill="#f2f6fb"><rect x="340" y="456" width="40" height="8"/></g>',
        '<g fill="none" stroke="#ff5722" stroke-width="1.8"><path d="M340 460a40 40 0 0 1 40-40M340 460v-40"/></g>',
        svgText(360, 76, 'SOLAR-SKIN ROOF / SHADE WINGS', 9.2, 'bp-note', 'middle', '#5f6560', 400, 0.6),
        svgText(165, 190, 'LIVING', 11.6, 'bp-label', 'middle'),
        svgText(255, 190, 'KITCHEN', 10.8, 'bp-label', 'middle'),
        svgText(210, 376, 'DINING', 13.4, 'bp-label', 'middle'),
        svgText(210, 394, 'court view', 9.2, 'bp-sub', 'middle', '#5f6560', 400, 0.4),
        svgText(465, 190, 'OWNER SUITE', 11.2, 'bp-label', 'middle'),
        svgText(555, 190, 'GUEST SUITE', 11.2, 'bp-label', 'middle'),
        svgText(510, 376, 'BATH / PLANT', 11.6, 'bp-label', 'middle'),
        svgText(360, 424, 'OBSERVATORY', 10.8, 'bp-label', 'middle'),
        svgText(360, 214, 'SUN COURT', 11.2, 'bp-label', 'middle'),
        svgText(360, 231, 'NIGHT OCULUS', 8.8, 'bp-sub', 'middle', '#5f6560', 400, 0.5)
      ].join('')
    },
    "sundial": {
      id: "sundial", group: "daily", area: 2300, stories: 1, finish: "complete", shape: "complex", site: "remote",
      planId: "OF-DAILY-SUNDIAL", factName: "Sundial 2300 (Daily 02)", typeLabel: "Daily build concept", sourceLabel: "Daily build sample",
      shortMeta: "2,300 sq ft / 1 story / Day 02",
      sampleNote: "OPENFRAME Daily, Day 02. 2,300 sq ft, 1 story, a stone courtyard house under a pivoting shade sail. Not built; all numbers are planning targets.",
      creditHtml: 'OPENFRAME Daily concept, Day 02, 20 December 2026. Not built; planning targets only. No public record.',
      bpTitle: "OPENFRAME / DAILY 02 / SUNDIAL 2300", bpRight: "2,300 SQ FT / 1 STORY",
      dimBottom: "≈62'-0\"", dimLeft: "≈42'-0\"",
      alt: "Concept blueprint for Sundial 2300, a one-story desert courtyard house with living, dining, kitchen, owner suite, second bedroom, entry, and a circular stone court under a pivoting shade sail.",
      art: [
        '<circle cx="550" cy="250" r="84" fill="#ff5722" fill-opacity=".12" stroke="#1547d8" stroke-width="2"/>',
        '<circle cx="550" cy="250" r="58" fill="none" stroke="#1547d8" stroke-width="1.5" stroke-dasharray="6 5"/>',
        '<path d="M110 100H460V400H110Z" fill="#1547d8" fill-opacity=".05"/>',
        '<g fill="none" stroke="#1547d8" stroke-linejoin="miter">',
        '<rect x="110" y="100" width="350" height="300" stroke-width="4"/>',
        '<path d="M270 100V400M110 250H270M360 100V400M360 250H460" stroke-width="2.5"/>',
        '</g>',
        '<g fill="none" stroke="#8ea6ff" stroke-width="7">',
        '<path d="M150 100H230M300 100H330M390 100H440M110 140V220M110 300V370M460 300V370"/>',
        '</g>',
        '<g fill="#f2f6fb"><rect x="292" y="396" width="36" height="8"/></g>',
        '<g fill="none" stroke="#ff5722" stroke-width="1.8"><path d="M292 400a36 36 0 0 1 36-36M292 400v-36"/></g>',
        svgText(360, 78, 'PIVOTING SHADE SAIL / STONE COURT', 9.2, 'bp-note', 'middle', '#5f6560', 400, 0.6),
        svgText(128, 142, 'LIVING', 14.2),
        svgText(128, 159, 'opens to court', 9.2, 'bp-sub', null, '#5f6560', 400, 0.4),
        svgText(128, 302, 'DINING', 14.2),
        svgText(128, 319, "18'-0\" × 15'-0\"", 9.6, 'bp-sub', null, '#5f6560', 400, 0.5),
        svgText(280, 142, 'KITCHEN', 12.8),
        svgText(280, 159, 'stone bench', 9.2, 'bp-sub', null, '#5f6560', 400, 0.4),
        svgText(280, 302, 'ENTRY', 12.8),
        svgText(280, 319, 'front door', 9.2, 'bp-sub', null, '#5f6560', 400, 0.4),
        svgText(410, 150, 'OWNER SUITE', 10.2, 'bp-label', 'middle'),
        svgText(410, 168, 'court view', 9.2, 'bp-sub', 'middle', '#5f6560', 400, 0.4),
        svgText(410, 306, 'BED 02', 11.6, 'bp-label', 'middle'),
        svgText(410, 324, 'guest', 9.2, 'bp-sub', 'middle', '#5f6560', 400, 0.4),
        svgText(550, 244, 'STONE COURT', 10.4, 'bp-sub', 'middle', '#1547d8', 500, 0.7),
        svgText(550, 262, 'shade sail', 8.8, 'bp-sub', 'middle', '#5f6560', 400, 0.4)
      ].join('')
    },
    "tide": {
      id: "tide", group: "daily", area: 1900, stories: 2, finish: "complete", shape: "complex", site: "remote",
      planId: "OF-DAILY-TIDE", factName: "Tide 1900 (Daily 03)", typeLabel: "Daily build concept", sourceLabel: "Daily build sample",
      shortMeta: "1,900 sq ft / 2 stories / Day 03",
      sampleNote: "OPENFRAME Daily, Day 03. 1,900 sq ft, 2 stories, a curved glass tower on a tidal cove with a stone sea wall and a deck over the water. Not built; all numbers are planning targets.",
      creditHtml: 'OPENFRAME Daily concept, Day 03, 20 December 2026. Not built; planning targets only. No public record.',
      bpTitle: "OPENFRAME / DAILY 03 / TIDE 1900", bpRight: "1,900 SQ FT / 2 STORIES",
      dimBottom: "≈62'-0\"", dimLeft: "≈38'-0\"",
      alt: "Concept blueprint for Tide 1900, a two-story curved glass tower on a tidal cove with living, kitchen and dining, owner suite, second bedroom, bath, stair lantern, a timber deck, a tidal pool, and a curved stone sea wall.",
      art: [
        '<circle cx="270" cy="240" r="150" fill="#1547d8" fill-opacity=".05"/>',
        '<path d="M420 205H600V335H420Z" fill="#1547d8" fill-opacity=".05"/>',
        '<g fill="none" stroke="#1547d8" stroke-linejoin="miter">',
        '<circle cx="270" cy="240" r="150" stroke-width="4"/>',
        '<circle cx="270" cy="240" r="48" stroke-width="2.5"/>',
        '<path d="M228 216L140 165M312 216L400 165M270 288V390M270 192V90" stroke-width="2.5"/>',
        '<path d="M420 205H600V335H420Z" stroke-width="3"/>',
        '</g>',
        '<g fill="none" stroke="#8ea6ff" stroke-width="6">',
        '<path d="M150 150A150 150 0 0 1 220 105M327 108A150 150 0 0 1 392 147M132 285A150 150 0 0 0 160 342M380 338A150 150 0 0 0 419 280"/>',
        '<path d="M490 205V335M530 205V335M570 205V335"/>',
        '</g>',
        '<g fill="none" stroke="#ff5722" stroke-width="2">',
        '<rect x="450" y="350" width="150" height="64" rx="32"/>',
        '<path d="M625 120Q670 280 625 440" stroke-width="3"/>',
        '<path d="M246 244a24 24 0 1 1 24 24"/>',
        '</g>',
        svgText(360, 78, 'CURVED GLASS TOWER / TIDAL POOL', 9.2, 'bp-note', 'middle', '#5f6560', 400, 0.6),
        svgText(200, 154, 'LIVING', 12.6, 'bp-label', 'middle'),
        svgText(200, 171, 'glass to sea', 8.8, 'bp-sub', 'middle', '#5f6560', 400, 0.4),
        svgText(338, 154, 'KITCHEN / DINING', 9.8, 'bp-label', 'middle'),
        svgText(338, 171, 'tidal view', 8.8, 'bp-sub', 'middle', '#5f6560', 400, 0.4),
        svgText(188, 304, 'OWNER SUITE', 11.2, 'bp-label', 'middle'),
        svgText(188, 322, 'glass floor', 8.8, 'bp-sub', 'middle', '#5f6560', 400, 0.4),
        svgText(354, 296, 'BED 02', 11.6, 'bp-label', 'middle'),
        svgText(354, 322, 'BATH', 10.4, 'bp-label', 'middle'),
        svgText(270, 234, 'STAIR / LANTERN', 8.8, 'bp-label', 'middle'),
        svgText(270, 250, 'ROTATING GLASS', 7.6, 'bp-sub', 'middle', '#5f6560', 400, 0.4),
        svgText(510, 270, 'TIMBER DECK', 10.8, 'bp-label', 'middle'),
        svgText(510, 287, 'over the tide', 8.8, 'bp-sub', 'middle', '#5f6560', 400, 0.4),
        svgText(525, 386, 'TIDAL POOL', 10.2, 'bp-label', 'middle'),
        svgText(636, 458, 'SEA WALL', 8.6, 'bp-sub', 'middle', '#5f6560', 400, 0.5)
      ].join('')
    },
    "terrace": {
      id: "terrace", group: "daily", area: 2600, stories: 2, finish: "complete", shape: "complex", site: "remote",
      planId: "OF-DAILY-TERRACE", factName: "Terrace 2600 (Daily 04)", typeLabel: "Daily build concept", sourceLabel: "Daily build sample",
      shortMeta: "2,600 sq ft / 2 stories / Day 04",
      sampleNote: "OPENFRAME Daily, Day 04. 2,600 sq ft, 2 stories, a stepped concrete and stone hillside house. Not built; all numbers are planning targets.",
      creditHtml: 'OPENFRAME Daily concept, Day 04, 20 December 2026. Not built; planning targets only. No public record.',
      bpTitle: "OPENFRAME / DAILY 04 / TERRACE 2600", bpRight: "2,600 SQ FT / 2 STORIES",
      dimBottom: "≈66'-0\"", dimLeft: "≈44'-0\"",
      alt: "Concept blueprint for Terrace 2600, a stepped two-story hillside house with living, dining, kitchen, owner suite, second bedroom, guest suite, bath and plant room, entry, and an open terrace.",
      art: [
        '<path d="M120 100H380V200H520V320H620V450H120Z" fill="#1547d8" fill-opacity=".05"/>',
        '<g fill="none" stroke="#1547d8" stroke-linejoin="miter">',
        '<path d="M120 100H380V200H520V320H620V450H120Z" stroke-width="4"/>',
        '<path d="M260 100V450M380 100V320M380 200H520M520 200V450M120 320H520M380 320V450" stroke-width="2.5"/>',
        '</g>',
        '<g fill="none" stroke="#8ea6ff" stroke-width="7">',
        '<path d="M150 100H230M290 100H350M120 160V220M120 360V410M520 360V410M620 360V410M400 450H480"/>',
        '</g>',
        '<g fill="#f2f6fb"><rect x="302" y="446" width="36" height="8"/></g>',
        '<g fill="none" stroke="#ff5722" stroke-width="1.8"><path d="M302 450a36 36 0 0 1 36-36M302 450v-36"/></g>',
        svgText(330, 78, 'STEPPED CONCRETE TRAYS / STONE RETAINING WALL', 9.2, 'bp-note', 'middle', '#5f6560', 400, 0.6),
        svgText(136, 170, 'LIVING', 14.2),
        svgText(136, 188, 'glass to terrace', 9.2, 'bp-sub', null, '#5f6560', 400, 0.4),
        svgText(136, 382, 'DINING', 14.2),
        svgText(136, 400, 'canyon side', 9.2, 'bp-sub', null, '#5f6560', 400, 0.4),
        svgText(276, 144, 'KITCHEN', 11.6),
        svgText(276, 161, 'stone bench', 9.2, 'bp-sub', null, '#5f6560', 400, 0.4),
        svgText(276, 256, 'OWNER SUITE', 10.4),
        svgText(276, 274, 'terrace door', 9.2, 'bp-sub', null, '#5f6560', 400, 0.4),
        svgText(300, 388, 'ENTRY', 11.6),
        svgText(300, 405, 'front door', 9.2, 'bp-sub', null, '#5f6560', 400, 0.4),
        svgText(392, 146, 'BED 02', 12.4),
        svgText(392, 164, 'guest', 9.2, 'bp-sub', null, '#5f6560', 400, 0.4),
        svgText(392, 256, 'GUEST SUITE', 11.6),
        svgText(392, 274, 'canyon view', 9.2, 'bp-sub', null, '#5f6560', 400, 0.4),
        svgText(398, 388, 'BATH / PLANT', 10.8),
        svgText(398, 405, 'service', 9.2, 'bp-sub', null, '#5f6560', 400, 0.4),
        svgText(538, 380, 'TERRACE', 10.6, 'bp-label', 'middle'),
        svgText(538, 398, 'open air', 9.2, 'bp-sub', 'middle', '#5f6560', 400, 0.4)
      ].join('')
    }
  };

  /* ---------- Exterior renders ---------- */

  var RENDERS = {
    'home-alone': {
      src: 'assets/renders/home-alone.jpg',
      alt: 'Concept exterior render of a three-story red brick Georgian house in winter, with white trim, black shutters, a green front door, and snow on the lawn.'
    },
    'godfather': {
      src: 'assets/renders/godfather.jpg',
      alt: 'Concept exterior render of a three-story English Tudor manor with steep gables, dark timber beams, pale stucco, a stone base, tall chimneys, and a broad lawn.'
    },
    'gamble': {
      src: 'assets/renders/gamble.jpg',
      alt: 'Concept exterior render of a two-story Arts and Crafts house with a low hipped roof, wide eaves, a timber porch, a stone base, and a warm garden.'
    },
    'twin-palms': {
      src: 'assets/renders/twin-palms.jpg',
      alt: 'Concept exterior render at sunset of a single-story white desert-modern house with low flat wings, glass walls, two tall palm trees, a piano-shaped turquoise pool, and mountains behind.'
    },
    'honeymoon-hideaway': {
      src: 'assets/renders/honeymoon-hideaway.jpg',
      alt: 'Concept exterior render at dusk of a three-level circular mid-century house with four stone and glass round pavilions, a wide winged roof, palm trees, mountains, and a pool.'
    },
    'monroe-house': {
      src: 'assets/renders/monroe-house.jpg',
      alt: 'Concept exterior render of a one-story white Spanish Colonial Revival house with a terracotta tile roof, arched wood entry, brick chimney, Saltillo tile patio, kidney-shaped pool, small guest casita, and citrus trees.'
    },
    'nat-king-cole': {
      src: 'assets/renders/nat-king-cole.jpg',
      alt: 'Concept exterior render of a two-story red-brick English Tudor mansion with steep gables, tall chimneys, stone trim, an arched entry, a clipped lawn, and mature trees.'
    },
    'dinah-shore': {
      src: 'assets/renders/dinah-shore.jpg',
      alt: 'Concept exterior render of a long single-story desert-modern house with buff brick and stone walls, deep flat wood-lined overhangs, walls of glass, thin steel posts, a pool, palm trees, and mountains behind.'
    },
    'bing-crosby': {
      src: 'assets/renders/bing-crosby.jpg',
      alt: 'Concept exterior render of a stately two-story white Colonial Revival house with brick end chimneys, dark shutters, a columned entry porch, a gray roof, a curved drive, and a wide green lawn.'
    },
    'breakwater': {
      src: 'assets/renders/breakwater.jpg',
      alt: 'Concept exterior render at dusk of Breakwater 2100, a private white ocean house raised on hydrofoil legs, with a glass salon prow, solar wing roof, drone pad, and yacht slip.'
    },
    'canopy': {
      src: 'assets/renders/canopy.jpg',
      alt: 'Concept exterior render at dusk of Canopy 2200, a private mass timber and black steel sky-court house with a retractable glass roof, vertical gardens, glass car lift, and a cantilevered pool over the street.'
    },
    'dune': {
      src: 'assets/renders/dune.jpg',
      alt: 'Concept exterior render at sunset of Dune 2085, a private stone desert observatory with a tilted solar-skin roof, glass oculus, and an infinity pool over the canyon.'
    },
    'sundial': {
      src: 'assets/renders/day02-sundial.jpg',
      alt: 'Concept exterior render at golden hour of Sundial 2300, a single-story buff stone and timber desert house with a circular stone court and reflecting pool under a large pivoting bronze shade sail, with glass walls, gravel planting, and mountains behind.'
    },
    'tide': {
      src: 'assets/renders/day03-tide.jpg',
      alt: 'Concept exterior render at golden hour of Tide 1900, a sculptural two-story coastal observatory with a curved glass drum tower and copper roof on a stone plinth, a curved stone sea wall around a tidal pool, and a cantilevered timber deck on thin steel legs over the water.'
    },
    'terrace': {
      src: 'assets/renders/day04-terrace.jpg',
      alt: 'Concept exterior render at late afternoon of Terrace 2600, a stepped two-story hillside house of cantilevered concrete trays and stone retaining walls with glass walls, terraces, native grasses, and a canyon beyond.'
    }
  };

  function sampleRenderHtml(sample, variant) {
    var r = RENDERS[sample.id];
    if (!r) return '';
    var base = r.src.replace(/\.jpg$/, '');
    var sizes = variant === 'card'
      ? '(max-width: 720px) 100vw, (max-width: 1100px) 50vw, 420px'
      : '(max-width: 760px) 100vw, 800px';
    return '<picture class="render-pic">' +
      '<source type="image/webp" srcset="' + base + '-560.webp 560w, ' + base + '-1124.webp 1124w" sizes="' + sizes + '">' +
      '<img class="render-img" src="' + r.src + '" alt="' + esc(r.alt) + '" width="1124" height="750"' +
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

  function samplePlanSvg(sample, variant) {
    var uid = "planGrid-" + sample.id + "-" + (variant || "view");
    return '<svg class="plan-svg" viewBox="0 0 720 550" role="img" aria-label="' + esc(sample.alt) + '">' +
      '<defs><pattern id="' + uid + '" width="20" height="20" patternUnits="userSpaceOnUse"><path d="M20 0H0V20" fill="none" stroke="#111315" stroke-opacity=".09" stroke-width="1"/></pattern></defs>' +
      '<rect width="720" height="550" fill="#f2f6fb"/><rect width="720" height="550" fill="url(#' + uid + ')"/>' +
      svgText(100, 48, sample.bpTitle, 11, 'bp-head', null, '#111315', 500, 1.4) +
      svgText(600, 48, sample.bpRight, 11, 'bp-head', 'end', '#111315', 400, 1.4) +
      sample.art +
      '<g fill="none" stroke="#111315" stroke-width="1.2"><path d="M100 506H600M100 500V512M600 500V512M72 80V480M66 80H78M66 480H78"/></g>' +
      svgText(350, 530, sample.dimBottom, 10.5, 'bp-dim', 'middle', '#111315', 400, 0.5) +
      '<text x="50" y="280" class="bp-dim" transform="rotate(-90 50 280)" font-family="IBM Plex Mono, monospace" font-size="10.5" fill="#111315" text-anchor="middle">' + sample.dimLeft + '</text>' +
      '</svg>';
  }

  function populateSampleThumbs() {
    $$("[data-sample-thumb]").forEach(function (el) {
      var s = SAMPLES[el.getAttribute("data-sample-thumb")];
      if (s) el.innerHTML = samplePlanSvg(s, "thumb");
    });
  }

  function populateSampleRenders() {
    $$("[data-sample-render]").forEach(function (el) {
      var s = SAMPLES[el.getAttribute("data-sample-render")];
      if (s) el.innerHTML = sampleRenderHtml(s, "card");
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
      if (!(v >= 600 && v <= 12000)) continue;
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
    if (Number.isFinite(area)) out.area = Math.min(12000, Math.max(600, Math.round(area)));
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
    lines.push("");
    lines.push("ON-SITE AUTONOMOUS CREW (planning targets)");
    lines.push("Site unit 01 Stone setter: set cut stone on straight or curved art walls and cladding. Target 2 mm joint tolerance.");
    lines.push("Site unit 02 Form, rebar, and concrete: tie rebar, set formwork, and print sculpted concrete. Target 5 mm placement tolerance.");
    lines.push("Site unit 03 Survey drone: scan the site, compare it with the plan, and flag misses. Target 3 mm in 3 m.");
    lines.push("Site unit 04 Panel and glass setter: hold and align panels, glass, and stone slabs. Target 3 mm in 3 m.");
    lines.push("Tolerance note: planning targets, not certified limits. Final tolerances follow the engineer's drawings and local code.");
    lines.push("");
    lines.push("CUSTOM COST RULE");
    lines.push("One approved plan drives the factory cells and the site units. A one-off shape does not add a custom design fee or a custom tooling line. More material, more machine hours, and harder site access add cost. A complex shape carries a higher planning factor in the estimate.");
    lines.push("");
    lines.push("NOT INCLUDED");
    lines.push("Land, site work, utility hookups, local permits, taxes, and outside engineers.");
    lines.push("");
    lines.push("NOTES");
    lines.push("Planning estimate only. Final scope and price follow a plan check and a written site report.");
    return lines.join("\n");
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
    if (v < 600 || v > 12000) return;
    state.area = v;
    state.areaConfirmed = true;
    state.areaRead = false;
    onScopeChange();
  });
  els.areaInput.addEventListener("change", function () {
    var v = Number(els.areaInput.value);
    if (!Number.isFinite(v) || v <= 0) v = DEFAULTS.area;
    v = Math.min(12000, Math.max(600, Math.round(v / 50) * 50));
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
  els.printBtn.addEventListener("click", function () { window.print(); });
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

    populateSampleThumbs();
    populateSampleRenders();
    renderAll();
    if (fromLink) toast("Estimate loaded from the link.");
  }

  boot();
})();
