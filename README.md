# Iran reports map

A live map of launch, explosion and air-activity reports posted to the
[shin_persian](https://telegram.dog/shin_persian) Telegram channel, with a
24-hour timeline.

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
- Three map styles: **Map** (dark, with place names), **Satellite**, and
  **Plain**, a built-in coastline map that needs no internet for tiles. If map
  tiles can't load, it switches to Plain by itself.
- The strip along the bottom shows every report in the last 24 hours. Drag it
  to look back, pick how much time to show (1 to 24 hours), or press play to
  watch the day unfold. **Live** follows the newest reports.

## Run it

You need [Node.js](https://nodejs.org) 18 or newer. There's nothing to install.

```bash
npm start
```

Then open http://127.0.0.1:3000. The first load reads back through the channel
until it has 24 hours of posts (a few seconds), then checks for new posts every
minute.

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
| `HOURS` | `24` | How many hours of reports to keep |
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
- `src/store.js` keeps the last 24 hours in memory, merges the same report
  posted twice, and keeps showing the last good data if Telegram can't be
  reached.
- `public/routes.js` works out which launches share the same line and how far
  to fan each one out.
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
