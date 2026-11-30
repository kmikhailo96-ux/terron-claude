# Terron Robotics — website (v1, AI-generated)

Static corporate website for TERRON ROBOTICS, a Ukrainian maker of unmanned ground vehicles.
Generated with Claude Code as the initial result of a design experiment.

## Structure
- `index.html` — the whole site: HTML, CSS and JS in one file. Pages use hash routing (`#home`, `#products`, `#product-scout` …).
- `media/hero.mp4`, `media/poster.jpg` — hero background video (720p, no audio) and its poster frame.

## Run locally
No build step and no dependencies. Serve the folder with any static server:

```
npx serve .
# or
python3 -m http.server 8000
```

## Notes
- UA / EN language switch, responsive layout, Carbon Design System tokens (g100 theme, spacing, type).
- Fonts: Tektur (stand-in for TT Octosquares) and IBM Plex Sans / Mono via Google Fonts.
- Product specs, news, vacancies and contacts are placeholder content. The contact form is a demo and sends nothing.
