# Cricket Auction Frontend (HTML/CSS/JS)

Single page control room + big-screen preview that satisfies the cricket auction spec using nothing but vanilla technologies.

## Features

- Create/update an auction session (name, purse per team, countdown per player)
- Add teams and players (with JSON stats + photo URL)
- One-click import of the provided `top20_players.csv`, including player portraits
- Start bidding on any player, manage live highest bid, countdown timer, and finalize winner
- Team purse auto-deduction with overdraft prevention logic
- Bid history timeline and big-screen view that mirrors the latest state
- Lightweight broadcast abstraction using `BroadcastChannel` to simulate WebSocket pushes
- Embedded REST + WebSocket reference plus security & concurrency notes

## Structure

```
index.html   # UI skeleton
styles.css   # Tailored layout + theme
app.js       # State management, bidding logic, mock socket broadcast
```

Open `index.html` in a browser to run. Everything is in-memory, making it perfect for demos or as a foundation for hooking into real APIs.

## Hooking to Real APIs

- Replace the in-memory `state` mutations with `fetch` calls to your backend.
- Swap the `BroadcastChannel` helper with a real `WebSocket` connection (`ws://host/ws/auction/{session}/`).
- Keep the DOM rendering helpers; they expect the same payloads as the included API reference.

## Importing `top20_players.csv`

1. Serve the folder over HTTP (e.g., `npx serve` or `python -m http.server`) so the browser can fetch local files.
2. Click **“Load top20_players.csv”** inside the Players panel.
3. The roster auto-populates with photos, batting/bowling styles, role, and DOB. Selecting a player immediately shows their portrait + stats next to the bidding controls.

## Testing ideas

- Add unit tests around purse deduction & bid validation via your preferred runner (e.g., Vitest if you modularize the logic).
- Use Cypress/Playwright to ensure UI workflows for starting, bidding, and finalizing behave correctly.

## Security Notes (summary)

- Gate all admin endpoints behind JWT or session auth.
- Validate JSON stats server-side and sanitize before rendering.
- Enforce bid constraints serverside: amount >= base, > previous bid, <= purse.
- Throttle WebSocket messages to trusted clients; sign payloads if necessary.

## Concurrency Notes (summary)

- Wrap finalization in `transaction.atomic()` (Django) or similar transaction constructs.
- Lock team & player rows (`SELECT ... FOR UPDATE`) before deducting purse.
- Emit WebSocket notifications only after the transaction commits to avoid phantom updates.

Use this static build as the presentation layer while the backend enforces the critical invariants.

