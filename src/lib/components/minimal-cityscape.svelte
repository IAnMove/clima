<script lang="ts">
	import type { WeatherCondition } from '$lib/domain/weather';
	import type { Landscape } from '$lib/geo/landscape';
	import {
		SCENE_HEIGHT,
		SCENE_WIDTH,
		buildCityscape,
		cityscapePalette,
		type Shape
	} from '$lib/weather/cityscape';
	import { isOpenSky, type SkyMoment } from '$lib/weather/sky';

	interface Props {
		landscape: Landscape;
		/** Código INE: fija la composición. */
		code: string;
		condition: WeatherCondition;
		moment: SkyMoment;
		altitudeM?: number | null;
		population?: number | null;
		temperatureC?: number | null;
	}

	let {
		landscape,
		code,
		condition,
		moment,
		altitudeM = null,
		population = null,
		temperatureC = null
	}: Props = $props();

	/** Por debajo de esta temperatura las cumbres se pintan nevadas aunque no nieve. */
	const SNOWY_PEAKS_BELOW_C = 5;

	const uid = $props.id();
	const scene = $derived(
		buildCityscape({
			landscape,
			seed: Number(code) || 28079,
			altitudeM,
			population,
			provinceCode: code.slice(0, 2)
		})
	);
	const palette = $derived(cityscapePalette(condition, moment.phase, condition === 'snow'));
	const showSnow = $derived(
		condition === 'snow' || (temperatureC !== null && temperatureC <= SNOWY_PEAKS_BELOW_C)
	);

	const showOrb = $derived(isOpenSky(condition));
	const orb = $derived({
		x: Math.round(SCENE_WIDTH / 2 + (moment.progress - 0.5) * 560),
		y: Math.round(205 - Math.sin(Math.PI * moment.progress) * 72),
		radius: moment.phase === 'night' ? 17 : 23
	});

	/** Reflejo del astro: trazos que se ensanchan y se separan al acercarse. */
	const GLITTER = [22, 34, 26, 48, 36, 62, 44, 74].map((width, index) => ({
		width,
		offset: 5 + index * 7 + index * index * 0.55,
		shift: ((index * 37) % 11) - 5
	}));
</script>

{#snippet shapes(list: Shape[])}
	{#each list as shape, index (index)}
		{#if !shape.onlySnow || showSnow}
			<path
				d={shape.d}
				fill={palette.tones[shape.tone]}
				opacity={(shape.opacity ?? 1) * (shape.tone === 'light' ? palette.lightOpacity : 1)}
			/>
		{/if}
	{/each}
{/snippet}

<svg
	viewBox="0 0 {SCENE_WIDTH} {SCENE_HEIGHT}"
	preserveAspectRatio="xMidYMax slice"
	aria-hidden="true"
	focusable="false"
>
	<defs>
		<radialGradient id="{uid}-halo">
			<stop offset="0" stop-color={palette.orb} stop-opacity="0.6" />
			<stop offset="0.25" stop-color={palette.orb} stop-opacity="0.24" />
			<stop offset="1" stop-color={palette.orb} stop-opacity="0" />
		</radialGradient>
		<radialGradient id="{uid}-glow">
			<stop offset="0" stop-color={palette.glow} />
			<stop offset="0.5" stop-color={palette.glow} stop-opacity="0.4" />
			<stop offset="1" stop-color={palette.glow} stop-opacity="0" />
		</radialGradient>
		<linearGradient id="{uid}-mist" x1="0" y1="0" x2="0" y2="1">
			<stop offset="0" stop-color={palette.haze} stop-opacity="0" />
			<stop offset="0.6" stop-color={palette.haze} stop-opacity="0.55" />
			<stop offset="1" stop-color={palette.haze} stop-opacity="0.15" />
		</linearGradient>
		<linearGradient id="{uid}-water" x1="0" y1="0" x2="0" y2="1">
			<stop offset="0" stop-color={palette.water[0]} />
			<stop offset="1" stop-color={palette.water[1]} />
		</linearGradient>
	</defs>

	{#if showOrb}
		<circle cx={orb.x} cy={orb.y} r={orb.radius * 7} fill="url(#{uid}-halo)" />
		<circle cx={orb.x} cy={orb.y} r={orb.radius} fill={palette.orb} />
		{#if moment.phase === 'night'}
			<g fill="#c3cce6" opacity="0.55">
				<circle cx={orb.x - 5} cy={orb.y - 4} r="4" />
				<circle cx={orb.x + 6} cy={orb.y + 3} r="2.6" />
				<circle cx={orb.x - 2} cy={orb.y + 8} r="2" />
			</g>
		{/if}
	{/if}

	{@render shapes(scene.back)}
	<ellipse
		cx={SCENE_WIDTH / 2}
		cy={scene.seaY ?? 350}
		rx="820"
		ry="150"
		fill="url(#{uid}-glow)"
		opacity={palette.glowOpacity}
	/>
	<rect
		y={scene.mistY}
		width={SCENE_WIDTH}
		height={(scene.seaY ?? 366) - scene.mistY}
		fill="url(#{uid}-mist)"
	/>

	{#if scene.seaY !== null}
		<rect
			y={scene.seaY}
			width={SCENE_WIDTH}
			height={SCENE_HEIGHT - scene.seaY}
			fill="url(#{uid}-water)"
		/>
		<use
			href="#{uid}-town"
			transform="translate(0 {(scene.seaY + 4) * 1.5}) scale(1 -0.5)"
			opacity="0.26"
		/>
		{#if showOrb}
			<g fill={palette.orb} opacity="0.5">
				{#each GLITTER as dash (dash.offset)}
					<rect
						x={orb.x + dash.shift - dash.width / 2}
						y={scene.seaY + dash.offset}
						width={dash.width}
						height="1.8"
						rx="0.9"
					/>
				{/each}
			</g>
		{/if}
	{/if}

	<g id="{uid}-town">{@render shapes(scene.town)}</g>
	<g class:afloat={scene.seaY !== null}>{@render shapes(scene.front)}</g>
</svg>

<style>
	/* La altura manda en pantallas estrechas y la anchura en las anchas: nunca se deforma. */
	svg {
		position: absolute;
		inset: auto 0 0;
		display: block;
		width: 100%;
		height: var(--scene-height, 12rem);
		overflow: visible;
	}

	.afloat {
		animation: swell 9s ease-in-out infinite alternate;
	}

	@keyframes swell {
		from {
			transform: translateX(-5px);
		}
		to {
			transform: translateX(5px);
		}
	}
</style>
