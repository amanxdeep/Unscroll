# Privacy and engineering requirements

**Draft 0.1** · Firefox Desktop · Version 1

[SRS index](README.md)

## Local data and permissions

### P01 — Local storage

Store data only in the current browser profile. Use no telemetry, automatic crash reports, external analytics, backup or sync. Removing the extension or profile can erase local records. Accept bug reports through GitHub Issues.

### P02 — Private browsing

Explain how to grant Firefox private-window access during setup. Indicate when protection is unavailable. Share both allowances across normal and private windows. Private Intentional views affect both shared warning values until daily reset. A later normal-window projection may indirectly reveal private viewing. Exclude private activity from history and never save private video identifiers, titles or URLs.

### P03 — Permissions

Request only YouTube access and browser capabilities needed for current features. Request optional permissions when future platforms are enabled.

## Implementation constraints

### E01 — Technology stack

Use strict TypeScript, native HTML and CSS, Manifest V3 WebExtensions and browser local storage. Keep YouTube detection, browser integration, accounting and presentation separate so later browser support can reuse the same rules.

### E02 — YouTube detection

Hide known Shorts elements with CSS. Handle navigation and playback with event listeners. Use narrowly scoped MutationObservers for dynamic content. Avoid continuous polling. Centralize selectors and fallbacks in selectors.ts.

### E03 — Fallback protection

If detection fails, warn that protection may be incomplete. Continue blocking identifiable restricted Shorts routes and preserve regular video playback.

### E04 — Performance targets

Proposed performance targets include a package under 100 KB, zero runtime dependencies, no extension-initiated external requests and near-zero idle CPU use. Measure these on Firefox before release. Keep test tools out of the package.

## Visual identity and accessibility

Use the tagline “The feed is endless. Your time isn’t.” The bold, slightly rounded icon curves a downward arrow upward into a U. Use green for Strict Mode, amber for Intentional Mode and red for exhausted access. Support light and dark themes.

Pair color with a readable state label. Keep actions keyboard accessible, preserve visible focus and ensure overlays remain legible against moving video.
