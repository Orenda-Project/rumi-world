# Rumi World

A small 3D planet in the browser. You are a slime that changes shape. Each building teaches one thing good teachers do.

**Play:** https://orenda-project.github.io/rumi-world/

Built so far: the planet, the shapeshifting slime, and **The Quiet Class** (wait after a question, then ask "how do you know?"). Ten other places are marked as building sites.

```bash
nvm use 22
npm install
npm run dev       # play while editing
npm test          # shape and rules tests
npm run build     # dist/, works from any folder
```

Browser checks (Python + Playwright), against `npm run preview -- --port 5311`:

```bash
python3 test/rush.py 360 640 s http://localhost:5311/          # impatient player + button and layout checks
python3 test/play.py 412 915 p low end http://localhost:5311/  # full class, played well
```

`?q=low` or `?q=high` forces the graphics quality. Progress stays in the browser (`localStorage`); nothing is sent anywhere.

The classroom numbers (who raises a hand after how many seconds) are a game model in `src/rounds.ts`, not measured data.
