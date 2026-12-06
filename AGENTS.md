# Plush Koi

The toy runs entirely in the browser. Render frames and handle input locally.

For Codex maintenance, use the five roles in `.codex/agents/` only where they
help the requested change. The main agent chooses the owner, gives it the
affected files or symbols and acceptance checks, and verifies its result.

- Shape owns geometry and hit targets. Skin checks changed geometry contracts.
- Skin owns yarn and markings. Shape checks changes to mesh or UV assumptions.
- Motion owns gestures and simulation. UI checks changed control contracts.
- UI owns controls and accessibility. Motion checks changed action contracts.
- Audit independently reviews cross-role regressions when a small verification
  run cannot settle them, or when the user requests a second review.

Handle trivial changes in the main agent. Use one named subagent at a time.
Pass the changed files or symbols, the acceptance checks and a short handoff
instead of asking each role to rediscover the project. Ask another role to
verify only a changed contract that affects it. Send concrete findings back to
the owner for a targeted correction and stop after checks pass. Start an Audit
only when its review criteria apply. Keep the main chat responsible for the
final acceptance checks.
