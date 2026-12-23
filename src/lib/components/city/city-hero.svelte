<script lang="ts">
	import type { CityView } from '$lib/application/city-view';
	import Atmosphere from '$lib/components/atmosphere.svelte';
	import Breadcrumbs from '$lib/components/breadcrumbs.svelte';
	import Icon from '$lib/components/icon.svelte';
	import WeatherIcon from '$lib/components/weather-icon.svelte';
	import type { MunicipalityPhoto } from '$lib/domain/photo';
	import { savedPlaces } from '$lib/state/saved-places.svelte';
	import { viewMode } from '$lib/state/view-mode.svelte';
	import { formatPercent, formatTemp, skyLabel } from '$lib/weather/format';

	interface Props {
		view: CityView;
		photo: MunicipalityPhoto | null;
		/** El servidor no la tenía a tiempo: se pide desde aquí. */
		photoPending: boolean;
	}

	let { view, photo, photoPending }: Props = $props();

	const report = $derived(view.report);
	const current = $derived(report?.current ?? null);
	const today = $derived(report?.daily.find((day) => day.isoDate === view.today) ?? null);
	const condition = $derived(current?.condition ?? today?.condition ?? 'unknown');
	const isFavorite = $derived(savedPlaces.isFavorite(view.code));
	const keyHighlight = $derived(view.highlights[0] ?? null);

	let fetched = $state.raw<{ code: string; photo: MunicipalityPhoto | null } | null>(null);
	let failedUrl = $state<string | null>(null);

	const candidate = $derived(photo ?? (fetched?.code === view.code ? fetched.photo : null));
	const usablePhoto = $derived(candidate && candidate.url !== failedUrl ? candidate : null);
	const isWaiting = $derived(photoPending && !photo && fetched?.code !== view.code);
	const showsPhoto = $derived(usablePhoto !== null && viewMode.mode === 'photo');

	$effect(() => {
		if (!isWaiting) {
			return;
		}
		const { code, path } = view;
		const controller = new AbortController();
		requestPhoto(code, path, controller.signal).then(
			(result) => {
				fetched = { code, photo: result };
			},
			() => {
				if (!controller.signal.aborted) {
					fetched = { code, photo: null };
				}
			}
		);
		return () => controller.abort();
	});

	async function requestPhoto(
		code: string,
		path: string,
		signal: AbortSignal
	): Promise<MunicipalityPhoto | null> {
		const slug = path.slice(1).split('?')[0];
		const response = await fetch(`/api/photo/${slug}?code=${code}`, { signal });
		if (!response.ok) {
			return null;
		}
		const body = (await response.json()) as { photo: MunicipalityPhoto | null };
		return body.photo;
	}

	let shareStatus = $state('');
	let statusTimer: ReturnType<typeof setTimeout> | undefined;

	async function share(): Promise<void> {
		const url = new URL(view.path, location.origin).href;
		const title = `El tiempo en ${view.name}`;
		try {
			if (navigator.share && matchMedia('(pointer: coarse)').matches) {
				await navigator.share({ title, url });
				return;
			}
			await navigator.clipboard.writeText(url);
			announce('Enlace copiado');
		} catch (error) {
			// Cerrar el menú de compartir no es un fallo.
			if (!(error instanceof DOMException && error.name === 'AbortError')) {
				announce('No se ha podido copiar. Copia la dirección del navegador.');
			}
		}
	}

	function announce(message: string): void {
		clearTimeout(statusTimer);
		shareStatus = message;
		statusTimer = setTimeout(() => (shareStatus = ''), 4000);
	}
</script>

