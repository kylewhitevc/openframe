Live site: https://kylewhitevc.github.io/openframe/

# OPENFRAME

A separate concept brand and site for a factory-built housing service. A user adds a house design or a photo of a house. The browser reads the file and shows a factory-cost estimate plus one flat 5% fee.

OPENFRAME is deliberately different from GRIDWORKS. GRIDWORKS sells 8 fixed designs in a dark, luxury visual system. OPENFRAME starts with the user's own plan. It uses an electric navy and cyan hero with a live intake card that also shows a robot build, then cool technical-drawing sections for the plan, reader, samples, and cost.

## What works

- The top menu has 6 links: How it works, Daily builds, Samples, Plan reader, Cost, and Questions. An Add a design button sits at the end. The robot and execution sections sit in the page flow under How it works. The menu folds into a dark panel below 980 px.
- A daily teaser sits under the hero. It features Build 01, Ribbon 01, and links to the full build page.
- Drop or choose a PDF, PNG, JPG, WebP, HEIC, SVG, DXF, or DWG up to 25 MB.
- The browser reads real file facts: size, image dimensions, SVG shape count, PDF page count, DXF entity count, and a short SHA-256 Plan ID.
- The reader reads the floor area from plan files when the file states it in text. It reads PDF text streams (including Flate-compressed streams), SVG text, and DXF text labels. It looks for a number with sq ft, sqft, square feet, sq m, or m2 near the word area, and converts sq m to sq ft. When the file has a readable area between 600 and 12,000 sq ft, the reader fills the floor area input, marks it as read from the plan, and shows a green note at the controls. The estimate and the download summary both record that the area came from the file.
- A photo of a house is treated as photo intake. The plan desk builds a first model from the visible shape, roof, doors, and windows, then confirms scale and hidden dimensions before the price is fixed. JPG, PNG, and WebP show in the stage. HEIC stays in the browser and shows a conversion placeholder.
- 12 samples load with their own scope, photo-style exterior render, and floor plan. Each card switches between Exterior and Floor plan. The reader also switches between Floor plan and Exterior for samples. Nine are robot replica studies of houses on the public record: public facts set the plan, and robots cut and set the parts. Three have film credits: the Home Alone house (Winnetka, 1921), the Godfather house (Staten Island, 1930), and the Gamble House (Pasadena, 1908, Doc Brown's house in Back to the Future). Six are celebrity homes: the Twin Palms house (Palm Springs, 1947, built for Frank Sinatra, 4,500 sq ft, 1 story), the Honeymoon Hideaway (Palm Springs, 1960, leased by Elvis and Priscilla Presley for their 1967 honeymoon, 4,695 sq ft, 3 stories), the Marilyn Monroe house (Brentwood, Los Angeles, 1929, the only home she owned herself, 2,624 sq ft, 1 story), the Nat King Cole house (Hancock Park, Los Angeles, 1924, bought by Cole in 1948, 6,800 sq ft, 2 stories), the Dinah Shore estate (Palm Springs, 1964, designed by Donald Wexler, 7,022 sq ft, 1 story), and the Bing Crosby estate (Toluca Lake, Los Angeles, 1936, rebuilt after a 1943 fire, 7,132 sq ft, 2 stories). Three are original OPENFRAME private-market concepts, listed as available to price now and clearly marked not built: Breakwater 2100 (a white hydrofoil ocean house with a glass salon, solar wing, and drone pad), Canopy 2200 (a sky-court house with a retractable glass roof, glass car lift, vertical gardens, and a pool over the street), and Dune 2085 (a stone desert observatory with a tilted solar-skin roof, glass oculus, and pool over the canyon). Public sources are linked in the gallery and in the plan card.
- A robot replica section sits above the public-record samples on `index.html` and above the public-record group in the library on `builds.html`. It explains how one model drives the factory cells and site units to rebuild a house people know. Public-record cards carry a Robot replica tag and a short note on the robot work for that house. Final dimensions follow a survey before any part is cut.
- The robot section shows 6 factory cells: laser scan, timber cut, steel weld, stone cut, finish spray, and panel set. It also shows 4 on-site automatic units: autonomous stone setter (2 mm joint target), form, rebar, and concrete unit (5 mm placement target), survey drone (3 mm in 3 m), and robotic panel and glass setter (3 mm in 3 m). Each unit states its exact job and one target.
- A custom cost rule sits in the robot section. One plan drives the factory cells and the site units, so a one-off shape adds no custom design fee and no custom tooling line. Stone, machine hours, and harder site access still add cost. The estimator keeps the higher planning factor for complex shapes.
- `builds.html` is the OPENFRAME Daily page. Build 01 is Ribbon 01: a 2,800 sq ft canyon house built around one curved red sandstone wall. The house is a single-story glass pavilion with a flat bronze roof and slim black steel mullions. All four concept photos use the same roof line, glass grid, mullion spacing, and stone curve. Each photo caption names the robot job in that view and explains why it does that work better than hand layout. The page has a labeled floor plan with a stone staging bay, four robot build steps, the cost ledger, and a link that loads the same baseline into the plan reader.
- The collection library on `builds.html` keeps all 13 designs in one place. The public-record group lists nine houses: the Home Alone house, the Godfather house, the Gamble House, the Twin Palms house, the Honeymoon Hideaway, the Marilyn Monroe house, the Nat King Cole house, the Dinah Shore estate, and the Bing Crosby estate. Each has its render, a robot replica note, and a public source link. The available group lists Breakwater 2100, Canopy 2200, and Dune 2085. The daily group lists Ribbon 01. Each card has a reader link with that design's plan and target loaded, so no design is hidden behind another. The Ribbon 01 planning target is $600,500 factory cost plus a $30,000 fee, $630,500 total, with a 15 to 23 week permit and factory window and 7 to 9 site days.
- The run sheet in the execution section shows five gates. Each gate names the owner, the file the client gets, the target window, and the client sign-off. Gate 05 includes the autonomous site units and a daily scan. The permit, factory, and site targets update with the estimate controls. Gate 03 is the release line: no material is cut and no factory slot is booked before the client signs.
- The 5% fee is the only OPENFRAME markup and the only revenue line. Factory cost passes through at invoice with no markup inside it. The fee sits on top of factory cost.
- 5 controls set floor area, stories, finish level, house shape, and truck access to the lot. The estimated total, 4-line cost breakdown, per-square-foot estimate, and schedule update live. Adding a new file or photo resets stories, finish, shape, and site to defaults. A plan file with a readable area sets the floor area from the file. Photos, PNG/JPG images, HEIC, and DWG files have no readable area text, so they fall back to the 2,000 sq ft baseline and show a next-step note at the controls until you enter the floor area. Editing the area by hand clears the area-read note and marks the area as set by you.
- Choices save in local storage. The share link carries the numbers and sample ID, not the uploaded file.
- Download summary, print summary, copy share link, and reset the estimate all work without a server.

## Baseline read

With no file added, the plan reader shows the 2,000 sq ft Standard baseline: $284,000 factory cost, a $14,200 fee, and a $298,200 estimated total. It targets 11 to 16 weeks from permit through factory and 4 to 6 site days. The Home Alone sample at 9,126 sq ft shows a $1,754,800 estimated total.

## Files

- `index.html`: page copy, the dark hero with the robot image, the daily teaser, the inline factory diagram, the 6 factory cells, 4 site units, the custom cost rule, and the five-gate run sheet.
- `builds.html`: the OPENFRAME Daily build page, with four concept photos, an inline SVG floor plan, robot build steps, the cost ledger, the all-designs library, and the reader link.
- `styles.css`: visual system, dark hero, daily teaser, build page layout, robot grid, run sheet layout, render framing, responsive layout at 1,440 px and 390 px, print layout.
- `app.js`: file and photo reader, 12 sample blueprints, 12 photo-style exterior render entries, cost model at $118 to $168 per sq ft, live gate targets, sharing, and downloads. The downloaded summary includes the execution gates, factory cells, site units, and the custom cost rule.
- `assets/renders/*.jpg`: twelve concept exterior renders at 1,124 by 750 pixels. `assets/robots/hero-robot-build.jpg`: hero robot build image. `assets/builds/*.jpg`: four Ribbon 01 concept renders.
- `README.md`: this file.

## Run

```
python3 -m http.server 8000
```

Open `http://localhost:8000`.

## Limits and honesty

- This repo is the OPENFRAME website. It is a 2-page concept site with 12 render images in the sample gallery, 4 Ribbon 01 build images, and 1 hero robot image. The reader runs in the browser and sends nothing. A live service still needs a real intake endpoint, secure file storage, a plan desk workflow, and a project tracker behind the run sheet.
- Prices, cost shares, and schedules are planning estimates, not quotes or measured results. The cost model uses a target band of $118 to $168 per sq ft before the 5% fee, plus adjustments for stories, house shape, and truck access.
- The plan check is described as the next step in the service. The browser does not certify structure, code, or site fit.
- Floor area reading depends on text inside the file. A scanned PDF, a photo of a plan, or a drawing with area shown only as a dimension string has no readable area label. Those files keep the baseline and ask for the area. Area read from a text label is a planning input, not a measured takeoff.
- Exterior views are photo-style concept renders made for this site. They are not photographs of the existing houses. Public-record samples are robot replica studies based on public facts, film titles, and celebrity names for context. They are not measured drawings or appraisals of the existing houses. Final dimensions follow a survey before production. OPENFRAME is not affiliated with the films, estates, or current owners, and no celebrity or estate endorses this site. Available samples are original OPENFRAME concepts, not real projects. Floor areas for public-record houses come from the linked sources and can differ from later listings or measured surveys.
- The run sheet shows target windows for the current scope. It is a process preview, not a live project tracker or a booking commitment.
- The robot section is a concept model for the service, not a live factory line. Factory cells and site units are not measured results. Target tolerances are planning targets, not certified limits. Final tolerances follow the engineer's drawings and local code.
- Ribbon 01 and the OPENFRAME Daily series are original concept studies. All build photos are concept renders, not photos of a built house. The cost parity rule describes the pricing method in this concept. It is not a tested production claim.
- The daily build series has one published build, Day 01. New builds are added by request in a later turn; the site has no scheduler.
- The 5% fee is the only markup. If the factory cost falls, the fee falls with it. There is no second margin inside materials, robot cell time, or the site crew.
- Final scope follows a plan check and a written site report. Checked 19 December 2026.
