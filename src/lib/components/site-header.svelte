<script lang="ts">
	import { page } from '$app/state';
	import Icon from './icon.svelte';
	import MunicipalitySearch from './municipality-search.svelte';

	let searchOpen = $state(false);
	let panel = $state<HTMLDivElement | null>(null);
	let toggle = $state<HTMLAnchorElement | null>(null);

	// La portada y la página de resultados ya tienen el buscador en primer plano.
	const hasOwnSearch = $derived(page.route.id === '/' || page.route.id === '/buscar');

	function toggleSearch(event: MouseEvent): void {
		event.preventDefault();
		searchOpen = !searchOpen;
		if (searchOpen) {
			requestAnimationFrame(() => panel?.querySelector('input')?.focus());
		}
	}

	function onkeydown(event: KeyboardEvent): void {
		if (event.key === 'Escape' && searchOpen) {
			searchOpen = false;
			toggle?.focus();
		}
	}
</script>

<svelte:window {onkeydown} />

<header>
	<div class="wrap bar">
		<a class="brand" href="/">
			<svg width="26" height="26" viewBox="0 0 64 64" aria-hidden="true">
				<rect width="64" height="64" rx="15" fill="#1c62ad" />
				<circle cx="41" cy="22" r="10" fill="#ffd982" />
				<path
					d="M0 47c10-9 19-10 29-4s22 5 35-6v12a15 15 0 0 1-15 15H15A15 15 0 0 1 0 49z"
					fill="#fff"
				/>
			</svg>
			<span>clima<span class="muted">.iaen.es</span></span>
		</a>

		{#if !hasOwnSearch}
			<div class="search" class:open={searchOpen} bind:this={panel}>
				<MunicipalitySearch onNavigate={() => (searchOpen = false)} />
			</div>
		{/if}

		<nav aria-label="Principal">
			<a class="link" href="/#comunidades">Provincias</a>
			{#if !hasOwnSearch}
				<a
					bind:this={toggle}
					class="toggle"
					href="/buscar"
					aria-expanded={searchOpen}
					aria-label={searchOpen ? 'Cerrar el buscador' : 'Buscar un municipio'}
					onclick={toggleSearch}
				>
					<Icon name={searchOpen ? 'close' : 'search'} size={22} />
				</a>
			{/if}
		</nav>
	</div>
</header>

<style>
	header {
		position: sticky;
		top: 0;
		z-index: 10;
		border-bottom: 1px solid var(--line);
		background: color-mix(in srgb, var(--page) 92%, transparent);
		-webkit-backdrop-filter: blur(12px);
		backdrop-filter: blur(12px);
	}

	.bar {
		display: flex;
		align-items: center;
		gap: 1rem;
		height: var(--header-height);
	}

	.brand {
		display: inline-flex;
		align-items: center;
		gap: 0.55rem;
		min-height: 44px;
		color: var(--ink);
		font-size: 1.05rem;
		font-weight: 700;
		letter-spacing: -0.01em;
		text-decoration: none;
	}

	.brand .muted {
		font-weight: 500;
	}

	.search {
		width: min(100%, 440px);
		margin-inline: auto;
	}

	nav {
		display: flex;
		align-items: center;
		gap: 0.25rem;
		margin-left: auto;
	}

	.link,
	.toggle {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		min-width: 44px;
		min-height: 44px;
		color: var(--ink);
		font-weight: 550;
		text-decoration: none;
	}

	.link:hover {
		color: var(--accent);
		text-decoration: underline;
	}

	.toggle {
		display: none;
	}

	@media (max-width: 719px) {
		.toggle {
			display: inline-flex;
		}

		.search {
			display: none;
		}

		.search.open {
			display: block;
			position: absolute;
			inset: 100% 0 auto;
			width: 100%;
			padding: 0.75rem clamp(1rem, 4vw, 2rem);
			border-bottom: 1px solid var(--line);
			background: var(--page);
		}
	}
</style>
