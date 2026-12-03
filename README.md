# The Helm

A 50/10 focus timer for your PC. Fifty minutes at the helm, one ship's bell, then ten minutes of shore leave.
Every focused hour is recorded in the ship's log. The background is a live-rendered night sea.

## Put it on GitHub Pages
**Updating your existing `focus-timer` repo:** delete all the old files and folders, then upload everything from this zip, keeping the `fonts` and `icons` folders. Your logged hours carry over.

**Starting a new repo:** create a public repo, click **uploading an existing file**, drag everything in and commit. Then go to **Settings → Pages → Deploy from a branch → main → / (root) → Save**.

## Controls
Space = start/pause · R = reset · S = skip · F = focus mode · Esc = close
Settings: timer lengths, auto-start, bell volume, notifications, your own background image, animated sea on/off, backups.

## Notes
* **Background:** the sea is rendered live on your graphics card. If you want to save battery, turn off **Animated sea** and it shows a still frame.
* **Timer:** runs on timestamps, so it stays accurate in a background tab, after a refresh, or if you close and reopen it.
* **Bell:** rings once, when focus ends. The break starts by itself and ends silently, then the timer waits for you.
* **Logging:** only focus time is logged, and it's credited to the right day (split correctly at midnight).
* **Your own background image:** stays in this browser only. It is never uploaded or added to the website.
* **Backup:** Settings → Export backup.

Fonts: Cinzel and IM Fell English, both under the SIL Open Font License (see `fonts/OFL.txt`).
