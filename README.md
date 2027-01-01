# Rumi World

A small 3D planet in the browser. You are a slime that changes shape. Each building teaches one thing good teachers do.

**Play:** https://orenda-project.github.io/rumi-world/

| Open now | What it practises | Straight link |
|---|---|---|
| **The Quiet Class** | Wait after a question, then ask "how do you know?" | [play](https://orenda-project.github.io/rumi-world/?play=quiet) |
| **Mistake Detective** | Find the rule behind a wrong answer before correcting it | [play](https://orenda-project.github.io/rumi-world/?play=mistake) |
| **Exactly What You Said** | Give an instruction nobody can misread | [play](https://orenda-project.github.io/rumi-world/?play=exact) |

Eight other places are marked as building sites.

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
python3 test/games.py 412 915 m mistake http://localhost:5311/ good low   # or: exact, bad
```

`?q=low` or `?q=high` forces the graphics quality. Progress stays in the browser (`localStorage`); nothing is sent anywhere unless a player chooses to join others.

The classroom numbers (who raises a hand after how many seconds) are a game model in `src/rounds.ts`, not measured data.

## Playing with others

`server/` is a small Cloudflare Worker that puts people on the same WiFi (same public internet address), or with the same room code, on one planet. It runs at `rumi-world-rooms.oyekamal.workers.dev`; the people button in the game turns it on for that player.

- Others see a Rumi, its name, its colour and where it stands. No chat, no account, nothing stored. Names lose anything that looks like a number or a link.
- Mobile carriers can put strangers on one address, and two phones on one WiFi can have different addresses. The room code is there for both cases.
- 24 players to a room.

```bash
cd server && npx wrangler dev --port 8791                       # local server
node test/server.mjs ws://127.0.0.1:8791/                       # its tests
python3 test/crew.py http://localhost:5311/ ws://127.0.0.1:8791/  # two players in two browsers
```

To update it: `npx wrangler deploy` in `server/`. The game gets its address from the repository variable `VITE_ROOMS`; clear that and run the Pages workflow again to switch playing with others off. The `SALT` secret on the worker keeps network addresses from being guessed out of room names.
