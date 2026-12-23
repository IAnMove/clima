<script lang="ts">
	import Icon from '$lib/components/icon.svelte';
	import WeatherIcon from '$lib/components/weather-icon.svelte';
	import WindArrow from '$lib/components/wind-arrow.svelte';
	import type { HourlyWeather } from '$lib/domain/weather';
	import { relativeDayName } from '$lib/utils/time';
	import {
		formatKmh,
		formatMm,
		formatPercent,
		formatTemp,
		skyLabel,
		windName
	} from '$lib/weather/format';

	let { hourly, today }: { hourly: HourlyWeather[]; today: string } = $props();

	const COLUMN = 64;
	const CURVE_HEIGHT = 96;
	/** Hueco sobre la curva para la cifra y margen bajo ella. */
	const CURVE_TOP = 34;
	const CURVE_BOTTOM = 10;
	/** Lluvia por hora que llena la barra. */
	const FULL_BAR_MM = 5;

	let selected = $state(0);
	let scroller = $state<HTMLDivElement | null>(null);

	// Al cambiar de municipio o renovarse los datos se vuelve a la primera hora.
	$effect.pre(() => {
		void hourly;
		selected = 0;
		scroller?.scrollTo({ left: 0 });
	});

	const current = $derived(hourly[selected] ?? hourly[0]);
	const days = $derived.by(() => {
		const result: Array<{ date: string; label: string; first: number }> = [];
		hourly.forEach((hour, index) => {
			const date = hour.isoTime.slice(0, 10);
			if (result.at(-1)?.date !== date) {
				result.push({ date, label: relativeDayName(date, today), first: index });
			}
		});
		return result;
	});
	const selectedDate = $derived(current?.isoTime.slice(0, 10));

	const curve = $derived.by(() => {
		const temperatures = hourly
			.map((hour) => hour.temperatureC)
			.filter((value): value is number => value !== null);
		if (temperatures.length < 2) {
			return null;
		}
		const low = Math.min(...temperatures);
		// Un recorrido mínimo de 6° evita que un día estable parezca una montaña rusa.
		const span = Math.max(6, Math.max(...temperatures) - low);
		const y = (value: number): number =>
			CURVE_TOP + (1 - (value - low) / span) * (CURVE_HEIGHT - CURVE_TOP - CURVE_BOTTOM);

		const points = hourly.flatMap((hour, index) =>
			hour.temperatureC === null
				? []
				: [{ x: index * COLUMN + COLUMN / 2, y: y(hour.temperatureC) }]
		);
		return { line: smoothPath(points), y };
	});

	/** Curva suave que pasa por todos los puntos sin inventar máximos entre horas. */
	function smoothPath(points: Array<{ x: number; y: number }>): string {
		return points
			.map((point, index) => {
				if (index === 0) {
					return `M${point.x} ${point.y.toFixed(1)}`;
				}
				const previous = points[index - 1];
				const middle = (previous.x + point.x) / 2;
				return `C${middle} ${previous.y.toFixed(1)} ${middle} ${point.y.toFixed(1)} ${point.x} ${point.y.toFixed(1)}`;
			})
			.join('');
	}

	function hourLabel(hour: HourlyWeather): string {
		return `${Number(hour.isoTime.slice(11, 13))} h`;
	}

	function accessibleLabel(hour: HourlyWeather): string {
		return [
			`${relativeDayName(hour.isoTime.slice(0, 10), today)} a las ${hour.isoTime.slice(11, 16)}`,
			formatTemp(hour.temperatureC),
			skyLabel(hour.description, hour.condition),
			hour.precipitationProbabilityPercent !== null
				? `lluvia ${formatPercent(hour.precipitationProbabilityPercent)}`
				: ''
		]
			.filter(Boolean)
			.join(', ');
	}

	function buttons(): NodeListOf<HTMLButtonElement> | undefined {
		return scroller?.querySelectorAll<HTMLButtonElement>('button[data-hour]');
	}

	function goToDay(index: number): void {
		selected = index;
		scroller?.scrollTo({ left: index * COLUMN, behavior: 'smooth' });
	}

	function scrollByPage(direction: 1 | -1): void {
		scroller?.scrollBy({ left: direction * scroller.clientWidth * 0.8, behavior: 'smooth' });
	}

	function onkeydown(event: KeyboardEvent): void {
		const target =
			event.key === 'ArrowRight'
				? selected + 1
				: event.key === 'ArrowLeft'
					? selected - 1
					: event.key === 'Home'
						? 0
						: event.key === 'End'
							? hourly.length - 1
							: null;
		if (target === null) {
			return;
		}
		event.preventDefault();
		selected = Math.min(hourly.length - 1, Math.max(0, target));
		buttons()?.[selected]?.focus();
	}
