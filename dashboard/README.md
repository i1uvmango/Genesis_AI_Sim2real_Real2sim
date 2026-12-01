# Research status page

A static research status page in the style of Distill. It needs no build step and can be served by GitHub Pages as is.

- `#/` is the overview (motivation, pipeline, roadmap, results). The week strip at the top lists the reports of one week.
- `#/d/YYYY-MM-DD` shows every report of that date, rendered from its markdown, with a link to the original on GitHub.
- The sidebar table of contents is always visible and follows the scroll position.
- Images and videos in reports load from the local checkout when the page is opened as a file, and from raw GitHub when it is served online (the media folder is too large for Pages).

## Files

| Path | What it holds | How it changes |
|---|---|---|
| `index.html` | Page structure and the prose of each section | Edit by hand |
| `data/status.js` | Numbers, roadmap states, the "지금" lists, chart data, glossary | Edit by hand when a result comes in |
| `data/generated.js` | Update log and activity heatmap | Generated, do not edit |
| `tools/build_data.py` | Builds `generated.js` from `car_test/docs` reports and `git log` | Run after adding a report |
| `media/` | Label-free images, so they can be reused as they are | Add new figures here |
| `assets/` | Style and interaction code | Rarely |

## Update routine

1. Write the report in `car_test/docs` as usual.
2. Change numbers or a roadmap node's `status` in `data/status.js` (`done`, `doing`, `next` or `decide`).
3. Run `python3 dashboard/tools/build_data.py`.
4. Open `dashboard/index.html` in Chrome to check, then commit.

## Publishing on GitHub Pages

Not enabled yet. A Pages site is public even when the repository is private, so check the Alpamayo data licence before publishing images from it.

To publish, add a workflow that uploads the `dashboard` folder with `actions/upload-pages-artifact` and deploys it with `actions/deploy-pages`. Then set Settings, Pages, Source to "GitHub Actions".
