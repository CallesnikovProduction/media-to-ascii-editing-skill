# remotion-ascii
- New TypeScript implementation. Legacy repositories are read-only algorithm references; do not move or copy code/assets from them.
- Keep frame acquisition and Canvas/React integration outside the pure `src/core` entry. Do not put state in the Remotion timeline beyond explicit frame-driven props.
- Local verification: `npm ci`, `npm run typecheck`, `npm run lint`, `npm test`, `npm run build`, `npm pack --dry-run`.
- Do not trigger stills, screens, smoke exports, encodes or final renders without approval. Interactive preview without capture is distinct from export.
- Keep the locked Remotion packages on the same version. No npm publication or writes to default-branch history without separate approval.