</script>

<section aria-labelledby="por-horas">
	<div class="section-head">
		<h2 id="por-horas">Por horas</h2>
		<div class="controls">
			{#each days as day (day.date)}
				<button
					type="button"
					class="day"
					aria-pressed={day.date === selectedDate}
					onclick={() => goToDay(day.first)}
				>
					{day.label}
				</button>
			{/each}
			<span class="pager">
				<button type="button" aria-label="Horas anteriores" onclick={() => scrollByPage(-1)}>
					<Icon name="left" />
				</button>
				<button type="button" aria-label="Horas siguientes" onclick={() => scrollByPage(1)}>
					<Icon name="right" />
				</button>
			</span>
		</div>
	</div>

	<div class="panel">
		<div class="scroller" bind:this={scroller}>
			{#if curve}
				<svg class="curve" width={hourly.length * COLUMN} height={CURVE_HEIGHT} aria-hidden="true">
					<path d={curve.line} />
				</svg>
			{/if}
			<ol style:width="{hourly.length * COLUMN}px">
				{#each hourly as hour, index (hour.isoTime)}
					{@const isDayStart = index > 0 && hour.isoTime.slice(11, 13) === '00'}
					<li class:day-start={isDayStart} style:width="{COLUMN}px">
						<button
							type="button"
							data-hour
							tabindex={index === selected ? 0 : -1}
							aria-pressed={index === selected}
							aria-label={accessibleLabel(hour)}
							onclick={() => (selected = index)}
							{onkeydown}
						>
							<span class="time num">{index === 0 ? 'Ahora' : hourLabel(hour)}</span>
							<WeatherIcon condition={hour.condition} night={hour.isNight} size={34} />
							<span class="plot" style:height="{CURVE_HEIGHT}px">
								{#if hour.temperatureC !== null && curve}
									<span class="temp num" style:top="{curve.y(hour.temperatureC) - 30}px">
										{formatTemp(hour.temperatureC)}
									</span>
									<span class="dot" style:top="{curve.y(hour.temperatureC)}px"></span>
								{:else}
									<span class="temp num">{formatTemp(hour.temperatureC)}</span>
								{/if}
							</span>
							<span class="bar">
								<i
									style:height="{hour.precipitationMm
										? Math.max(8, Math.min(100, (hour.precipitationMm / FULL_BAR_MM) * 100))
										: 0}%"
								></i>
							</span>
							<span class="chance num" class:dry={!hour.precipitationProbabilityPercent}>
								{formatPercent(hour.precipitationProbabilityPercent)}
							</span>
							<span class="amount num">
								{hour.precipitationMm ? formatMm(hour.precipitationMm) : ''}
							</span>
						</button>
					</li>
				{/each}
			</ol>
		</div>

		{#if current}
			<div class="detail" aria-live="polite">
				<p class="detail-title">
					<strong>
						{relativeDayName(current.isoTime.slice(0, 10), today)}, {current.isoTime.slice(11, 16)}
					</strong>
					{skyLabel(current.description, current.condition)}
				</p>
				<dl>
					<div><dt>Temperatura</dt><dd>{formatTemp(current.temperatureC)}</dd></div>
					<div><dt>Sensación</dt><dd>{formatTemp(current.feelsLikeC)}</dd></div>
					<div>
						<dt>Lluvia</dt>
						<dd>
							{formatPercent(
								current.precipitationProbabilityPercent
							)}{current.precipitationMm ? `, ${formatMm(current.precipitationMm)}` : ''}
						</dd>
					</div>
					{#if current.snowMm}
						<div><dt>Nieve</dt><dd>{formatMm(current.snowMm)}</dd></div>
					{/if}
					{#if current.stormProbabilityPercent}
						<div><dt>Tormenta</dt><dd>{formatPercent(current.stormProbabilityPercent)}</dd></div>
					{/if}
					<div>
						<dt>Viento</dt>
						<dd>
							{formatKmh(current.windKmh)}
							<WindArrow direction={current.windDirection} />
							{#if windName(current.windDirection)}
								<span class="sr-only">del {windName(current.windDirection)}</span>
							{/if}
						</dd>
					</div>
					<div><dt>Rachas</dt><dd>{formatKmh(current.gustKmh)}</dd></div>
					<div><dt>Humedad</dt><dd>{formatPercent(current.humidityPercent)}</dd></div>
				</dl>
			</div>
		{/if}
	</div>
</section>

<style>
	.controls {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.4rem;
	}

	.controls button {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		min-width: 44px;
		min-height: 44px;
		padding: 0 1rem;
		border: 1px solid var(--line);
		border-radius: 999px;
		background: var(--surface);
		font-weight: 600;
	}

	.controls button:hover {
		border-color: var(--accent);
	}

	.controls .day[aria-pressed='true'] {
		border-color: var(--accent);
		background: var(--accent);
		color: var(--on-accent);
	}

	.pager {
		display: none;
		gap: 0.4rem;
		margin-left: 0.5rem;
	}

	.pager button {
		padding: 0;
	}

	@media (hover: hover) and (min-width: 720px) {
		.pager {
			display: inline-flex;
		}
	}

	.panel {
		overflow: hidden;
		border: 1px solid var(--line);
		border-radius: var(--radius);
		background: var(--surface);
	}

	.scroller {
		position: relative;
		overflow-x: auto;
		overscroll-behavior-x: contain;
		scroll-snap-type: x proximity;
		scrollbar-width: thin;
		scrollbar-color: var(--line) transparent;
	}

	ol {
		display: flex;
	}

	li {
		position: relative;
		flex: none;
		scroll-snap-align: start;
	}

	li.day-start {
		border-left: 1px solid var(--line);
	}

	li button {
		display: grid;
		justify-items: center;
		width: 100%;
		padding: 0.75rem 0 0.85rem;
		border: 0;
		background: none;
	}

	li button:hover {
		background: color-mix(in srgb, var(--accent-soft) 45%, transparent);
	}

	li button[aria-pressed='true'] {
		background: var(--accent-soft);
	}

	li button:focus-visible {
		outline-offset: -3px;
	}

	.time {
		height: 1.4rem;
		margin-bottom: 0.35rem;
		color: var(--ink-2);
		font-size: var(--step-small);
		line-height: 1.4rem;
		white-space: nowrap;
	}

	/* Alineada con `.plot`: relleno (0.75rem) + hora (1.4 + 0.35rem) + icono (34px). */
	.curve {
		position: absolute;
		z-index: 1;
		top: calc(2.5rem + 34px);
		left: 0;
		pointer-events: none;
	}

	.curve path {
		fill: none;
		stroke: var(--temp-warm);
		stroke-width: 2;
		stroke-linecap: round;
	}

	.plot {
		position: relative;
		width: 100%;
	}

	.temp {
		position: absolute;
		left: 0;
		width: 100%;
		padding-left: 0.3em;
		font-size: 1.05rem;
		font-weight: 650;
		line-height: 1.3;
		text-align: center;
	}

	.dot {
		position: absolute;
		z-index: 2;
		left: 50%;
		width: 10px;
		height: 10px;
		margin: -5px 0 0 -5px;
		border: 2px solid var(--surface);
		border-radius: 50%;
		background: var(--temp-warm);
		opacity: 0;
	}

	[aria-pressed='true'] .dot {
		opacity: 1;
	}

	.bar {
		display: flex;
		align-items: flex-end;
		width: 22px;
		height: 32px;
		border-bottom: 1px solid var(--line);
	}

	.bar i {
		width: 100%;
		border-radius: 4px 4px 0 0;
		background: var(--rain);
	}

	.chance {
		margin-top: 0.3rem;
		font-size: var(--step-small);
		font-weight: 600;
		line-height: 1.3;
	}

	.chance.dry {
		color: var(--ink-2);
		font-weight: 400;
	}

	.amount {
		min-height: 1.2rem;
		color: var(--ink-2);
		font-size: 0.8rem;
		line-height: 1.2rem;
		white-space: nowrap;
	}

	.detail {
		padding: 1rem 1.1rem 1.1rem;
		border-top: 1px solid var(--line);
	}

	.detail-title strong {
		margin-right: 0.5rem;
	}

	.detail dl {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(7.5rem, 1fr));
		gap: 0.75rem 1rem;
		margin-top: 0.75rem;
	}

	dt {
		color: var(--ink-2);
		font-size: var(--step-small);
	}

	dd {
		font-weight: 600;
		font-variant-numeric: tabular-nums;
	}
</style>
