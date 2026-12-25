# UNO DUO — online two-player card game

A small, self-hosted browser game starter with room codes and two modes.

## Run on your Windows laptop

1. Install **Node.js LTS** from https://nodejs.org/
2. Extract this ZIP.
3. Open Command Prompt inside the `uno-duo-online` folder.
4. Run:
   ```bash
   npm install
   npm start
   ```
5. Open `http://localhost:3000` in your browser.
6. Player 1 creates a room and shares the room code. Player 2 opens the same hosted website and joins.

## Put it online

Deploy this Node.js project to a host that supports long-lived WebSocket connections (for example, a Node web service). Set the start command to `npm start`. Both players use the public URL. Free-tier availability and sleep limits depend on the hosting provider and can change.

## Modes in this starter

- **Normal:** classic-style number/color matching, skip, reverse, draw-two, wild and wild-four.
- **No Mercy (house-rule version):** adds stacking draw penalties, wild +6, wild +10, skip-all and discard-all cards.

This is an original fan-made UNO-style implementation, not an official Mattel product. The No Mercy mode here is a simplified house-rule implementation, not a claim of exact official rule parity.

## Current limitations

- Two players per room; room code is the invite method.
- Refresh/reconnect recovery, persistent accounts, matchmaking, sound, animations, and mobile app packaging are not included.
- This is a starter project. Test thoroughly before public use.
