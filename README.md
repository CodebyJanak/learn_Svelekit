# Ink Bleed

Most theme switches on the web are just a hard color change. I wanted to make that moment feel a little softer, so I built **Ink Bleed**: a SvelteKit interface where switching from light to dark mode makes the next theme spread across the page like ink.

The live project is here: **[learninkdr0p.vercel.app](https://learninkdr0p.vercel.app/)**

## What you can do

- Switch between light and dark themes
- Start the transition anywhere by clicking the theme button
- Adjust the speed of the ink spread
- Add or remove the textured edge
- Let the page switch themes automatically
- Use keyboard shortcuts for quick controls
- Keep your choices when you refresh the page

The settings are saved in the browser with `localStorage`.

## Try it out

Press the moon or sun button in the top-right corner to switch themes. The effect begins at that button, and the new color gradually reveals the rest of the page.

Press `D` or use the sliders icon to open the playground. From there, you can change how fast the animation moves, turn off the texture, or enable automatic switching.

| Shortcut | What it does |
| --- | --- |
| `T` | Switch theme |
| `D` | Open or close settings |
| `R` | Replay the transition |
| `Esc` | Close settings |

## How it works

This project is built in Svelte 5 and SvelteKit. When a theme change starts, the app takes a snapshot of the current page with `html2canvas`, places it behind the page, and animates the reveal outward from the click point.

The main transition is handled in [`src/lib/inkTransition.js`](src/lib/inkTransition.js). It uses:

- a WebGL2 shader for the soft, textured ink edge;
- a 2D canvas reveal as a fallback;
- a direct theme change for people who prefer reduced motion.

I also wanted the settings to feel like part of the experience rather than a separate configuration screen, so they live in a compact side panel with live controls.

## Built with

- Svelte 5
- SvelteKit
- Vite
- WebGL2
- Canvas 2D
- `html2canvas`

## Run it locally

You will need Node.js and npm.

```bash
git clone https://github.com/CodebyJanak/learn_Svelekit.git
cd learn_Svelekit
npm install
npm run dev
```

The local development server will normally be available at `http://localhost:5173`.

To create and preview a production build:

```bash
npm run build
npm run preview
```

## Project structure

```text
src/
  lib/
    inkTransition.js   # WebGL, canvas, and animation logic
  routes/
    +layout.svelte     # App layout
    +page.svelte       # Page and settings interface
  app.css              # Theme variables and page styles
static/
  favicon.svg          # Site icon
svelte.config.js       # Vercel adapter configuration
```

## Inspiration

The visual idea came from Codemure's Ink Bleed concept. This version is my SvelteKit interpretation, with custom controls, persistent settings, keyboard support, reduced-motion handling, and a fallback renderer.

## Deployment

The project is deployed on Vercel using `@sveltejs/adapter-vercel`.

For the same setup, push the repository to GitHub, import it into Vercel, and keep the SvelteKit framework preset. Vercel will detect the build command and deploy the project.

## Things I learned

Building this taught me more than just how to change a CSS variable. The hardest part was making the old page visible during the transition, preserving the scroll position, and keeping the reveal consistent across WebGL and the 2D fallback.

It was also a useful exercise in making a visual detail feel accessible: the animation has a direct fallback, the controls can be reached with the keyboard, and the interface respects the user's reduced-motion preference.

## License

This project is available under the [MIT License](LICENSE).
