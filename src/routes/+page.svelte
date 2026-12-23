<script>
  import { onMount } from 'svelte';
  import { transitionInk } from '$lib/inkTransition.js';

  const STORAGE_KEY = 'ink-bleed-settings';
  const DEFAULT_DURATION = 1200;

  let theme = $state('light');
  let showPanel = $state(false);
  let duration = $state(DEFAULT_DURATION);
  let texture = $state(true);
  let automatic = $state(false);
  let forceFallback = false;
  let transitioning = $state(false);
  let autoTimer;
  let announcement = $state('');

  function applyTheme(nextTheme) {
    theme = nextTheme;
    document.documentElement.dataset.theme = nextTheme;
    announcement = `${nextTheme === 'dark' ? 'Dark' : 'Light'} theme enabled`;
  }

  async function toggleTheme(event) {
    if (transitioning) return;

    const nextTheme = theme === 'light' ? 'dark' : 'light';
    const origin =
      event?.detail !== 0 && Number.isFinite(event?.clientX)
        ? { x: event.clientX, y: event.clientY }
        : { x: window.innerWidth - 56, y: 56 };

    transitioning = true;
    try {
      await transitionInk({
        duration,
        origin,
        texture,
        forceFallback,
        onThemeChange: () => applyTheme(nextTheme)
      });
    } catch (error) {
      console.error('Ink transition failed; switching themes without animation.', error);
      applyTheme(nextTheme);
    } finally {
      transitioning = false;
      saveSettings(nextTheme);
    }
  }

  function saveSettings(nextTheme = theme) {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ duration, texture, automatic, theme: nextTheme })
      );
    } catch (error) {
      console.warn('Could not save Ink Bleed settings.', error);
    }
  }

  function setAutomatic(enabled) {
    automatic = enabled;
    if (autoTimer) clearInterval(autoTimer);
    autoTimer = undefined;

    if (automatic) {
      autoTimer = setInterval(() => toggleTheme(), 6000);
    }

    saveSettings();
  }

  function setDuration(value) {
    duration = Number(value);
    saveSettings();
  }

  function setTexture(enabled) {
    texture = enabled;
    saveSettings();
  }

  function togglePanel() {
    showPanel = !showPanel;
  }

  function handleKeydown(event) {
    if (event.repeat || event.metaKey || event.ctrlKey || event.altKey) return;

    const target = event.target;
    if (
      target instanceof Element &&
      target.closest(
        'input:not([type="range"]):not([type="checkbox"]), textarea, select, [contenteditable="true"]'
      )
    ) {
      return;
    }

    switch (event.key.toLowerCase()) {
      case 't':
        toggleTheme();
        break;
      case 'd':
        togglePanel();
        break;
      case 'r':
        toggleTheme();
        break;
      case 'escape':
        showPanel = false;
        break;
      default:
        return;
    }

    event.preventDefault();
  }

  onMount(() => {
    let settings = {};

    try {
      settings = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
    } catch (error) {
      console.warn('Could not read saved Ink Bleed settings.', error);
    }

    theme = settings.theme === 'dark' ? 'dark' : 'light';
    duration = Number.isFinite(settings.duration)
      ? Math.min(1600, Math.max(450, settings.duration))
      : DEFAULT_DURATION;
    texture = settings.texture !== false;
    document.documentElement.dataset.theme = theme;
    document.documentElement.style.setProperty('--ink-duration', `${duration}ms`);

    const params = new URLSearchParams(window.location.search);
    showPanel = params.get('panel') === '1';
    forceFallback = params.get('gl') === '0';
    if (params.get('auto') === '1') automatic = true;
    if (automatic) autoTimer = setInterval(() => toggleTheme(), 6000);

    return () => {
      if (autoTimer) clearInterval(autoTimer);
    };
  });
</script>

<svelte:window onkeydown={handleKeydown} />

