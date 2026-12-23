<script lang="ts">
	import Icon from '$lib/components/icon.svelte';
	import WeatherIcon from '$lib/components/weather-icon.svelte';
	import WindArrow from '$lib/components/wind-arrow.svelte';
	import type { DailyWeather, DayPeriod } from '$lib/domain/weather';
	import { formatDay, pad2, relativeDayName } from '$lib/utils/time';
	import {
		formatInteger,
		formatKmh,
		formatPercent,
		formatTemp,
		skyLabel,
		temperatureColor,
		uvLevel,
		windName
	} from '$lib/weather/format';

	let { daily, today }: { daily: DailyWeather[]; today: string } = $props();

	const range = $derived.by(() => {
		const lows = daily
			.map((day) => day.minTemperatureC)
			.filter((value): value is number => value !== null);
		const highs = daily
			.map((day) => day.maxTemperatureC)
			.filter((value): value is number => value !== null);
		if (!lows.length || !highs.length) {
			return null;
		}
		const low = Math.min(...lows);
		return { low, span: Math.max(1, Math.max(...highs) - low) };
	});

	/** Posición y color de la barra dentro del recorrido térmico de toda la semana. */
	function barStyle(day: DailyWeather): string | null {
		if (!range || day.minTemperatureC === null || day.maxTemperatureC === null) {
			return null;
		}
		const left = ((day.minTemperatureC - range.low) / range.span) * 100;
		const right = 100 - ((day.maxTemperatureC - range.low) / range.span) * 100;
		return [
			`left:${left.toFixed(1)}%`,
			`right:${right.toFixed(1)}%`,
			`background:linear-gradient(90deg in oklab,${temperatureColor(day.minTemperatureC)},${temperatureColor(day.maxTemperatureC)})`
		].join(';');
	}

	function periodName(period: DayPeriod): string {
		const names: Record<string, string> = {
			'0-6': 'Madrugada',
			'6-12': 'Mañana',
			'12-18': 'Tarde',
			'18-24': 'Noche',
			'0-12': 'Hasta mediodía',
			'12-24': 'Desde mediodía'
		};
		return names[`${period.startHour}-${period.endHour}`] ?? 'Tramo';
	}

	function hasDetail(day: DailyWeather): boolean {
		return day.periods.length > 0;
	}
</script>

