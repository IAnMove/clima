<script lang="ts">
	import { page } from '$app/state';
	import LinkGrid from '$lib/components/link-grid.svelte';
	import MunicipalitySearch from '$lib/components/municipality-search.svelte';

	const suggestions = $derived(page.error?.suggestions ?? []);
</script>

<div class="wrap stack">
	<section class="intro">
		<h1>{page.status === 404 ? 'No lo encontramos' : 'No disponible ahora mismo'}</h1>
		<p>{page.error?.message}</p>
		<div class="search"><MunicipalitySearch /></div>
		<p><a href="/">Ir a la portada</a></p>
	</section>

	{#if suggestions.length}
		<section aria-labelledby="parecidos">
			<div class="section-head"><h2 id="parecidos">Quizá buscabas</h2></div>
			<LinkGrid items={suggestions} />
		</section>
	{/if}
</div>

<style>
	.intro {
		display: grid;
		gap: 1rem;
		max-width: 34rem;
		padding-top: 2rem;
	}

	h1 {
		font-size: var(--step-3);
	}

	.search {
		position: relative;
		z-index: 1;
	}
</style>
