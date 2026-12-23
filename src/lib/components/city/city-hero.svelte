<script lang="ts">
	import type { CityView } from '$lib/application/city-view';
	import Atmosphere from '$lib/components/atmosphere.svelte';
	import Breadcrumbs from '$lib/components/breadcrumbs.svelte';
	import Icon from '$lib/components/icon.svelte';
	import WeatherIcon from '$lib/components/weather-icon.svelte';
	import { savedPlaces } from '$lib/state/saved-places.svelte';
	import { formatTemp, skyLabel } from '$lib/weather/format';

	let { view }: { view: CityView } = $props();

	const report = $derived(view.report);
	const current = $derived(report?.current ?? null);
	const today = $derived(report?.daily.find((day) => day.isoDate === view.today) ?? null);
	const condition = $derived(current?.condition ?? today?.condition ?? 'unknown');
	const isFavorite = $derived(savedPlaces.isFavorite(view.code));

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

<Atmosphere
	{condition}
	moment={view.sky}
	windKmh={current?.windKmh}
	precipitationProbabilityPercent={current?.precipitationProbabilityPercent}
	seed={Number(view.code) % 997}
	altitudeM={view.altitudeM}
>
	<Breadcrumbs crumbs={view.crumbs} />

	<div class="heading">
		<div>
			<h1><span class="pre">El tiempo en</span> {view.name}</h1>
			<p class="place">
				<a href={view.province.path}>{view.province.name}</a>{#if view.community.name !== view.province.name},
					<a href={view.community.path}>{view.community.name}</a>{/if}
			</p>
		</div>
		<div class="actions">
			<button
				type="button"
				aria-pressed={isFavorite}
				onclick={() =>
					savedPlaces.toggleFavorite({
						code: view.code,
						name: view.name,
						province: view.province.name,
						path: view.path
					})}
			>
				<Icon name="star" filled={isFavorite} />
				{isFavorite ? 'En favoritos' : 'Guardar'}
			</button>
			<button type="button" onclick={share}>
				<Icon name="share" />
				Compartir
			</button>
			<p class="share-status" role="status">{shareStatus}</p>
		</div>
	</div>

	{#if report}
		<div class="now">
			{#if current?.temperatureC != null}
				<p class="temperature num">
					<span class="sr-only">Temperatura a esta hora: </span>{formatTemp(current.temperatureC)}
				</p>
			{/if}
			<div class="detail">
				<p class="sky">
					<WeatherIcon {condition} night={current?.isNight} size={40} />
					{skyLabel(current?.description ?? today?.description ?? null, condition)}
				</p>
				<p class="num">
					{#if current?.feelsLikeC != null}
						<span>Sensación de {formatTemp(current.feelsLikeC)}</span>
					{/if}
					{#if today}
						<span>Máxima {formatTemp(today.maxTemperatureC)}</span>
						<span>Mínima {formatTemp(today.minTemperatureC)}</span>
					{/if}
				</p>
			</div>
		</div>
		{#if view.issuedLabel}
			<p class="issued">Previsión de AEMET elaborada a {view.issuedLabel}</p>
		{/if}
	{:else}
		<div class="unavailable">
			<p class="sky"><Icon name="alert" size={26} /> Sin previsión en este momento</p>
			<p>
				AEMET no está respondiendo. Lo normal es que se recupere en unos minutos; mientras tanto
				tienes más abajo los datos del municipio y los de alrededor.
			</p>
			<!-- Enlace corriente para que también funcione sin JavaScript. -->
			<a href={view.path} data-sveltekit-reload>Volver a intentarlo</a>
		</div>
	{/if}
</Atmosphere>

<style>
	.heading {
		display: flex;
		flex-wrap: wrap;
		align-items: flex-end;
		justify-content: space-between;
		gap: 1rem 2rem;
		margin-top: 0.5rem;
	}

	h1 {
		font-size: clamp(2.1rem, 1.5rem + 3vw, 3.8rem);
		font-weight: 750;
		letter-spacing: -0.035em;
		line-height: 1.02;
		overflow-wrap: anywhere;
	}

	.pre {
		display: block;
		margin-bottom: 0.25rem;
		font-size: var(--step-1);
		font-weight: 550;
		letter-spacing: 0;
	}

	.place {
		margin-top: 0.5rem;
	}

	.place a {
		display: inline-block;
		padding-block: 0.25rem;
		color: inherit;
	}

	.actions {
		position: relative;
		display: flex;
		gap: 0.5rem;
	}

	.actions button {
		display: inline-flex;
		align-items: center;
		gap: 0.5rem;
		min-height: 44px;
		padding: 0 1rem;
		border: 1px solid rgb(255 255 255 / 0.35);
		border-radius: 999px;
		background: rgb(4 14 30 / 0.55);
		color: #fff;
		font-weight: 600;
	}

	.actions button:hover {
		background: rgb(4 14 30 / 0.8);
	}

	.actions button[aria-pressed='true'] {
		color: #ffd982;
	}

	.share-status {
		position: absolute;
		top: calc(100% + 0.4rem);
		left: 0;
		width: max-content;
		max-width: 80vw;
		font-size: var(--step-small);
	}

	.now {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.5rem 2rem;
		margin-top: 2rem;
	}

	.temperature {
		font-size: clamp(5.5rem, 3rem + 13vw, 10rem);
		font-weight: 300;
		letter-spacing: -0.06em;
		line-height: 0.9;
	}

	.detail {
		display: grid;
		gap: 0.5rem;
	}

	.detail p:last-child {
		display: flex;
		flex-wrap: wrap;
		gap: 0.2rem 1.25rem;
	}

	.sky {
		display: flex;
		align-items: center;
		gap: 0.65rem;
		font-size: var(--step-2);
		font-weight: 650;
		line-height: 1.2;
		/* Sobre el cielo la nube va clara en los dos temas. */
		--icon-cloud: rgb(255 255 255 / 0.28);
		--icon-sun: #ffd36b;
		--icon-moon: #e3e9fb;
		--rain: #a9d4ff;
	}

	.issued {
		margin-top: 1.25rem;
		font-size: var(--step-small);
	}

	.unavailable {
		display: grid;
		gap: 0.6rem;
		max-width: 48ch;
		margin-top: 2rem;
	}

	.unavailable a {
		display: inline-flex;
		align-items: center;
		width: fit-content;
		min-height: 44px;
		color: inherit;
		font-weight: 650;
	}

	:global(.scene a:focus-visible),
	:global(.scene button:focus-visible) {
		outline-color: #fff;
	}
</style>
