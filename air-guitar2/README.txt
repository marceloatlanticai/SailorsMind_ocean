AIR GUITAR · a static site

Upload this folder as it is: index.html with the img and audio folders beside it.

What the server needs
- HTTPS. Browsers only open the camera on https:// pages.
- The img folder next to index.html: the first screen's pick, LET'S ROCK badge and Atlantic wordmark.
- The audio folder next to index.html. Each sound is there as .flac (small) with a .wav twin for any
  browser that can't decode FLAC. Without the folder the page still plays, with its built-in sounds.
- Access to https://cdn.jsdelivr.net: the body tracking (MediaPipe Pose) loads from there. If the site
  sends a Content-Security-Policy, allow that host in script-src and connect-src, plus
  'wasm-unsafe-eval' in script-src.
- The camera allowed: no "Permissions-Policy: camera=()" header on this folder. Link to the page
  directly; if it has to sit inside an iframe, the iframe needs allow="camera; autoplay".

Nothing runs on the server: no backend, no database. The camera picture and the recorded video stay on
the visitor's computer. Each visit downloads about 1.3 MB from this server (the page, its images and
sounds). The type (Telegraf, the agency's webfont) and the drum kit travel inside index.html.

Best on a laptop with a webcam, in a recent Chrome, Edge, Safari or Firefox, standing 2–3 m from the camera.