{#snippet controls()}
	<div class="controls">
		{#if usablePhoto || isWaiting}
			<div class="modes" role="group" aria-label="Fondo de la ficha" aria-busy={isWaiting}>
				<button
					type="button"
					disabled={isWaiting}
					aria-pressed={showsPhoto}
					onclick={() => viewMode.set('photo')}
				>
					Foto
				</button>
				<button
					type="button"
					aria-pressed={!showsPhoto}
					onclick={() => viewMode.set('minimal')}
				>
					Minimalista
				</button>
			</div>
		{:else}
			<p class="no-photo">Sin foto panorámica</p>
		{/if}
		<button
			type="button"
			class="round"
			class:active={isFavorite}
			aria-pressed={isFavorite}
			aria-label="Guardar en favoritos"
			title={isFavorite ? 'Quitar de favoritos' : 'Guardar en favoritos'}
			onclick={() =>
				savedPlaces.toggleFavorite({
					code: view.code,
					name: view.name,
					province: view.province.name,
					path: view.path
				})}
		>
			<Icon name="star" filled={isFavorite} />
		</button>
		<button type="button" class="round" aria-label="Compartir" title="Compartir" onclick={share}>
			<Icon name="share" />
		</button>
		<p class="share-status" role="status">{shareStatus}</p>
	</div>
{/snippet}

<div class="hero">
	<Atmosphere
		{condition}
		moment={view.sky}
		landscape={view.landscape}
		code={view.code}
		altitudeM={view.altitudeM}
		population={view.population}
		temperatureC={current?.temperatureC}
		windKmh={current?.windKmh}
		precipitationProbabilityPercent={current?.precipitationProbabilityPercent}
		photo={showsPhoto ? usablePhoto : null}
		onPhotoError={() => (failedUrl = candidate?.url ?? null)}
	>
		<Breadcrumbs crumbs={view.crumbs} />

		<div class="layout">
			<div class="lead">
				<h1><span class="pre">El tiempo en</span> {view.name}</h1>
				<p class="place">
					<a href={view.province.path}>{view.province.name}</a>{#if view.community.name !== view.province.name},
						<a href={view.community.path}>{view.community.name}</a>{/if}
				</p>

				{#if report}
					<div class="now">
						{#if current?.temperatureC != null}
							<p class="temperature num">
								<span class="sr-only">Temperatura a esta hora: </span>{formatTemp(
									current.temperatureC
								)}
							</p>
						{/if}
						<p class="sky">
							<WeatherIcon {condition} night={current?.isNight} size={40} />
							{skyLabel(current?.description ?? today?.description ?? null, condition)}
						</p>
					</div>
					{#if view.issuedLabel}
						<p class="issued">Previsión de AEMET elaborada a {view.issuedLabel}</p>
					{/if}
				{:else}
					<div class="unavailable">
						<p class="sky"><Icon name="alert" size={26} /> Sin previsión en este momento</p>
						<p>
							AEMET no está respondiendo. Lo normal es que se recupere en unos minutos; mientras
							tanto tienes más abajo los datos del municipio y los de alrededor.
						</p>
						<!-- Enlace corriente para que también funcione sin JavaScript. -->
						<a href={view.path} data-sveltekit-reload>Volver a intentarlo</a>
					</div>
				{/if}
			</div>

			<div class="panel">
				{#if report}
					{#if view.summary?.today}
						<p class="summary">{view.summary.today}</p>
					{/if}
					<dl class="num">
						<div><dt>Sensación</dt><dd>{formatTemp(current?.feelsLikeC)}</dd></div>
						<div><dt>Máxima</dt><dd>{formatTemp(today?.maxTemperatureC)}</dd></div>
						<div><dt>Mínima</dt><dd>{formatTemp(today?.minTemperatureC)}</dd></div>
						<div>
							<dt>Lluvia</dt>
							<dd>
								{formatPercent(
									today?.precipitationProbabilityPercent ??
										current?.precipitationProbabilityPercent
								)}
							</dd>
						</div>
					</dl>
					{#if keyHighlight}
						<a class="highlight" href="#destacado">
							<Icon name="alert" size={18} />
							{keyHighlight.title}
						</a>
					{/if}
				{/if}
				{@render controls()}
			</div>
		</div>
	</Atmosphere>
</div>

<style>
	.hero {
		--hero-min-height: clamp(24rem, 56svh, 30rem);
	}

	.layout {
		display: grid;
		gap: 0.9rem;
	}

	h1 {
		font-size: clamp(2rem, 1.35rem + 2.7vw, 3.7rem);
		font-weight: 750;
		letter-spacing: -0.035em;
		line-height: 1.02;
		overflow-wrap: anywhere;
	}

	.pre {
		display: block;
		margin-bottom: 0.15rem;
		font-size: 1.05rem;
		font-weight: 550;
		letter-spacing: 0;
	}

	/* En el móvil la provincia y la comunidad ya están en la ruta de navegación. */
	.place {
		display: none;
		margin-top: 0.35rem;
	}

	.place a {
		display: inline-block;
		padding-block: 0.2rem;
		color: inherit;
	}

	.now {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.4rem 1.25rem;
		margin-top: 0.75rem;
	}

	.temperature {
		font-size: clamp(5rem, 3.4rem + 6.4vw, 8.75rem);
		font-weight: 300;
		letter-spacing: -0.06em;
		line-height: 0.92;
	}

	.sky {
		display: flex;
		flex: 1 1 9rem;
		align-items: center;
		gap: 0.6rem;
		font-size: var(--step-1);
		font-weight: 650;
		line-height: 1.2;
		/* Sobre el cielo la nube va clara en los dos temas. */
		--icon-cloud: rgb(255 255 255 / 0.28);
		--icon-sun: #ffd36b;
		--icon-moon: #e3e9fb;
		--rain: #a9d4ff;
	}

	.issued {
		display: none;
		margin-top: 0.75rem;
		font-size: var(--step-small);
	}

	.panel {
		display: grid;
		gap: 0.85rem;
		min-width: 0;
	}

	.summary,
	.highlight {
		display: none;
	}

	dl {
		display: grid;
		grid-template-columns: repeat(4, minmax(0, auto));
		justify-content: space-between;
		gap: 0.5rem;
	}

	dt {
		font-size: 0.8125rem;
		line-height: 1.35;
	}

	dd {
		font-size: var(--step-1);
		font-weight: 650;
		line-height: 1.25;
		white-space: nowrap;
	}

	.controls {
		position: relative;
		display: flex;
		align-items: center;
		gap: 0.5rem;
		text-shadow: none;
	}

	.modes {
		display: flex;
		margin-right: auto;
		padding: 3px;
		border: 1px solid rgb(255 255 255 / 0.32);
		border-radius: 999px;
		background: rgb(4 14 30 / 0.62);
	}

	.modes button {
		min-height: 44px;
		padding: 0 0.95rem;
		border: 0;
		border-radius: 999px;
		background: none;
		color: #fff;
		font-size: 0.9375rem;
		font-weight: 600;
		touch-action: manipulation;
	}

	.modes button:hover:not([aria-pressed='true'], :disabled) {
		background: rgb(255 255 255 / 0.14);
	}

	.modes button[aria-pressed='true'] {
		background: #fff;
		color: #0e1b2a;
	}

	.modes button:disabled {
		cursor: progress;
		opacity: 0.6;
	}

	.no-photo {
		margin-right: auto;
		font-size: var(--step-small);
	}

	.round {
		display: grid;
		flex: none;
		place-items: center;
		width: 48px;
		height: 48px;
		padding: 0;
		border: 1px solid rgb(255 255 255 / 0.32);
		border-radius: 50%;
		background: rgb(4 14 30 / 0.62);
		color: #fff;
		touch-action: manipulation;
	}

	.round:hover {
		background: rgb(4 14 30 / 0.85);
	}

	.round.active {
		color: #ffd982;
	}

	.share-status {
		position: absolute;
		z-index: 1;
		top: calc(100% + 0.4rem);
		right: 0;
		width: max-content;
		max-width: 100%;
		padding: 0.3rem 0.75rem;
		border-radius: var(--radius-small);
		background: rgb(4 14 30 / 0.85);
		font-size: var(--step-small);
	}

	.share-status:empty {
		padding: 0;
	}

	.unavailable {
		display: grid;
		gap: 0.5rem;
		max-width: 48ch;
		margin-top: 1rem;
	}

	.unavailable .sky {
		flex: none;
	}

	.unavailable a {
		display: inline-flex;
		align-items: center;
		width: fit-content;
		min-height: 44px;
		color: inherit;
		font-weight: 650;
	}

	@media (min-width: 640px) {
		.place,
		.issued {
			display: block;
		}

		.sky {
			flex: 0 1 auto;
			font-size: var(--step-2);
		}

		dl {
			justify-content: start;
			column-gap: 2.5rem;
		}
	}

	/* Móvil apaisado: dos columnas ligeras y nada que no haga falta. */
	@media (orientation: landscape) and (max-height: 540px) {
		.hero {
			--hero-min-height: calc(100svh - var(--header-height));
		}

		.layout {
			grid-template-columns: minmax(0, 1fr) minmax(17rem, 22rem);
			align-items: center;
			gap: 1.5rem;
		}

		h1 {
			font-size: clamp(1.7rem, 1.2rem + 1.8vw, 2.4rem);
		}

		.place,
		.issued {
			display: none;
		}

		.temperature {
			font-size: 4.5rem;
		}

		.sky {
			font-size: var(--step-1);
		}

		dl {
			justify-content: space-between;
			column-gap: 0.75rem;
		}
	}

	@media (min-width: 1024px) and (min-height: 541px) {
		.hero {
			--hero-min-height: clamp(27rem, 58svh, 42rem);
		}

		.layout {
			grid-template-columns: minmax(0, 1fr) minmax(0, 24rem);
			align-items: start;
			gap: 3rem;
			margin-top: 0.75rem;
		}

		.now {
			gap: 0.5rem 1.75rem;
			margin-top: 1.1rem;
		}

		/* El panel trae su propio fondo: el texto se lee aunque detrás haya un cielo blanco. */
		.panel {
			gap: 1rem;
			padding: 1.15rem 1.25rem 1.25rem;
			border: 1px solid rgb(255 255 255 / 0.16);
			border-radius: calc(var(--radius) + 4px);
			background: rgb(5 15 32 / 0.6);
			-webkit-backdrop-filter: blur(14px) saturate(1.2);
			backdrop-filter: blur(14px) saturate(1.2);
		}

		.summary {
			display: -webkit-box;
			overflow: hidden;
			-webkit-box-orient: vertical;
			-webkit-line-clamp: 3;
			line-clamp: 3;
			font-size: 0.9375rem;
			line-height: 1.5;
		}

		dl {
			justify-content: space-between;
			column-gap: 0.75rem;
		}

		dd {
			font-size: 1.35rem;
		}

		.highlight {
			display: flex;
			align-items: center;
			gap: 0.5rem;
			width: fit-content;
			color: #ffe0a3;
			font-weight: 600;
		}
	}

	:global(.scene a:focus-visible),
	:global(.scene button:focus-visible) {
		outline-color: #fff;
	}
</style>
