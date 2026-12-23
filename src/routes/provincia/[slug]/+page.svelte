<script lang="ts">
	import DirectoryHead from '$lib/components/directory-head.svelte';
	import LinkGrid from '$lib/components/link-grid.svelte';
	import { formatInteger } from '$lib/weather/format';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	// En las comunidades de una sola provincia, el título se distingue del de la comunidad.
	const title = $derived(
		data.siblings.length || data.isAutonomousCity
			? `El tiempo en ${data.inSentence}`
			: `El tiempo en los municipios ${data.community.ofName}`
	);
</script>

<div class="wrap stack">
	<DirectoryHead crumbs={data.crumbs} {title}>
		{#if data.isAutonomousCity}
			<p>{data.community.climate}</p>
			{#if data.capital}
				<p><a href={data.capital.path}>Ver la previsión completa de {data.name}</a></p>
			{/if}
		{:else}
			<p>
				{#if data.complete}
					Previsión de AEMET para sus {formatInteger(data.total)} municipios,
				{:else}
					Previsión de AEMET para sus municipios,
				{/if}
				por horas y a siete días.
				{#if data.capital}
					La capital es <a href={data.capital.path}>{data.capital.name}</a>.
				{/if}
			</p>
			<p>
				{data.siblings.length ? `Forma parte ${data.community.ofName}.` : ''}
				{data.community.climate}
			</p>
		{/if}
	</DirectoryHead>

	{#if data.featured.length > 1}
		<section aria-labelledby="destacados">
			<div class="section-head"><h2 id="destacados">Capital y municipios principales</h2></div>
			<LinkGrid items={data.featured} showProvince={false} />
		</section>
	{/if}

	{#if !data.complete}
		<p class="notice">
			AEMET no nos está dando ahora mismo el listado completo de municipios. Mientras tanto puedes
			entrar en los principales; el resto volverá a aparecer en unos minutos.
		</p>
	{:else if data.total > data.featured.length}
		<section aria-labelledby="todos">
			<div class="section-head">
				<h2 id="todos">Todos los municipios, de la A a la Z</h2>
			</div>
			{#if data.groups.length > 4}
				<nav class="letters" aria-label="Ir a una letra">
					{#each data.groups as group (group.letter)}
						<a href="#letra-{group.letter}">{group.letter}</a>
					{/each}
				</nav>
			{/if}
			{#each data.groups as group (group.letter)}
				<div class="group">
					<h3 id="letra-{group.letter}">{group.letter}</h3>
					<LinkGrid items={group.items} showProvince={false} />
				</div>
			{/each}
		</section>
	{/if}

	{#if data.siblings.length}
		<section aria-labelledby="hermanas">
			<div class="section-head">
				<h2 id="hermanas">Otras provincias {data.community.ofName}</h2>
				<p><a href={data.community.path}>Ver toda la comunidad</a></p>
			</div>
			<LinkGrid items={data.siblings} />
		</section>
	{/if}
</div>

<style>
	.notice {
		max-width: 68ch;
		padding: 1rem 1.2rem;
		border-radius: var(--radius);
		background: var(--notice-bg);
		color: var(--notice-ink);
	}

	.letters {
		display: flex;
		flex-wrap: wrap;
		gap: 0.25rem;
		margin-bottom: 1rem;
	}

	.letters a {
		display: grid;
		place-items: center;
		min-width: 44px;
		min-height: 44px;
		border-radius: var(--radius-small);
		background: var(--surface-2);
		color: var(--ink);
		font-weight: 600;
		text-decoration: none;
	}

	.letters a:hover {
		background: var(--accent-soft);
	}

	.group {
		display: grid;
		grid-template-columns: 3rem 1fr;
		padding-top: 1.25rem;
	}

	.group h3 {
		padding-top: 0.55rem;
		color: var(--ink-2);
	}

	@media (max-width: 520px) {
		.group {
			grid-template-columns: 2rem 1fr;
		}
	}
</style>
