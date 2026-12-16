# Agent Rules

## Rule 1: Never guess a Phaser method name
- Always check `node_modules/phaser/types/phaser.d.ts` first
- When in doubt, consult the real Phaser 3.90 API
- Never use `Phaser.Math.Lerp` (use `Phaser.Math.Linear` or a custom helper)
- Never use `g.arcTo` (Phaser Graphics has no such method)
- Never use `tex.getSize()` (Texture has no such method)

## Rule 2: Run `npm run check` before every commit
- `npm run check` runs both typecheck and smoke test
- A commit with non-existent Phaser calls is refused if typecheck fails
- Fix all type errors before committing

## Rule 3: Paste the result of `npm run check` at the end of every step
- The step is not finished until typecheck shows 0 errors
- The smoke test must pass (or you must document what could not be tested automatically)

## Rule 4: Do not move, rename, or edit any original file in assets/ or public/assets/
- Audio files must not be modified or deleted
- Hitboxes, chase rules, levels, sounds, and RESIZE behavior must stay intact
- Gameplay and layout must remain as designed

## Rule 5: Use the shared drawing helpers in `src/uiDraw.js`
- All rounded rect drawing must use `drawRoundedRectFill()` or `drawRoundedRectStroke()`
- Never use canvas `arcTo`, `quadraticCurveTo`, or `bezierCurveTo` on Phaser Graphics objects
- Use `g.fillRoundedRect()` and `g.strokeRoundedRect()` instead

## Rule 6: Audio placeholders must generate sound, not silence
- Missing audio files produce generated WebAudio placeholders
- Console warning wording: `(generated placeholder)` not `(silent)`
- Each key gets a short, quiet procedural sound

## Rule 7: Loading scene progress must be frame-rate independent
- Use exponential smoothing: `1 - Math.exp(-2.0 * dt)` where `dt = delta / 1000`
- Never use `Phaser.Math.Lerp` (does not exist in 3.90)
- Progress must never move backward

## Rule 8: Background creation must be safe
- `createBlurredCover()` must be wrapped in try/catch
- On failure, fall back to plain dark cover and log ONE warning
- A background problem must never stop a scene from appearing

## Rule 9: Error banners for debug mode
- `?debug=1` enables red banner at top of page with error + file:line
- `npm run dev` also shows the banner
- Production shows nothing but still logs to console

## Rule 10: Type checking is mandatory
- `tsconfig.json` has `checkJs: true`, `noEmit: true`
- Every `.js` file is checked against Phaser 3.90 types
- `@ts-expect-error` is only for genuine false alarms with a one-line comment

## Rule 11: Smoke test flow
- Scenes in order: loading → main menu → High Score → How to Play → Settings → Information → Play → story → level 1 → crash → game over → retry → head-on crash → game over → Menu → levels 2-5 → ending (key E)
- Test at 1280x720, 390x844, and after `npm run build + npm run preview`
- Console must have no red errors (only the 8 audio info lines)

## Rule 12: Safety nets
- Every scene creation wrapped in try/catch for drawing errors
- Every sound operation wrapped in try/catch
- Every background/panel creation guarded against Phaser API mismatches