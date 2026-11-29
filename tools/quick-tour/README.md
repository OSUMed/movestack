# MoveStack Quick Tour

Tooling that produces the in-app Quick Tour video from the real app: it
records the iOS simulator with an isolated demo account, composes the footage
in Remotion, and uploads the MP4 to Supabase Storage. It is a standalone
package outside the npm workspaces, so none of it reaches the mobile runtime.

See `QUICK_TOUR_HANDOFF.md` at the repository root for status, commands and
decisions.

```bash
npm install                 # once, in this folder
npm run tour:account -- <demo email>   # once; then confirm the email
npm run tour:seed           # reset the demo account to its starting state
npm run tour:record         # record the five chapters on the simulator
npm run studio              # preview and adjust in Remotion Studio
npm run tour:render         # out/quick-tour.mp4
npm run tour:upload         # replace the hosted video; prints the URL
```
