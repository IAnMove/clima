<script lang="ts">
	import LinkGrid from '$lib/components/link-grid.svelte';
	import MunicipalitySearch from '$lib/components/municipality-search.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<div class="wrap stack">
	<div class="intro">
		<h1>{data.query ? `Resultados para «${data.query}»` : 'Buscar un municipio'}</h1>
		<div class="search"><MunicipalitySearch initialQuery={data.query} /></div>
		{#if data.query && !data.results.length}
			<p>
				{data.complete
					? 'Ningún municipio se llama así. Revisa el nombre o prueba con uno cercano.'
					: 'Ahora mismo solo podemos buscar entre las ciudades principales. Vuelve a probar en unos minutos.'}
			</p>
		{/if}
		<p>
			También puedes <a href="/#comunidades">buscarlo por comunidad y provincia</a>.
		</p>
	</div>

	{#if data.results.length}
		<section aria-label="Municipios encontrados">
			<LinkGrid items={data.results} />
		</section>
	{/if}
</div>

<style>
	.intro {
		display: grid;
		gap: 1rem;
		max-width: 34rem;
		padding-top: 1.5rem;
	}

	h1 {
		font-size: var(--step-3);
		overflow-wrap: anywhere;
	}

	.search {
		position: relative;
		z-index: 1;
	}
</style>
