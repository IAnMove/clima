<script lang="ts">
	import { onMount } from 'svelte';
	import { invalidateAll } from '$app/navigation';
	import CityHero from '$lib/components/city/city-hero.svelte';
	import HighlightList from '$lib/components/city/highlight-list.svelte';
	import HourlyForecast from '$lib/components/city/hourly-forecast.svelte';
	import MetricGrid from '$lib/components/city/metric-grid.svelte';
	import WeeklyForecast from '$lib/components/city/weekly-forecast.svelte';
	import LinkGrid from '$lib/components/link-grid.svelte';
	import { savedPlaces } from '$lib/state/saved-places.svelte';
	import { formatInteger } from '$lib/weather/format';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const REFRESH_AFTER_MS = 20 * 60 * 1000;

	const view = $derived(data.view);
	const city = $derived(data.view.kind === 'city' ? data.view : null);
	const today = $derived(
		city?.report?.daily.find((day) => day.isoDate === city.today) ?? null
	);
	const summary = $derived.by(() => {
		const text = city?.summary;
		return text && (text.today || text.tomorrow || text.week) ? text : null;
	});

	const visitedCode = $derived(city?.code);
	$effect(() => {
		if (visitedCode && city) {
			savedPlaces.addRecent({
				code: city.code,
				name: city.name,
				province: city.province.name,
				path: city.path
			});
		}
	});

	// Una pestaña que vuelve a primer plano al cabo de un rato pide datos nuevos.
	onMount(() => {
		const refresh = (): void => {
			if (!document.hidden && city && Date.now() - city.loadedAt > REFRESH_AFTER_MS) {
				void invalidateAll();
			}
		};
		document.addEventListener('visibilitychange', refresh);
		return () => document.removeEventListener('visibilitychange', refresh);
	});

	function formatDistance(km: number | null): string {
		return km === null ? '' : `a ${km < 1 ? 'menos de 1' : formatInteger(km)} km`;
	}
</script>

