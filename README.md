# LP Counter

A tally counter that works as an installable web app. Each tap stores a
timestamp, so the log shows when every count happened.

Plain JavaScript modules, no build step and no runtime dependencies.

## Layout

- `public/`: the app.
  - `js/store.js`: data model and saving to `localStorage`
  - `js/migrate.js`: one-time move from the first version's storage format
  - `js/format.js`: dates, week and month counts, grouping entries by month
  - `js/palette.js`: the preset counter colours
  - `js/ui.js`, `js/app.js`: rendering and event handling
  - `sw.js`: service worker. It must stay at this path so installed copies
    keep updating.
  - `index.js`: registers the service worker. It is a classic script on
    purpose, because pages of the first version load it too.
- `tests/`: unit tests for the modules above. Run them with `npm test`.

## Data

Everything is stored in the browser, in one `localStorage` key, `lp-counter`:

```json
{ "version": 1, "counters": [{ "id": "…", "name": "Laskiaispulla", "color": "terracotta", "entries": [1700000000000] }] }
```

If that value cannot be read, it is copied to `lp-counter:corrupt-<time>` and
the app starts empty.

## Service worker

The app files are cached as one set and refreshed in the background after each
launch, so a new version shows up on the launch after that. When you add a file
to `public/`, add it to `SHELL` in `public/sw.js` too, or it will not work
offline. Change `CACHE` only when old cached files must never be served again.

## Deploy

A push to `master` runs the tests and then deploys `public/`.
