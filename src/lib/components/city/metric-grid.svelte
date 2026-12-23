<script lang="ts">
	import Icon, { type IconName } from '$lib/components/icon.svelte';
	import WindArrow from '$lib/components/wind-arrow.svelte';
	import type { DailyWeather, WeatherReport } from '$lib/domain/weather';
	import {
		formatInteger,
		formatKmh,
		formatMm,
		formatPercent,
		maxOf,
		sumHours,
		uvLevel,
		windName
	} from '$lib/weather/format';

	let { report, today }: { report: WeatherReport; today: DailyWeather | null } = $props();

	const next24 = $derived(report.hourly.slice(0, 24));
	const current = $derived(report.current);

	const rainChance = $derived(
		maxOf(next24, (hour) => hour.precipitationProbabilityPercent) ??
			today?.precipitationProbabilityPercent ??
			null
	);
	const rainTotal = $derived(sumHours(next24, 'precipitationMm'));

	const wind = $derived({
		speed: current?.windKmh ?? today?.windKmh ?? null,
		direction: current?.windKmh != null ? current.windDirection : (today?.windDirection ?? null),
		gust: maxOf(next24, (hour) => hour.gustKmh) ?? today?.gustKmh ?? null
	});
	const windText = $derived(
		wind.direction === 'C' || wind.speed === 0 ? 'En calma' : windName(wind.direction)
	);

	const uv = $derived(today?.uvMax ?? null);
	const uvInfo = $derived(uv !== null ? uvLevel(uv) : null);

	const upcomingDays = $derived(report.daily.slice(0, 2));
	/** La cota solo interesa si hay opciones de precipitación. */
	const snowLevel = $derived(
		upcomingDays
			.filter(
				(day) =>
					day.condition === 'snow' ||
					(day.precipitationProbabilityPercent !== null && day.precipitationProbabilityPercent >= 20)
			)
			.reduce<number | null>(
				(lowest, day) =>
					day.snowLevelM === null ? lowest : Math.min(lowest ?? Infinity, day.snowLevelM),
				null
			)
	);
</script>

{#snippet term(icon: IconName, label: string)}
	<dt><Icon name={icon} size={18} /> {label}</dt>
{/snippet}

<section aria-labelledby="indicadores">
	<h2 id="indicadores" class="sr-only">Indicadores de hoy</h2>
	<dl>
		<div>
			{@render term('drop', 'Lluvia')}
			<dd class="value num">{formatPercent(rainChance)}</dd>
			<dd class="note">
				{rainTotal === null
					? 'Probabilidad en las próximas 24 h'
					: rainTotal > 0
						? `${formatMm(rainTotal)} en las próximas 24 h`
						: 'Sin acumulación en las próximas 24 h'}
			</dd>
		</div>

		<div>
			{@render term('wind', 'Viento')}
			<dd class="value num">
				{formatKmh(wind.speed)}
				<WindArrow direction={wind.direction} size={24} />
			</dd>
			<dd class="note">
				{windText === null ? 'Sin dirección' : windText === 'En calma' ? windText : `Del ${windText}`}{wind.gust
					? `, rachas de ${formatKmh(wind.gust)}`
					: ''}
			</dd>
		</div>

		<div>
			{@render term('humidity', 'Humedad')}
			<dd class="value num">
				{formatPercent(current?.humidityPercent ?? today?.maxHumidityPercent)}
			</dd>
			{#if today?.minHumidityPercent != null && today.maxHumidityPercent !== null}
				<dd class="note">
					Entre {formatPercent(today.minHumidityPercent)} y {formatPercent(today.maxHumidityPercent)}
					en el día
				</dd>
			{/if}
		</div>

		{#if uv !== null && uvInfo}
			<div>
				{@render term('uv', 'Índice UV máximo')}
				<dd class="value num">{uv} <span class="level">{uvInfo.label.toLowerCase()}</span></dd>
				<dd class="note">
					<span class="scale" aria-hidden="true">
						{#each [1, 2, 3, 4, 5] as step (step)}
							<i class:on={step <= uvInfo.step} data-step={step}></i>
						{/each}
					</span>
					{uvInfo.advice}
				</dd>
			</div>
		{/if}

		{#if snowLevel !== null}
			<div>
				{@render term('snow', 'Cota de nieve')}
				<dd class="value num">{formatInteger(snowLevel)} m</dd>
				<dd class="note">La más baja entre hoy y mañana</dd>
			</div>
		{/if}

		{#if today?.sunrise && today.sunset}
			<div>
				{@render term('clock', 'Sol')}
				<dd class="value num">{today.sunrise}</dd>
				<dd class="note">Se pone a las {today.sunset}</dd>
			</div>
		{/if}
	</dl>
</section>

<style>
	/* Las líneas entre celdas son el fondo del contenedor, visto por huecos de 1px. */
	dl {
		display: flex;
		flex-wrap: wrap;
		gap: 1px;
		overflow: hidden;
		border: 1px solid var(--line);
		border-radius: var(--radius);
		background: var(--line);
	}

	dl > div {
		/* Dos por fila en el móvil y en la columna lateral; tres o más cuando hay sitio. */
		flex: 1 1 calc(50% - 1px);
		min-width: 0;
		padding: 0.9rem 1rem 1rem;
		background: var(--surface);
	}

	@media (min-width: 640px) and (max-width: 1023px) {
		dl > div {
			flex-basis: calc(33% - 1px);
			padding: 1rem 1.1rem 1.1rem;
		}
	}

	dt {
		display: flex;
		align-items: center;
		gap: 0.4rem;
		color: var(--ink-2);
		font-size: var(--step-small);
	}

	.value {
		margin-top: 0.35rem;
		font-size: 1.6rem;
		font-weight: 650;
		letter-spacing: -0.02em;
		line-height: 1.2;
	}

	.level {
		font-size: 1rem;
		letter-spacing: 0;
	}

	.note {
		margin-top: 0.25rem;
		color: var(--ink-2);
		font-size: var(--step-small);
		line-height: 1.4;
	}

	.scale {
		display: flex;
		gap: 2px;
		margin: 0.35rem 0 0.4rem;
	}

	.scale i {
		flex: 1;
		height: 6px;
		border-radius: 3px;
		background: var(--surface-2);
	}

	/* Colores de la escala de la OMS; el nivel va siempre escrito al lado. */
	.scale .on[data-step='1'] {
		background: #3f9b45;
	}

	.scale .on[data-step='2'] {
		background: #e0b400;
	}

	.scale .on[data-step='3'] {
		background: #ea7a17;
	}

	.scale .on[data-step='4'] {
		background: #d3332f;
	}

	.scale .on[data-step='5'] {
		background: #9457c4;
	}
</style>
