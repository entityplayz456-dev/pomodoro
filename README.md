# The Forbidden Garden

An ancient sanctuary that happens to contain a 50/10 focus timer. Fifty minutes of stillness, one deep temple bell,
then ten minutes of rest. Every focused hour is kept in the Record of Hours.

The default background (`bg/sanctuary.webp`) is original artwork painted in code for this app, not taken from any film or anime.
Small screens get the lighter `bg/sanctuary-1600.webp`. Both are cached, so the app works offline.

## Put it on GitHub Pages
Delete the old files in your `pomodoro` repo, upload everything from this zip (keep the `bg`, `fonts` and `icons` folders), and commit.
Then go to **Settings → Pages → Deploy from a branch → main → / (root) → Save**.
Your study history carries over from the earlier versions.

## Your own backgrounds
Settings → **+ Add**: pick one or more images from your PC. They are stored in this browser only and are never uploaded.
Images larger than 2560 px are resized when you add them. Settings → **Sanctuary / My images** switches between the painting and your gallery.
* **Change image:** each new session, image 1 for focus and image 2 for rest, every 5/15/30 minutes, or never.
* **Zoom / Position:** crops watermarks and frames the part you like.
* **Darken:** keeps the timer readable over bright images.
* **Slow drift:** a gentle push-in. **Petals, mist and light:** animated layers over any image.
Click a thumbnail to show it right away. Hover over a thumbnail and click × to remove it.

Works on laptops and large monitors, and lays out in one column on tablets and phones.

## Sound
The speaker button at the top right (or **M**) plays or mutes your choice from Settings → **Sound**:
* **Temple:** soft wind over the temple roofs, a low chanted hum that rises and falls like breath, and now and then a distant
  singing bowl or a far-off temple bell. It's generated live in the browser, so there are no audio files and it works offline.
* **My music:** **+ Add music** to pick audio files from your PC (mp3, m4a, ogg, wav, flac…). They're stored in this browser
  only and never uploaded. They play as a looping playlist: click a name to play it, **Next track** (or **N**) to skip, Shuffle if
  you like, and × to remove one. The app remembers where you were.
* **Both:** your music with the temple sounds underneath.

Temple sounds and music have separate volume sliders. Both dip for a few seconds whenever the focus bell strikes.

## Controls
Space = begin/pause · R = reset · S = skip · F = focus mode · M = sound on/off · N = next track · Esc = close
Keyboard media keys (play/pause, next, previous) also work.

## Notes
* **Timer:** runs on timestamps, so it stays accurate in a background tab, after a refresh, or if you close and reopen it.
* **Bell:** sounds once, when focus ends, even with the app open in two tabs. Rest starts by itself and ends silently, then the timer waits for you.
  Browsers only allow sound after you've clicked the page, so after a refresh a small gold note asks for one click.
* **Changing lengths:** a session already in progress keeps its length. New lengths apply from the next session.
* **Calm on battery:** the effects pause while the tab is hidden, run lighter on modest machines, and switch off if your system asks for reduced motion.
* **Logging:** only focus time is logged, credited to the right day (split correctly at midnight).
* **Backup:** Settings → Export backup.

Fonts: Cormorant Garamond and Cinzel, both under the SIL Open Font License (see the `fonts` folder).
