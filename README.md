# ytax.cc

my site. no build step, just open it through any static server:

```
python -m http.server
```

## adding stuff

- posts: add an entry to `posts/index.json` and write `posts/<id>.md`
  - `## heading` makes a chapter
  - `![caption](assets/img/x.png)` makes a figure
  - `[[redacted:12|reason]]` makes a black bar, hover shows the reason
  - `"locked": "decrypts after disclosure"` in the index keeps a post encrypted
  - objects: rose, lens, peak, planet, chip, stack, key, onion, knot, virus, phone, shield, server
- music: drop mp3s in `assets/tracks/` and list them in `assets/tracks/tracks.json`

```json
[{ "title": "drift", "src": "assets/tracks/drift.mp3" }]
```

`~` opens the terminal.

## link previews

posts get shared as `ytax.cc/p/<id>/`, which carries a preview card for discord etc. and drops you into the post.
after adding or changing a post, rebuild the cards and pages (needs edge or chrome installed):

```
node tools/previews.mjs
```
