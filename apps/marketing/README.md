# Zoomies' landing page

A static page, built with Vite from TypeScript and CSS. The animals on it are the app's own engine
([pet-engine](https://github.com/notshekhar/pet-engine)), at the version the app has.

```
bun run dev         # http://127.0.0.1:47130 (PORT to change it), follows your edits
bun run build       # dist/, ready for any static host
bun run preview     # serves dist/ as it was built
bun run typecheck
bun run test
```

The page is a desktop: the Dock is where the animals live, and whatever is marked `data-ledge` is a window
to them. They ride along when the page is scrolled and fall when it leaves the window. Mark only things with an edge that can be seen,
or they look as if they float.

| Folder | What |
| --- | --- |
| `index.html` | the page and its words |
| `src/pets` | the animals, what they can stand on, who is there, and the visitor's hand |
| `src/sections` | what the buttons of each section do |
| `src/sound` | the radio: three tracks made of tones, and what the animals are told they hear |
| `src/styles` | one file per part of the page. The colours are those of the app's icon |
| `public` | fonts (Bagel Fat One and Onest, SIL OFL), the icon, and `social.png`, the picture for link previews |

`.ledge-z` and `.ledge-oomies` in `hero.css` are measured in the font: another font needs other numbers.

Vercel builds it from this folder (Root Directory `apps/marketing`, the rest is in `vercel.json`). The address
for link previews is the project's own on Vercel, or `SITE_URL` when that is set there.

Facts that go stale: the number of animals, the macOS version that hearing needs, and that the app is neither
signed nor updates itself.
