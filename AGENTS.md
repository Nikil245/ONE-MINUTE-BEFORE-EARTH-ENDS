# T−60

- This project is T−60. The Gemini video in `references/` is the primary visual target. Review the frames and `docs/VISUAL_REFERENCE.md` when changing the scene. Keep reference media outside the runtime.
- Preserve working features and maintain the established golden-hour art direction. Keep modular, strict TypeScript, metre units, frame-independent controls and fixed-step physics.
- Use legally permitted assets. Verify each source and record its license and local files in `docs/ASSET_LICENSES.md`. Avoid replacing detailed assets with primitive placeholders.
- Run `npm run build` after substantial changes. Test gameplay where possible. With Vite running, `npm run test:browser` exercises the city. Run `STILLS=1 npm run test:player` to refresh the Phase 2 screenshots. Preserve the approved Phase 1 gallery.
- Keep the documentation up to date, including visual differences, measured performance and open issues. Phase 1 is approved. Phase 2 covers the protagonist, skeletal animation, movement and follow camera.
- Never commit secrets, environment variables or files that contain them. The enclosing repository may contain unrelated projects. Scope work to this project directory.
- Do not publish or deploy without the owner's authorization.
