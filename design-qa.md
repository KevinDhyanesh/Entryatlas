# EntryAtlas design QA

What still applies from earlier visual QA, as a checklist for future interface changes. The original comparison against a reference image (and its screenshots) is in git history; the interface has changed a lot since, so it is no longer a useful baseline.

## Current baseline

- Screenshots of the current interface are in `docs/screenshots/` and are the ones the README uses.
- Before and after captures of each interface update are in `docs/ui-redesign/` and `docs/ui-refresh/`.

## Check before merging an interface change

- [ ] Directory, profile, reviewer inbox and sign-in at desktop (about 1440 px) and mobile (about 390 px), in light and dark themes.
- [ ] Keyboard only: every control reachable, focus ring visible on the light page and on the dark header.
- [ ] Text size control at its largest setting: nothing clipped or overlapping.
- [ ] Evidence states (Verified, Reported, Unknown) and "Review due" tell apart by shape and text, not only by color.
- [ ] Illustrations stay labelled as illustrations, and sample campus content stays marked as fictional.
- [ ] `pnpm build` passes; update the screenshots in `docs/screenshots/` if the change is visible.
