# Token Street Arcade

Browser games with one home screen. No build step and no dependencies.

Play: https://anativ.github.io/arcade-games/

Run it locally with `python3 -m http.server 8000`, then open http://127.0.0.1:8000/.

- `index.html` and `assets/` are the home screen. `assets/games.js` lists the games.
- `kit/kit.js` is the shared runtime: canvas, input, menus, generated music and sound, and character drawing.
- `games/<id>/game.js` is one game.

All art is drawn in code and all music is generated in the browser. The Lilita One and Fredoka fonts are under the SIL Open Font License, included in `kit/fonts/`.
