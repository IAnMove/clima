<script lang="ts">
	import Icon, { type IconName } from '$lib/components/icon.svelte';
	import type { WeatherHighlight } from '$lib/weather/highlights';

	let { highlights }: { highlights: WeatherHighlight[] } = $props();

	const ICONS: Record<WeatherHighlight['id'], IconName> = {
		storm: 'alert',
		rain: 'drop',
		snow: 'snow',
		wind: 'wind',
		heat: 'thermometer',
		cold: 'thermometer',
		uv: 'uv'
	};
</script>

<section aria-labelledby="destacado">
	<h2 id="destacado" class="sr-only">A tener en cuenta</h2>
	<ul>
		{#each highlights as item (item.id)}
			<li class:severe={item.level === 'severe'}>
				<Icon name={ICONS[item.id]} size={24} />
				<div>
					<h3>{item.title}</h3>
					<p>{item.detail}</p>
				</div>
			</li>
		{/each}
	</ul>
	<p class="muted small">
		Lo destacamos a partir de la previsión; no es un aviso oficial.
		<a href="https://www.aemet.es/es/eltiempo/prediccion/avisos" rel="external">Consulta los avisos de AEMET</a>
	</p>
</section>

<style>
	ul {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(min(100%, 19rem), 1fr));
		gap: 0.75rem;
	}

	li {
		display: flex;
		gap: 0.85rem;
		padding: 0.9rem 1.1rem;
		border-radius: var(--radius);
		background: var(--notice-bg);
		color: var(--notice-ink);
	}

	li.severe {
		background: var(--severe-bg);
		color: var(--severe-ink);
	}

	h3 {
		font-size: 1rem;
		letter-spacing: 0;
		line-height: 1.5;
	}

	li p {
		font-size: var(--step-small);
	}

	section > p {
		margin-top: 0.6rem;
	}
</style>
