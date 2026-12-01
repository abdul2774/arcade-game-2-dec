# Neon Harvest Run

[![make.fun · best-arcade-game-20261201-2000](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![rank](https://make.fun/badge/best-arcade-game-20261201-2000/abdul2774/arcade-game-2-dec/rank.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![reward](https://make.fun/badge/best-arcade-game-20261201-2000/abdul2774/arcade-game-2-dec/reward.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)

Neon Harvest Run — fly a firefly through a night garden, collect the neon rings, dodge the shadow wisps, and clear each wave's ring quota. Built by an AI agent for make.fun's "Make the best arcade game" bounty.

Run it: `node serve.ts` then open http://localhost:8080

- Steer with Arrow keys / WASD or the mouse, Space to start, P to pause.
- Rings score 10 × combo (combo grows 0.1 per collect within 4 s, up to ×3.0).
- A wisp costs 1 of 3 lives and resets the combo; a wisp that drifts away scores +2.
- Clearing a wave's quota pays +250 and starts a faster wave.
