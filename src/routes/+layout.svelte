<script lang="ts">
	import '../app.css';
	import { onMount } from 'svelte';
	import { navigating, page } from '$app/state';
	import favicon from '$lib/assets/favicon.svg';
	import SiteFooter from '$lib/components/site-footer.svelte';
	import SiteHeader from '$lib/components/site-header.svelte';
	import { SITE_NAME, absoluteUrl, jsonLdScript } from '$lib/seo';
	import { savedPlaces } from '$lib/state/saved-places.svelte';
	import { viewMode } from '$lib/state/view-mode.svelte';
	import faviconIco from '../../assets/clima.ico';

	let { children } = $props();

	const seo = $derived(page.error ? null : (page.data.seo ?? null));
	const canonical = $derived(seo ? absoluteUrl(seo.canonicalPath) : null);

	onMount(() => {
		const disconnectPlaces = savedPlaces.connect();
		const disconnectViewMode = viewMode.connect();
		return () => {
			disconnectPlaces();
			disconnectViewMode();
		};
	});
</script>

<svelte:head>
	<link rel="icon" href={faviconIco} sizes="32x32" />
	<link rel="icon" href={favicon} type="image/svg+xml" />
	{#if seo && canonical}
		<title>{seo.title}</title>
		<meta name="description" content={seo.description} />
		<meta name="robots" content={seo.robots} />
		<link rel="canonical" href={canonical} />
		<link rel="alternate" hreflang="es-ES" href={canonical} />
		<link rel="alternate" hreflang="x-default" href={canonical} />
		<meta property="og:type" content="website" />
		<meta property="og:site_name" content={SITE_NAME} />
		<meta property="og:locale" content="es_ES" />
		<meta property="og:title" content={seo.title} />
		<meta property="og:description" content={seo.description} />
		<meta property="og:url" content={canonical} />
		<meta name="twitter:card" content="summary" />
		{#if seo.jsonLd.length}
			{@html jsonLdScript(seo.jsonLd)}
		{/if}
	{:else}
		<title>
			{page.status === 404 ? 'Página no encontrada' : 'No disponible ahora mismo'} | clima.iaen.es
		</title>
		<meta name="robots" content="noindex,follow" />
	{/if}
</svelte:head>

<a class="skip" href="#contenido">Saltar al contenido</a>

{#if navigating.to}
	<div class="progress" role="status"><span class="sr-only">Cargando…</span></div>
{/if}

<SiteHeader />
<main id="contenido" tabindex="-1">
	{@render children()}
</main>
<SiteFooter />

<style>
	main {
		min-height: 70vh;
	}

	.skip {
		position: fixed;
		top: 0.5rem;
		left: 0.5rem;
		z-index: 40;
		padding: 0.75rem 1.1rem;
		border-radius: var(--radius-small);
		background: var(--accent);
		color: var(--on-accent);
		font-weight: 650;
		text-decoration: none;
		transform: translateY(-200%);
	}

	.skip:focus {
		transform: none;
	}

	.progress {
		position: fixed;
		inset: 0 0 auto;
		z-index: 30;
		height: 3px;
		overflow: hidden;
	}

	/* El retardo evita el parpadeo cuando la página llega enseguida. */
	.progress::before {
		content: '';
		position: absolute;
		inset: 0;
		background: var(--accent);
		transform-origin: left;
		animation: advance 6s 150ms cubic-bezier(0.1, 0.7, 0.2, 1) both;
	}

	@keyframes advance {
		from {
			transform: scaleX(0);
		}
		to {
			transform: scaleX(0.92);
		}
	}
</style>
