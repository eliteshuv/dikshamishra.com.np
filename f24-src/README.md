# Danfe

[Open the radar](https://dikshamishra.com.np/)

Run `npm ci` and `npm run dev` with Node 22 or later. Use localhost port 5173. Run `npm test` for data checks and `npm run build` for the production files. Preview with `npx vite preview --port 4173`.

## Hosting

The repository stores editable sources in `f24-src/`. GitHub Pages serves the compiled files from the main branch root. Copy the contents of `dist/` into the repository root after each build, preserving the lab, shared assets, CNAME and .nojekyll. Keep previous hashed bundles during the Pages cache window.

The browser queries a Cloudflare Worker for regional positions and selected weather and photo requests. Worker code lives in `server/worker.mjs` and uses `wrangler.toml`. Deploy changes with `npx wrangler deploy` from this source folder. For a different deployment set `VITE_FEED_URL` to the Worker URL with a trailing slash and configure allowed origins in the Worker. No tokens are required in the web bundle. The original standalone Express API is available through `npm run server`. The published browser app uses the Worker.

## Data and limitations

- Public position reports come from [adsb.fi](https://adsb.fi/) and [adsb.lol](https://www.adsb.lol/) ([ODbL](https://opendatacommons.org/licenses/odbl/1-0/)). This is a personal, non-commercial tracker. Coverage depends on receivers and free request limits. Each view requests up to 250 nautical miles around the map center. The browser projects movement for up to 20 seconds and keeps up to 40 session snapshots.
- [ADSBDB](https://www.adsbdb.com/) supplies callsign routes and aircraft details. [Planespotters.net](https://www.planespotters.net/) supplies linked thumbnails with photographer credits. Routes, travel times, approach and departure labels, and cockpit instruments are estimates. Use official sources for navigation and flight planning.
- The airport catalog uses [OurAirports](https://ourairports.com/data/) and [OpenFlights](https://openflights.org/data) data. OpenFlights data is available under the [ODbL](https://opendatacommons.org/licenses/odbl/1-0/). The bundled database is provided under the same license.
- Cartography includes OpenFreeMap, OpenStreetMap contributors, Mapzen elevation, Esri and FAA charts. Weather layers use RainViewer, Open-Meteo, NOAA, Iowa Environmental Mesonet, SSEC and NASA. Availability varies by region.
- Bookmarks, saved views, alerts and map preferences stay in browser storage. Playback stays in memory. With WebGL unavailable the app switches to a smaller Leaflet feature set.
## Danfe Club

Build the separate Cloudflare app with `npm run club` in f24-src and deploy using `npx wrangler deploy --config club.toml`. The members database uses a SQLite Durable Object. Keep the existing Worker secrets outside source control. Do not rotate KEY without migrating account identifiers. The public radar uses the separate wrangler.toml configuration. Run all tests on Node 24 with `npm test`.

FIR outlines come from the VATSpy Data Project, licensed under CC BY-SA 4.0 for simulation. See FIR-LICENSE.txt.
