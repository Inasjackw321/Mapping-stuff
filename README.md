# Iran reports map

A live map of launch, explosion and air-activity reports posted to the
[shin_persian](https://telegram.dog/shin_persian) Telegram channel, with a
timeline going back up to 30 days. Any stretch of it can be saved as an
animated GIF.

- A report like "missile launch from Jask toward the sea" becomes an arrow from
  Jask to a point well out at sea (about 50 to 65 km offshore). Launches toward
  the Persian Gulf, the Strait of Hormuz or the Gulf of Oman get an arrow to
  that water, labelled with its name. Every arrow ends at a real spot on the
  map, so it zooms with the map.
- A report naming two places ("from Yemen toward Riyadh") draws the arrow all
  the way between them.
- Every report gets its own arrow. Repeated launches along the same line fan
  out a few degrees apart, so ten launches from Jask show as ten arrows.
- Click anything for its report. Where symbols or arrows overlap, a click
  lists every report under it ("25 reports here"); pick one to open it, and
  use **Back** to return to the list.
- Explosions, smoke, air defence, jets, drones and ship activity show as
  symbols. Colour gives the kind of thing (launch, impact, air, other) and the
  shape gives the exact type.
- **Highlighted places**: paste coordinates into the box under the report
  list (either `25°40'35.05"N 57°50'16.71"E` or `25.7072, 57.9227`), give it
  a name if you like, and the place is marked with a yellow ring, under the
  reports and in GIFs too. Click one in the list to fly there. They're kept in
  your browser.
- Three map styles: **Map** (dark, with place names), **Satellite**, and
  **Plain**, a built-in coastline map that needs no internet for tiles. If map
  tiles can't load, it switches to Plain by itself.
- The strip along the bottom shows every report in the last 24 hours, 3 days,
  7 days or 30 days (pick from the menu next to it). Drag it to look back,
  pick how much time the map shows at once (1 to 24 hours), or press play to
  watch it unfold. **Live** follows the newest reports.
- **Make GIF** turns any period of up to 30 days into an animated GIF of the
  map as you're looking at it: same view, map style and report types. Pick the
  last 24 hours, 3, 7 or 30 days, or your own dates; 5 to 30 seconds long;
  small, medium or large. It has a clock and a strip showing where in the
  period each frame is, and it's made in your browser in a few seconds.

## Run it

You need [Node.js](https://nodejs.org) 18 or newer. There's nothing to install.

```bash
npm start
```

Then open http://127.0.0.1:3000. The first load reads the last 24 hours of
posts (a few seconds), then reads further back in the background until it has
30 days (about a minute), and checks for new posts every minute. Until the
older posts are in, the timeline shows that part as still loading.

Posts are saved in `.cache/`, so starting it again later only has to catch up
on what's new.

If your machine reaches the internet through a proxy, start it like this so
Node uses it (needs a recent Node version):

```bash
NODE_USE_ENV_PROXY=1 npm start
```

### Settings

All optional, set as environment variables:

| Variable | Default | What it does |
| --- | --- | --- |
| `PORT` | `3000` | Port to serve on |
| `HOST` | `127.0.0.1` | Use `0.0.0.0` to open it to other devices on your network |
| `CHANNEL` | `shin_persian` | Telegram channel to read |
| `HOURS` | `720` | How many hours of reports to keep (720 is 30 days) |
| `REFRESH_SECONDS` | `60` | How often to check for new posts (at least 30) |
| `MIRRORS` | `https://telegram.dog,https://t.me` | Telegram web-preview hosts to try, in order |

## How it works

- `src/telegram.js` reads the channel's public web preview
  (`telegram.dog/s/<channel>`) and pulls out each post's text, time and link.
- `src/parse.js` keeps the English part of each post, splits it into
  sentences, works out what happened (launch, explosion, jets…), where, which
  way it was heading and when. Times like `1849Z` are used when given;
  otherwise the post time.
- `src/places.js` and `src/gazetteer.js` match place names (about 230 towns,
  bases and islands plus the seas around Iran) to coordinates.
- `src/store.js` keeps the last 30 days, reading the newest posts first and
  older ones in the background, saves them to `.cache/`, merges the same
  report posted twice, and keeps showing the last good data if Telegram can't
  be reached.
- `public/routes.js` works out which launches share the same line and how far
  to fan each one out.
- `public/timeline.js` places the timeline's ticks and labels and times the
  frames of a GIF; `public/gif.js` encodes GIFs (no libraries needed).
- `public/pins.js` reads pasted coordinates for highlighted places.
- `server.js` serves the page from `public/` and the reports at `/api/events`.

Run the tests with:

```bash
npm test
```

## Good to know

- Reports are unverified posts from one channel. Treat the map as a picture of
  what's being reported, not of what happened.
- Positions come from place names, so they're approximate. An arrow shows the
  reported direction, not a tracked flight path. Dashed arrows mean the
  direction was given as "possibly", or the launch site was guessed from who
  fired (for example, the Houthis); drone launches are dashed too.
- Posts the parser couldn't place are listed under the report list, so nothing
  is silently dropped. If a place you see in the channel isn't recognised, add
  it to `src/gazetteer.js`.

## Credits

Map tiles © Esri, HERE, Garmin and
[OpenStreetMap](https://www.openstreetmap.org/copyright) contributors;
satellite imagery © Esri, Maxar, Earthstar Geographics. Both come from Esri's
public basemaps, which need no API key. The offline coastline layer is built from
[Natural Earth](https://www.naturalearthdata.com) (public domain) by
`scripts/build-outline.mjs`. Map library: [Leaflet](https://leafletjs.com)
(BSD-2-Clause, bundled in `public/vendor/leaflet`).
