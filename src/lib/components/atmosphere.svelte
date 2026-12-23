<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { MunicipalityPhoto } from '$lib/domain/photo';
	import type { WeatherCondition } from '$lib/domain/weather';
	import type { Landscape } from '$lib/geo/landscape';
	import { isOpenSky, skyGradient, type DayPhase, type SkyMoment } from '$lib/weather/sky';
	import MinimalCityscape from './minimal-cityscape.svelte';
	import WeatherFxLayer from './weather-fx-layer.svelte';

	interface Props {
		condition: WeatherCondition;
		moment: SkyMoment;
		landscape: Landscape;
		/** Código INE del municipio: fija la composición del paisaje. */
		code: string;
		altitudeM?: number | null;
		population?: number | null;
		temperatureC?: number | null;
		windKmh?: number | null;
		precipitationProbabilityPercent?: number | null;
		/** Con foto, el paisaje dibujado queda debajo, como reserva mientras carga. */
		photo?: MunicipalityPhoto | null;
		onPhotoError?: () => void;
		/** Desactiva la animación en cabeceras que no informan del tiempo. */
		effects?: boolean;
		children: Snippet;
	}

	let {
		condition,
		moment,
		landscape,
		code,
		altitudeM = null,
		population = null,
		temperatureC = null,
		windKmh = 0,
		precipitationProbabilityPercent = 0,
		photo = null,
		onPhotoError,
		effects = true,
		children
	}: Props = $props();

	const isNight = $derived(moment.phase === 'night');
	const isWet = $derived(condition === 'rain' || condition === 'snow' || condition === 'storm');
	// Si AEMET describe lluvia, se ve llover aunque la probabilidad del tramo sea baja.
	const fxPrecipitation = $derived(
		isWet ? Math.max(35, precipitationProbabilityPercent ?? 0) : 0
	);
	/** Las nubes y las estrellas van detrás de la ciudad; la lluvia, la nieve y la niebla, delante. */
	const fxInFront = $derived(isWet || condition === 'fog');

	const style = $derived.by(() => {
		const [top, middle, bottom] = skyGradient(condition, moment.phase);
		return [
			`--sky-top:${top}`,
			`--sky-middle:${middle}`,
			`--sky-bottom:${bottom}`,
			`--photo-grade:${photoGrade(condition, moment.phase)}`
		].join(';');
	});

	const srcset = $derived(
		photo?.smallUrl ? `${photo.smallUrl} 960w, ${photo.url} ${photo.urlWidth}w` : undefined
	);

	/**
	 * La foto se tomó otro día y a otra hora: se etalona para que cuadre con la de ahora. El
	 * brillo nunca pasa de 0,86, con lo que el velo basta para leer el texto sobre un cielo blanco.
	 */
	function photoGrade(sky: WeatherCondition, phase: DayPhase): string {
		if (phase === 'night') {
			return 'brightness(0.42) saturate(0.7) contrast(1.05)';
		}
		if (phase === 'dawn' || phase === 'dusk') {
			return 'brightness(0.68) saturate(1.08) sepia(0.14)';
		}
		switch (sky) {
			case 'storm':
				return 'brightness(0.6) saturate(0.7)';
			case 'rain':
				return 'brightness(0.72) saturate(0.78)';
			case 'fog':
				return 'brightness(0.8) saturate(0.55) contrast(0.86)';
			case 'cloudy':
			case 'snow':
				return 'brightness(0.8) saturate(0.82)';
			default:
				return 'brightness(0.86) saturate(1.05)';
		}
	}

	/** El fallo puede ocurrir antes de hidratar, cuando todavía nadie escucha `onerror`. */
	function watchFailure(image: HTMLImageElement): void {
		if (image.complete && image.naturalWidth === 0) {
			onPhotoError?.();
		}
	}
</script>

