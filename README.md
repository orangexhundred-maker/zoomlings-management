# Zoomlings Management 2.4

## Turn on the assistant (once, in Supabase)
1. Edge Functions > Deploy a new function > Via Editor. Name it `assistant`, replace the sample with `supabase/functions/assistant/index.ts`, then Deploy.
2. In the function's settings, turn **Verify JWT with legacy secret** off. The function checks your sign-in itself.
3. Edge Functions > Secrets: add `GROQ_API_KEY` with your key from console.groq.com. Never put it in this folder.
4. Optional: a `GROQ_MODEL` secret changes the model (default `openai/gpt-oss-120b`).

**Build:** install Node.js LTS, double-click `build.bat`, run the Setup file in `dist`.
**Backups:** Settings > Open backups folder. To restore, use Settings > Import data (replaces shared data).
**Database paused?** Free Supabase projects pause after a week unused: open the Supabase dashboard and restore it.
**Change who has access:** edit the `members` table in Supabase, and `LEADS` in `app.js` for the names.
**Automatic updates (optional):** put this folder in a GitHub repository and push a tag such as `v2.0.1`; install once from the Releases page.

Files: `app.js` screens, `analytics.js` demo game data (replace for Roblox), `auth.js` sign-in and sync,
`main.js` window, tray, backups and updates, `database.sql` access rules, `config.js` public settings.
Never add a secret key or Client Secret to this folder.