<div class="site-shell" data-theme={theme} data-ink-transitioning={transitioning}>
  <header class="topbar wrap">
    <a class="wordmark" href="#home" aria-label="Ink Bleed home">
      <span class="wordmark-mark" aria-hidden="true"></span>
      <span>INK<span class="wordmark-light">BLEED</span></span>
    </a>

    <nav class="main-nav" aria-label="Main navigation">
      <a href="#work">Selected work</a>
      <a href="#about">The experiment</a>
    </nav>

    <div class="header-actions">
      <button
        class="icon-button theme-toggle"
        type="button"
        disabled={transitioning}
        aria-busy={transitioning}
        aria-label={`Switch to ${theme === 'light' ? 'dark' : 'light'} theme`}
        title="Toggle theme (T)"
        onclick={toggleTheme}
      >
        {#if theme === 'light'}
          <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path
              d="M20.2 15.1A8.4 8.4 0 0 1 8.9 3.8 8.5 8.5 0 1 0 20.2 15.1Z"
              stroke="currentColor"
              stroke-width="1.7"
              stroke-linecap="round"
              stroke-linejoin="round"
            />
          </svg>
        {:else}
          <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <circle cx="12" cy="12" r="3.7" stroke="currentColor" stroke-width="1.7" />
            <path
              d="M12 2v2m0 16v2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M2 12h2m16 0h2M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42"
              stroke="currentColor"
              stroke-width="1.7"
              stroke-linecap="round"
            />
          </svg>
        {/if}
      </button>
      <button
        class="icon-button settings-toggle"
        type="button"
        aria-label={showPanel ? 'Close transition settings' : 'Open transition settings'}
        aria-expanded={showPanel}
        title="Transition settings (D)"
        onclick={togglePanel}
      >
        <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path
            d="M4 7h9m4 0h3M4 17h3m4 0h9M13 4v6M7 14v6"
            stroke="currentColor"
            stroke-width="1.7"
            stroke-linecap="round"
          />
        </svg>
      </button>
    </div>
  </header>

  <main id="home">
    <section class="hero wrap">
      <div class="hero-copy">
        <p class="eyebrow"><span class="status-dot"></span> A small study in softer interfaces</p>
        <h1>Let the light<br />move like <em>ink.</em></h1>
        <p class="hero-description">
          A theme switch doesn't have to be a hard cut. Watch a little pool of ink carry the
          page from light to dark, right from where you touch.
        </p>
        <div class="hero-actions">
          <a class="pill-button primary-button" href="#work">
            Explore the experiment
            <span aria-hidden="true">↘</span>
          </a>
          <span class="shortcut-note">Try pressing <kbd>T</kbd></span>
        </div>
      </div>

      <div class="hero-art" aria-label="Abstract illustration of ink blooming in water">
        <div class="art-caption"><span>FIG. 01</span><span>THE SPREAD</span></div>
        <div class="ink-orbit orbit-one"></div>
        <div class="ink-orbit orbit-two"></div>
        <div class="ink-pool">
          <span class="ink-pool-core"></span>
          <span class="ink-ripple ripple-one"></span>
          <span class="ink-ripple ripple-two"></span>
        </div>
        <div class="art-cross cross-one"></div>
        <div class="art-cross cross-two"></div>
        <p class="art-label">A moment<br />between states</p>
        <span class="art-index">01 — 02</span>
      </div>
      <div class="hero-bottomline">
        <span>AN INTERACTIVE FRONT-END EXPERIMENT</span>
        <span>SCROLL TO WANDER <span aria-hidden="true">↓</span></span>
      </div>
    </section>

    <section class="intro-strip">
      <div class="wrap intro-inner">
        <p class="section-kicker">01 / THE IDEA</p>
        <p class="intro-statement">
          A familiar interface detail,<br />
          <span>made a little more human.</span>
        </p>
        <p class="intro-aside">
          One click, one point of origin, and a field of color that unfolds across the page.
          Nothing more than a change of mood.
        </p>
      </div>
    </section>

    <section class="work-section wrap" id="work">
      <div class="section-heading">
        <div>
          <p class="section-kicker">02 / IN THE FRAME</p>
          <h2>One little transition.<br /><em>A different feeling.</em></h2>
        </div>
        <p class="heading-aside">A few notes from the sketchbook.</p>
      </div>

      <div class="project-grid">
        <article class="project-card card-large">
          <div class="project-art project-art-01">
            <span class="project-number">01</span>
            <div class="mini-sun"></div>
            <div class="mini-ink"></div>
            <span class="project-art-word">soft<br />arrival</span>
          </div>
          <div class="project-meta">
            <div><h3>Soft arrival</h3><p>Color, in motion</p></div>
            <span class="project-arrow" aria-hidden="true">↗</span>
          </div>
        </article>

        <article class="project-card">
          <div class="project-art project-art-02">
            <span class="project-number">02</span>
            <div class="ripple-stack"><i></i><i></i><i></i><i></i></div>
            <span class="project-art-word">a little<br />ripple</span>
          </div>
          <div class="project-meta">
            <div><h3>A little ripple</h3><p>Motion, with intention</p></div>
            <span class="project-arrow" aria-hidden="true">↗</span>
          </div>
        </article>

        <article class="project-card">
          <div class="project-art project-art-03">
            <span class="project-number">03</span>
            <div class="grain-grid"></div>
            <div class="blob-shape"></div>
            <span class="project-art-word">made of<br />moments</span>
          </div>
          <div class="project-meta">
            <div><h3>Made of moments</h3><p>A study in contrast</p></div>
            <span class="project-arrow" aria-hidden="true">↗</span>
          </div>
        </article>
      </div>
    </section>

    <section class="about-section" id="about">
      <div class="wrap about-inner">
        <p class="section-kicker">03 / A NOTE ON THE DETAILS</p>
        <div class="about-content">
          <h2>Small details<br />can change the <em>whole mood.</em></h2>
          <div class="about-copy">
            <p>
              This SvelteKit interpretation turns the light and dark theme change into a
              click-originating ink reveal. A WebGL2 fluid mask reveals the new page through
              the moving edge, with a 2D canvas fallback and reduced-motion support.
            </p>
            <p>
              Made to be played with: adjust the spread, switch off the textured edge, or let
              the themes drift back and forth on their own.
            </p>
            <button class="text-button" type="button" onclick={() => (showPanel = true)}>
              Open the controls <span aria-hidden="true">↗</span>
            </button>
          </div>
        </div>
      </div>
    </section>
  </main>

  <footer class="footer wrap">
    <a class="wordmark footer-mark" href="#home">
      <span class="wordmark-mark" aria-hidden="true"></span>
      <span>INK<span class="wordmark-light">BLEED</span></span>
    </a>
    <p>A little experiment in changing the atmosphere.</p>
    <span class="footer-credit">Inspired by Codemure's Ink Bleed concept</span>
    <a class="back-to-top" href="#home">BACK TO TOP ↑</a>
  </footer>
</div>

<div class="sr-only" aria-live="polite">{announcement}</div>

{#if showPanel}
  <button
    class="panel-backdrop"
    type="button"
    aria-label="Close transition settings"
    onclick={() => (showPanel = false)}
  ></button>
  <aside class="settings-panel" aria-labelledby="panel-title">
    <div class="panel-heading">
      <div>
        <p class="section-kicker">THE PLAYGROUND</p>
        <h2 id="panel-title">Transition settings</h2>
      </div>
      <button
        class="panel-close"
        type="button"
        aria-label="Close settings"
        onclick={() => (showPanel = false)}
      >×</button>
    </div>

    <div class="setting-row range-setting">
      <div class="setting-label">
        <label for="duration">Spread duration</label>
        <output for="duration">{(duration / 1000).toFixed(2)}s</output>
      </div>
      <input
        id="duration"
        type="range"
        min="450"
        max="1600"
        step="50"
        value={duration}
        oninput={(event) => setDuration(event.currentTarget.value)}
      />
      <div class="range-labels"><span>Quick</span><span>Slow bloom</span></div>
    </div>

    <div class="setting-row">
      <div class="setting-copy">
        <label for="texture">Textured edge</label>
        <span>Add a soft, organic ripple to the reveal.</span>
      </div>
      <input
        id="texture"
        class="switch-input"
        type="checkbox"
        checked={texture}
        onchange={(event) => setTexture(event.currentTarget.checked)}
      />
    </div>

    <div class="setting-row">
      <div class="setting-copy">
        <label for="automatic">Automatic mode</label>
        <span>Switch between themes every few seconds.</span>
      </div>
      <input
        id="automatic"
        class="switch-input"
        type="checkbox"
        checked={automatic}
        onchange={(event) => setAutomatic(event.currentTarget.checked)}
      />
    </div>

    <div class="panel-actions">
      <button
        class="pill-button panel-replay"
        type="button"
        disabled={transitioning}
        onclick={toggleTheme}
      >
        Replay the ink <span aria-hidden="true">↗</span>
      </button>
      <span>Shortcuts: <kbd>T</kbd> theme <kbd>D</kbd> controls <kbd>R</kbd> replay</span>
    </div>
  </aside>
{/if}
