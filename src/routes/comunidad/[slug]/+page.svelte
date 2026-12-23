<script lang="ts">
	import DirectoryHead from '$lib/components/directory-head.svelte';
	import LinkGrid from '$lib/components/link-grid.svelte';
	import { formatInteger } from '$lib/weather/format';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<DirectoryHead crumbs={data.crumbs} title="El tiempo en {data.inSentence}" scene={data.scene}>
	<p>{data.climate}</p>
	<p>
		Elige una provincia o entra directamente en un municipio para ver la previsión de AEMET por
		horas y a siete días.
	</p>
</DirectoryHead>

<div class="wrap stack">
	<section aria-labelledby="provincias">
		<div class="section-head">
			<h2 id="provincias">
				{data.provinces.length === 1 ? 'Todos los municipios' : `Provincias ${data.ofName}`}
			</h2>
		</div>
		<ul class="provinces">
			{#each data.provinces as province (province.path)}
				<li>
					<h3><a href={province.path}>{province.name}</a></h3>
					{#if province.municipalityCount && province.municipalityCount > 1}
						<p class="muted small">{formatInteger(province.municipalityCount)} municipios</p>
					{/if}
					<p>
						{#each province.highlights as item, index (item.path)}
							{index > 0 ? ' · ' : ''}<a href={item.path}>{item.name}</a>
						{/each}
					</p>
				</li>
			{/each}
		</ul>
	</section>

	{#if data.municipalities.length > 1}
		<section aria-labelledby="municipios">
			<div class="section-head"><h2 id="municipios">Municipios principales</h2></div>
			<LinkGrid items={data.municipalities} />
		</section>
	{/if}

	<section aria-labelledby="otras">
		<div class="section-head"><h2 id="otras">Otras comunidades</h2></div>
		<LinkGrid items={data.others} />
	</section>
</div>

<style>
	.provinces {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(min(100%, max(16rem, (100% - 6.1rem) / 4)), 1fr));
		gap: 1.5rem 2rem;
	}

	.provinces > li {
		display: grid;
		align-content: start;
		gap: 0.2rem;
		padding-top: 0.9rem;
		border-top: 2px solid var(--line);
	}

	.provinces p a {
		display: inline-block;
		padding-block: 0.25rem;
	}
</style>