{#if city}
	<CityHero view={city} photo={data.photo} photoPending={data.photoPending} />

	<div class="wrap stack">
		{#if city.highlights.length}
			<HighlightList highlights={city.highlights} />
		{/if}

		<!-- Dos columnas en escritorio. En pantallas menores se deshacen y `order` intercala. -->
		<div class="sheet">
			<div class="column">
				{#if city.report}
					<div class="hourly">
						{#if city.report.hourly.length}
							<HourlyForecast hourly={city.report.hourly} today={city.today} />
						{:else}
							<p class="muted">
								AEMET no ha publicado la previsión por horas de {city.name}. La diaria sí está
								disponible.
							</p>
						{/if}
					</div>

					<div class="weekly">
						{#if city.report.daily.length}
							<WeeklyForecast daily={city.report.daily} today={city.today} />
						{:else}
							<p class="muted">AEMET no ha publicado la previsión a siete días de {city.name}.</p>
						{/if}
					</div>
				{/if}

				{#if summary}
					<section class="summary" aria-labelledby="resumen">
						<div class="section-head">
							<h2 id="resumen">Qué tiempo va a hacer en {city.name}</h2>
						</div>
						<div class="prose">
							{#if summary.today}<p>{summary.today}</p>{/if}
							{#if summary.tomorrow}<p>{summary.tomorrow}</p>{/if}
							{#if summary.week}<p>{summary.week}</p>{/if}
						</div>
					</section>
				{/if}
			</div>

			<div class="column">
				{#if city.report}
					<div class="metrics"><MetricGrid report={city.report} {today} /></div>
				{/if}

				<section class="facts" class:alone={!summary} aria-labelledby="ficha">
					<div class="section-head"><h2 id="ficha">Ficha del municipio</h2></div>
					<dl>
						<div><dt>Provincia</dt><dd><a href={city.province.path}>{city.province.name}</a></dd></div>
						<div><dt>Comunidad</dt><dd><a href={city.community.path}>{city.community.name}</a></dd></div>
						{#if city.altitudeM !== null}
							<div><dt>Altitud</dt><dd class="num">{formatInteger(city.altitudeM)} m</dd></div>
						{/if}
						{#if city.population}
							<div>
								<dt>Habitantes, según AEMET</dt>
								<dd class="num">{formatInteger(city.population)}</dd>
							</div>
						{/if}
						<div><dt>Código INE</dt><dd class="num">{city.code}</dd></div>
						<div>
							<dt>Fuente</dt>
							<dd><a href="https://www.aemet.es/es/eltiempo/prediccion/municipios" rel="external">AEMET</a></dd>
						</div>
					</dl>
				</section>

				{#if city.nearby.length}
					<section class="nearby" aria-labelledby="cercanos">
						<div class="section-head">
							<h2 id="cercanos">El tiempo cerca de {city.name}</h2>
							<p><a href={city.province.path}>Todos los municipios de {city.province.name}</a></p>
						</div>
						<ul class="link-grid">
							{#each city.nearby as item (item.code)}
								<li>
									<a href={item.path}>
										{item.name}
										<small class="num">
											{[
												item.province !== city.province.name ? item.province : null,
												formatDistance(item.distanceKm)
											]
												.filter(Boolean)
												.join(', ')}
										</small>
									</a>
								</li>
							{/each}
						</ul>
					</section>
				{/if}
			</div>
		</div>

		{#if city.homonyms.length}
			<section aria-labelledby="homonimos">
				<div class="section-head">
					<h2 id="homonimos">Otros municipios llamados {city.name}</h2>
				</div>
				<LinkGrid items={city.homonyms} />
			</section>
		{/if}
	</div>
{:else if view.kind === 'ambiguous'}
	<div class="wrap stack">
		<section class="ambiguous" aria-labelledby="varios">
			<h1 id="varios">Hay varios municipios llamados {view.name}</h1>
			<p>Elige el que buscas por su provincia.</p>
			<LinkGrid items={view.candidates} />
		</section>
	</div>
{/if}

<style>
	.sheet {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 2.25rem;
	}

	.column {
		display: contents;
	}

	.column > * {
		min-width: 0;
	}

	.hourly {
		order: 1;
	}

	.metrics {
		order: 2;
	}

	.weekly {
		order: 3;
	}

	.summary {
		order: 4;
	}

	.facts {
		order: 5;
	}

	.nearby {
		order: 6;
	}

	/* Tableta: resumen y ficha, uno al lado del otro. */
	@media (min-width: 760px) and (max-width: 1023px) {
		.sheet {
			grid-template-columns: minmax(0, 1.35fr) minmax(0, 1fr);
			gap: 2.75rem 2.5rem;
		}

		.hourly,
		.metrics,
		.weekly,
		.nearby {
			grid-column: 1 / -1;
		}

		/* Sin resumen, la ficha no deja media fila vacía. */
		.facts.alone {
			grid-column: 1 / -1;
		}
	}

	@media (min-width: 1024px) {
		.sheet {
			grid-template-columns: minmax(0, 1.75fr) minmax(0, 1fr);
			align-items: start;
			gap: clamp(2rem, 3vw, 3rem);
		}

		.column {
			display: grid;
			gap: 2.75rem;
			min-width: 0;
		}
	}

	.prose {
		font-size: 1.0625rem;
	}

	dl > div {
		display: flex;
		justify-content: space-between;
		gap: 1rem;
		padding: 0.55rem 0;
		border-bottom: 1px solid var(--line);
	}

	dt {
		color: var(--ink-2);
	}

	dd {
		font-weight: 600;
		text-align: right;
	}

	.ambiguous {
		display: grid;
		gap: 1rem;
		padding-top: 1.5rem;
	}

	h1 {
		font-size: var(--step-3);
	}
</style>