{#snippet row(day: DailyWeather)}
	{@const style = barStyle(day)}
	<span class="name">
		<strong>{relativeDayName(day.isoDate, today)}</strong>
		<span class="muted small">{formatDay(day.isoDate, { day: 'numeric', month: 'short' })}</span>
	</span>
	<span class="sky">
		<WeatherIcon condition={day.condition} size={34} />
		<span class="sky-text">{skyLabel(day.description, day.condition)}</span>
	</span>
	<span class="facts num">
		<span class="rain" class:dry={!day.precipitationProbabilityPercent}>
			<Icon name="drop" size={15} />
			<span class="sr-only">Lluvia</span>
			{formatPercent(day.precipitationProbabilityPercent)}
		</span>
		<span>
			<Icon name="wind" size={15} />
			<span class="sr-only">Viento</span>
			{formatKmh(day.windKmh)}
		</span>
		{#if day.uvMax !== null}
			<span>UV {day.uvMax}<span class="sr-only"> ({uvLevel(day.uvMax).label.toLowerCase()})</span></span>
		{/if}
	</span>
	<span class="temps num">
		<span class="low"><span class="sr-only">Mínima </span>{formatTemp(day.minTemperatureC)}</span>
		<span class="track" aria-hidden="true">
			{#if style}<span class="fill" {style}></span>{/if}
		</span>
		<span class="high"><span class="sr-only">Máxima </span>{formatTemp(day.maxTemperatureC)}</span>
	</span>
{/snippet}

<section aria-labelledby="semana">
	<div class="section-head">
		<h2 id="semana">Los próximos {daily.length === 7 ? 'siete' : daily.length} días</h2>
	</div>
	<ol>
		{#each daily as day (day.isoDate)}
			<li>
				{#if hasDetail(day)}
					<details>
						<summary>
							{@render row(day)}
							<span class="chevron"><Icon name="chevron" /></span>
						</summary>
						<div class="extra">
							<ul>
								{#each day.periods as period (period.startHour)}
									<li>
										<p>
											<strong>{periodName(period)}</strong>
											<span class="muted small num">
												{pad2(period.startHour)}–{pad2(period.endHour)} h
											</span>
										</p>
										<p class="period-sky">
											<WeatherIcon
												condition={period.condition}
												night={period.startHour >= 18 || period.endHour <= 6}
												size={28}
											/>
											{skyLabel(period.description, period.condition)}
										</p>
										<p class="small num">
											{#if period.temperatureC !== null}
												{formatTemp(period.temperatureC)} a las {period.endHour} h ·
											{/if}
											Lluvia {formatPercent(period.precipitationProbabilityPercent)} · Viento
											{formatKmh(period.windKmh)}
											<WindArrow direction={period.windDirection} size={15} />{#if period.gustKmh}, rachas
												de {formatKmh(period.gustKmh)}{/if}
										</p>
									</li>
								{/each}
							</ul>
							<p class="small muted num">
								{#if day.minFeelsLikeC !== null && day.maxFeelsLikeC !== null}
									Sensación térmica entre {formatTemp(day.minFeelsLikeC)} y {formatTemp(
										day.maxFeelsLikeC
									)}.
								{/if}
								{#if day.minHumidityPercent !== null && day.maxHumidityPercent !== null}
									Humedad entre {formatPercent(day.minHumidityPercent)} y {formatPercent(
										day.maxHumidityPercent
									)}.
								{/if}
								{#if day.gustKmh}Rachas de hasta {formatKmh(day.gustKmh)}.{/if}
								{#if windName(day.windDirection)}Viento dominante del {windName(day.windDirection)}.{/if}
								{#if day.snowLevelM !== null}Cota de nieve: {formatInteger(day.snowLevelM)} m.{/if}
							</p>
						</div>
					</details>
				{:else}
					<div class="plain">
						{@render row(day)}
						<span class="chevron"></span>
					</div>
				{/if}
			</li>
		{/each}
	</ol>
</section>

<style>
	ol > li {
		border-top: 1px solid var(--line);
	}

	ol > li:last-child {
		border-bottom: 1px solid var(--line);
	}

	summary,
	.plain {
		display: grid;
		grid-template-columns: minmax(0, 1fr) auto 20px;
		grid-template-areas:
			'name sky chevron'
			'facts temps chevron';
		align-items: center;
		gap: 0.3rem 0.75rem;
		padding: 0.8rem 0;
	}

	summary {
		cursor: pointer;
		list-style: none;
	}

	summary::-webkit-details-marker {
		display: none;
	}

	summary:hover .chevron {
		color: var(--accent);
	}

	.name {
		grid-area: name;
	}

	.name strong {
		margin-right: 0.35rem;
	}

	.sky {
		grid-area: sky;
		display: flex;
		align-items: center;
		justify-content: flex-end;
		gap: 0.6rem;
		line-height: 1.25;
	}

	.sky-text {
		order: -1;
		font-size: var(--step-small);
		text-align: right;
	}

	.facts {
		grid-area: facts;
		display: flex;
		flex-wrap: wrap;
		gap: 0.1rem 0.8rem;
		color: var(--ink-2);
		font-size: var(--step-small);
	}

	.facts > span {
		display: inline-flex;
		align-items: center;
		gap: 0.25rem;
		white-space: nowrap;
	}

	.rain:not(.dry) {
		color: var(--ink);
		font-weight: 600;
	}

	.rain:not(.dry) :global(svg) {
		fill: var(--rain);
		stroke: var(--rain);
	}

	.temps {
		grid-area: temps;
		display: grid;
		grid-template-columns: 2.6rem clamp(56px, 20cqi, 150px) 2.6rem;
		align-items: center;
		font-weight: 650;
	}

	.low {
		color: var(--ink-2);
		text-align: right;
	}

	.track {
		position: relative;
		height: 6px;
		margin-inline: 0.5rem;
		border-radius: 3px;
		background: var(--surface-2);
	}

	.fill {
		position: absolute;
		inset-block: 0;
		min-width: 6px;
		border-radius: 3px;
	}

	.chevron {
		grid-area: chevron;
		color: var(--ink-2);
		transition: transform 0.2s;
	}

	details[open] .chevron {
		transform: rotate(180deg);
	}

	/* Depende del hueco y no de la pantalla: en escritorio la lista ocupa solo una columna. */
	section {
		container-type: inline-size;
	}

	@container (min-width: 620px) {
		summary,
		.plain {
			grid-template-columns: 6.5rem minmax(0, 1fr) auto minmax(9.5rem, 15rem) 20px;
			grid-template-areas: 'name sky facts temps chevron';
			gap: 0.9rem;
		}

		.name > * {
			display: block;
		}

		.sky {
			justify-content: flex-start;
		}

		.sky-text {
			order: 0;
			text-align: left;
		}

		.facts {
			display: grid;
			grid-template-columns: 3.8rem 5.2rem 2.8rem;
			gap: 0.5rem;
		}

		.temps {
			grid-template-columns: 2.6rem minmax(0, 1fr) 2.6rem;
		}
	}

	.extra {
		padding: 0.25rem 0 1.25rem;
	}

	.extra ul {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(min(100%, 14rem), 1fr));
		gap: 1px;
		overflow: hidden;
		margin-bottom: 0.75rem;
		border-radius: var(--radius-small);
	}

	.extra li {
		display: grid;
		align-content: start;
		gap: 0.35rem;
		padding: 0.8rem 0.9rem;
		background: var(--surface-2);
	}

	.period-sky {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		line-height: 1.25;
	}
</style>
