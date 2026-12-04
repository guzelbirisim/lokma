![lokma](.github/assets/banner.png)

# lokma

> *"Bugün güzel bir lokma yiyeceksin."*

Every restaurant in the MICHELIN Guide on one map, plus lists of places anyone can make and share. In Turkish and English. Part of **[güzel bir isim](https://github.com/guzelbirisim)**.

**[lokma.guzelbirisim.com](https://lokma.guzelbirisim.com)**

| | | |
|---|---|---|
| <img src=".github/assets/screen-explore.png" width="420"> | <img src=".github/assets/screen-list.png" width="420"> | <img src=".github/assets/screen-kismet.png" width="160"> |
| Every guide restaurant, filtered your way | A list imported from Google Maps | Kısmet picks for you |

## What it does

- **Keşfet (Explore).** All 20,000-odd restaurants of the MICHELIN Guide on a globe. Filter by distinction, newly added, price, cuisine, theme and country; search across names, cities, cuisines and chefs, in Turkish or English; see what is near you. Save restaurants and mark the ones you have been to (kept in your browser).
- **Listeler (Lists).** Anyone can make a list of places, with no sign-up. Paste a shared Google Maps list and Lokma imports it, then keeps it up to date. Filter a list by city, category, distance, what is on the map, or the places that are also in the guide. One list is pinned on top by the site owner.
- **Kısmet.** Tap the lokma and fate picks a restaurant from what is on the map.

## Lists without accounts

Making a list gives your browser a secret edit token. The list has two links:

- the **share link** (`?list=…`) shows it to anyone;
- the **edit link** (`?list=…#key=…`) opens it for editing on another device. The key sits after `#`, so browsers never send it to a server, and the server only keeps a hash of it. A key from a link is kept only after the server confirms it.

## Google Maps lists

Google has no public API for saved lists, so Lokma reads them the way the Google Maps website does. Google refuses those requests from Cloudflare, so on the live site a GitHub Actions job ([`sync-google.yml`](.github/workflows/sync-google.yml), every half hour) reads the linked lists and sends the places in. Locally the server reads Google itself. If Google changes its side, syncing shows an error and lists keep the places they already have.

## Run it locally

```sh
pnpm install
pnpm fetch-data   # downloads the guide into public/data (about a minute)
pnpm dev          # http://localhost:3000
```

Lists are stored in `.data/places`. To try the site admin (pinning lists, moderation), put a key of at least 24 characters in `.env`:

```sh
NUXT_ADMIN_KEY=…   # node -e "console.log(require('crypto').randomBytes(24).toString('base64url'))"
```

## Deploying

The live site runs on Cloudflare Workers, with lists in a KV namespace. [`deploy.yml`](.github/workflows/deploy.yml) builds and deploys on every push to `main`, and once a day downloads the guide again and deploys only if it changed. The guide data is not kept in this repository: each deploy takes it from the live site or downloads it fresh.

Repository secrets: `CLOUDFLARE_API_TOKEN` (the "Edit Cloudflare Workers" template), `CLOUDFLARE_ACCOUNT_ID`, and `LOKMA_ADMIN_KEY` for the sync job. The site's own admin key lives only in Cloudflare (`wrangler secret put NUXT_ADMIN_KEY`).

Vercel works too: `pnpm build:vercel`, with an Upstash Redis store (`UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN`).

## Built with

Nuxt 4, Vue, TypeScript, MapLibre GL on OpenFreeMap tiles, GSAP, Iconify (Phosphor). Lokma speaks the güzel bir isim language (paper fortune slips, Georgia for names, a monospace for numbers, flat outlined drawings) with its own palette: pekmez, lokma gold, pistachio and paper.

## Not affiliated with MICHELIN

Lokma is an unofficial fan project. It is not affiliated with or endorsed by Michelin. Restaurant data and photos belong to the MICHELIN Guide; Lokma links to [guide.michelin.com](https://guide.michelin.com) for every review. The guide data is downloaded at deploy time and is not part of this repository or its licence.

## Licence

The code is [MIT](LICENSE).

<sub>şanslı koordinatlar: 40.69 · 30.27</sub>
