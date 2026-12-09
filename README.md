# Christmas Wish Tree

A 3D Christmas tree that everyone decorates together. Anyone who opens the page can write a paper wish tag and hang it on the tree, and it floats onto a branch on everyone else's screen in real time.

[Live demo](https://deluxe-donut-54fde7.netlify.app)

![Classic](docs/classic.jpg)

| Ember | Magic Night |
| --- | --- |
| ![Ember](docs/ember.jpg) | ![Magic Night](docs/magic.jpg) |

Press **Scatter** and the whole tree bursts into floating ornaments, gifts and tags. Press it again and everything flies home:

![Scattered](docs/burst.jpg)

## Features

- **Real branches**: whorls of boughs grow out of the trunk, droop and curl up at the tips, and are covered in sprigs of needles. Ornaments hang from the bough tips on metal caps.
- **Paper hang tags**: each wish is a luggage-tag card with a punched eyelet, a stitched border and a patterned back. It is tied to a branch with a thread and sways gently. Click one to flip it and read it.
- **Three styles, one click to switch** (or press `T`):
  - **Classic**: pine green, berry red, gold ribbon, aurora and snowy mountains.
  - **Ember**: a dark fir with ember lights under a red sky. The snow turns into rising sparks.
  - **Magic Night**: floating candles with melted drips, sealed letters flying around the tree and a rising spiral of spell light.
- **Scatter and gather**: every decoration has its own flight path, drifts and spins while open, and returns in order.
- **Shared in real time**: wishes are stored in Supabase and appear live for everyone. Authors can delete their own tags with a token kept on their device, so no login is needed.
- **Works on phones**: drag to rotate, pinch to zoom, and fewer particles on mobile. It respects "reduce motion".

It is a plain static site with no build step and no framework, just [three.js](https://threejs.org) loaded from a CDN.

## Run your own

### 1. Run it locally

ES modules need a local server:

```bash
python3 -m http.server 8000
```

Open <http://localhost:8000>. Without a database the page runs in local preview mode, and wishes stay in your browser.

### 2. Create a Supabase database (the free tier is enough)

1. Create a project at [supabase.com](https://supabase.com).
2. Open **SQL Editor**, paste all of [`supabase/schema.sql`](supabase/schema.sql) and press **Run**. It creates the table, policies, rate limits and the delete function, and is safe to run again.
3. Open **Project Settings → API** and copy the **Project URL** and the **Publishable key** (the `anon` key on older projects).
4. Put them in [`js/config.js`](js/config.js):

```js
export const SUPABASE_URL = 'https://your-project.supabase.co';
export const SUPABASE_KEY = 'sb_publishable_...';
```

Both values are meant to be public. **Never** use the `secret` or `service_role` key here.

### 3. Publish

Any static host works:

- **Netlify**: drag the folder onto [app.netlify.com/drop](https://app.netlify.com/drop).
- **GitHub Pages**: Settings → Pages → deploy from the `main` branch root.
- **Vercel / Cloudflare Pages**: import the repo with no build command and output directory `/`.

## Database rules

`schema.sql` sets these up for you:

- Anyone can read and add wishes; nobody can edit or delete someone else's.
- Wishes are at most 80 characters, names at most 16, the colour is one of four, and the server sets the time.
- At most 20 new wishes a minute site-wide and 3000 in total.
- Deleting goes only through the `delete_wish` function with the token made when the tag was written. The database stores only its SHA-256 hash.

## Make it yours

| To change | Edit |
| --- | --- |
| Colours, sky, lights, snow | `js/themes.js`, one block per style; copy a block to add a style |
| Default style | `DEFAULT_THEME` in `js/config.js` |
| Tree shape, boughs, decorations | `js/tree.js` |
| Candles, letters, spell light | `js/magic.js` |
| Sky, mountains, ground, snow | `js/env.js` |
| Wish tags | `js/cards.js` |
| Page text and buttons | `index.html`, `css/style.css` |

Handy URL options: `?theme=classic|ember|magic`, `#still` (skip the intro), `#burst` (start scattered), `#write` (open the wish form). In the console: `__xmas.setTheme(2)`, `__xmas.setOpen(true)`.

## Files

```
index.html          page, dialogs and buttons
css/style.css       interface styles
js/main.js          scene setup, controls, theme switching, the animation loop
js/themes.js        the three styles
js/tree.js          trunk, boughs, needles, ornaments, gifts, lights, star
js/env.js           sky, aurora, stars, mountains, ground, snow or embers
js/magic.js         candles, letters and spell light for Magic Night
js/cards.js         wish tags drawn on canvas
js/data.js          wish storage: Supabase, or the browser in local preview
js/config.js        your Supabase URL and publishable key
js/util.js          small shared helpers
supabase/schema.sql database setup
```

## License

[MIT](LICENSE). Fonts from Google Fonts (Great Vibes, Cormorant Garamond, Source Sans 3) under the SIL Open Font License.