<div class="scene" class:with-photo={photo} {style}>
	<div class="backdrop" aria-hidden="true">
		<MinimalCityscape
			{landscape}
			{code}
			{condition}
			{moment}
			{altitudeM}
			{population}
			{temperatureC}
		/>
		<div class="veil"></div>
		{#if photo}
			<div class="photo">
				{#key photo.url}
					<img
						src={photo.url}
						{srcset}
						sizes="100vw"
						width={photo.width}
						height={photo.height}
						alt=""
						fetchpriority="high"
						decoding="async"
						onerror={() => onPhotoError?.()}
						{@attach watchFailure}
					/>
				{/key}
			</div>
		{/if}
		{#if effects}
			<div class="fx" class:front={fxInFront}>
				<WeatherFxLayer
					{condition}
					isNight={isNight && !(photo && isOpenSky(condition))}
					windKmh={windKmh ?? 0}
					precipitationProbabilityPercent={fxPrecipitation}
				/>
			</div>
		{/if}
		{#if photo}
			<div class="photo-scrim"></div>
		{/if}
	</div>
	<div class="content wrap">
		{@render children()}
	</div>
	{#if photo}
		<p class="credit">
			<a href={photo.pageUrl} rel="external noopener" target="_blank">
				Foto: {photo.author} · {photo.license}
				<span class="sr-only">(se abre en Wikimedia Commons)</span>
			</a>
		</p>
	{/if}
</div>

<style>
	.scene {
		/* La escena se escala por altura en el móvil y por anchura en el escritorio. */
		--scene-height: max(12rem, 16.667vw);
		/* Franja libre bajo el texto: ahí se ve la ciudad, dibujada o fotografiada. */
		--reserve: calc(var(--scene-height) * 0.76);

		position: relative;
		isolation: isolate;
		display: grid;
		min-height: var(--hero-min-height, 0);
		color: #fff;
		background-color: var(--sky-middle);
		background-image: linear-gradient(
			180deg,
			var(--sky-top) 0%,
			var(--sky-middle) 55%,
			var(--sky-bottom) 100%
		);
	}

	.backdrop {
		position: absolute;
		inset: 0;
		z-index: -1;
		overflow: hidden;
	}

	.backdrop > * {
		position: absolute;
		inset: 0;
	}

	.backdrop > :global(svg) {
		z-index: 2;
	}

	.fx {
		z-index: 1;
	}

	.fx.front {
		z-index: 3;
	}

	/* El cielo ya da contraste por sí solo; el velo cubre los relieves claros tras el texto. */
	.veil {
		z-index: 4;
		background: linear-gradient(
			180deg,
			rgb(3 10 22 / 0.1),
			rgb(3 10 22 / 0.32) 5rem,
			rgb(3 10 22 / 0.32) calc(100% - var(--reserve)),
			rgb(3 10 22 / 0) calc(100% - var(--reserve) * 0.55)
		);
	}

	.photo {
		z-index: 5;
		background: var(--sky-middle);
	}

	.photo img {
		display: block;
		width: 100%;
		height: 100%;
		object-fit: cover;
		object-position: center 42%;
		filter: var(--photo-grade);
		/* Mientras llega, el texto alternativo y el borde no deben asomar. */
		font-size: 0;
	}

	.with-photo .fx {
		z-index: 6;
		opacity: 0.7;
	}

	/*
	 * Con el brillo limitado a 0,86, un tinte del 30 % más un velo del 50 % dejan el blanco puro
	 * por debajo de una luminancia de 0,12: más de 6:1 con el texto. Se aclara donde no hay texto.
	 */
	.photo-scrim {
		z-index: 7;
		background:
			linear-gradient(
				180deg,
				rgb(4 12 26 / 0.5),
				rgb(4 12 26 / 0.5) calc(100% - var(--reserve)),
				rgb(4 12 26 / 0.06) calc(100% - var(--reserve) * 0.5),
				rgb(4 12 26 / 0.3) 100%
			),
			linear-gradient(
				180deg,
				color-mix(in srgb, var(--sky-top) 32%, transparent),
				color-mix(in srgb, var(--sky-top) 30%, transparent) calc(100% - var(--reserve)),
				color-mix(in srgb, var(--sky-bottom) 10%, transparent)
			);
	}

	/* En escritorio el texto va a la izquierda y el panel trae su propio fondo. */
	@media (min-width: 1024px) and (min-height: 541px) {
		.photo-scrim {
			background:
				linear-gradient(
					90deg,
					rgb(4 12 26 / 0.56),
					rgb(4 12 26 / 0.52) calc(50% + 5rem),
					rgb(4 12 26 / 0.12) calc(50% + 18rem)
				),
				linear-gradient(
					180deg,
					color-mix(in srgb, var(--sky-top) 32%, transparent),
					color-mix(in srgb, var(--sky-top) 28%, transparent) calc(100% - var(--reserve)),
					color-mix(in srgb, var(--sky-bottom) 6%, transparent)
				);
			-webkit-mask-image: linear-gradient(
				180deg,
				#000 calc(100% - var(--reserve)),
				rgb(0 0 0 / 0.35) calc(100% - var(--reserve) * 0.35)
			);
			mask-image: linear-gradient(
				180deg,
				#000 calc(100% - var(--reserve)),
				rgb(0 0 0 / 0.35) calc(100% - var(--reserve) * 0.35)
			);
		}
	}

	.content {
		align-content: start;
		min-width: 0;
		padding-top: 0.75rem;
		padding-bottom: var(--reserve);
		text-shadow: 0 1px 10px rgb(3 10 22 / 0.4);
	}

	.credit {
		position: absolute;
		right: max(0.75rem, env(safe-area-inset-right));
		bottom: 0.6rem;
		max-width: min(24rem, calc(100% - 1.5rem));
		font-size: 0.75rem;
		line-height: 1.3;
	}

	.credit a {
		display: block;
		overflow: hidden;
		padding: 0.4rem 0.7rem;
		border-radius: 999px;
		background: rgb(4 12 26 / 0.68);
		color: #fff;
		text-decoration: none;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.credit a:hover {
		text-decoration: underline;
	}

	/* Quien prefiere el dibujo no llega a ver la foto, ni siquiera antes de hidratar. */
	:global(html[data-view-mode='minimal']) .photo,
	:global(html[data-view-mode='minimal']) .photo-scrim,
	:global(html[data-view-mode='minimal']) .credit {
		display: none;
	}

	/* Móvil apaisado: poco alto, así que el paisaje se queda en una franja. */
	@media (orientation: landscape) and (max-height: 540px) {
		.scene {
			--scene-height: max(8rem, 15vw);
			--reserve: calc(var(--scene-height) * 0.5);
		}

		.content {
			padding-top: 0.25rem;
		}
	}

	@media (forced-colors: active) {
		.backdrop {
			display: none;
		}
	}
</style>
