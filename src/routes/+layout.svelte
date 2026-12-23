<script>
  import '../app.css';

  let { children } = $props();
</script>

<svelte:head>
  <title>Ink Bleed — A softer way to switch themes</title>
  <meta
    name="description"
    content="An interactive SvelteKit demo exploring an organic ink-spread transition between light and dark themes."
  />
</svelte:head>

{@render children()}
