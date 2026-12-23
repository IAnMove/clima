<script lang="ts">
	import Atmosphere from '$lib/components/atmosphere.svelte';
	import LinkGrid from '$lib/components/link-grid.svelte';
	import MunicipalitySearch from '$lib/components/municipality-search.svelte';
	import WeatherIcon from '$lib/components/weather-icon.svelte';
	import { savedPlaces } from '$lib/state/saved-places.svelte';
	import { formatTemp, skyLabel } from '$lib/weather/format';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const live = $derived(data.cities.filter((city) => city.temperatureC !== null).slice(0, 5));
	const hasSaved = $derived(savedPlaces.favorites.length > 0 || savedPlaces.recent.length > 0);
</script>

<div class="hero">
	<Atmosphere
		condition={data.sky.condition}
		moment={data.sky.moment}
		windKmh={data.sky.windKmh}
		precipitationProbabilityPercent={data.sky.precipitationProbabilityPercent}
		landscape="metropolis"
		code="28079"
		altitudeM={657}
		population={3_300_000}
	>
		<div class="intro" class:split={live.length > 0}>
			<div>
				<h1>¿Qué tiempo va a hacer en tu municipio?</h1>
				<p class="lead">
					La previsión oficial de AEMET para los más de 8.000 municipios de España, por horas y a
					siete días.
				</p>
				<div class="search">
					<MunicipalitySearch size="large" />
				</div>
				{#if data.sky.isLive}
					<p class="caption">
						De fondo, el cielo de Madrid a esta hora: {skyLabel(
							null,
							data.sky.condition
						).toLowerCase()}.
					</p>
				{/if}
			</div>
			{#if live.length}
				<!-- Resumen visual para pantallas anchas; la lista completa va justo debajo. -->
				<div class="now">
					<p>Ahora mismo</p>
					<ul>
						{#each live as city (city.code)}
							<li>
								<a href={city.path}>
									<span class="name">{city.name}</span>
									<WeatherIcon
										condition={city.condition ?? 'unknown'}
										night={city.isNight}
										size={24}
										label={skyLabel(null, city.condition ?? 'unknown')}
									/>
									<span class="temp num">{formatTemp(city.temperatureC)}</span>
								</a>
							</li>
						{/each}
					</ul>
				</div>
			{/if}
		</div>
	</Atmosphere>
</div>

<div class="wrap stack">
	{#if hasSaved}
		<div class="saved">
			{#if savedPlaces.favorites.length}
				<section aria-labelledby="favoritos">
					<div class="section-head"><h2 id="favoritos">Tus favoritos</h2></div>
					<LinkGrid items={savedPlaces.favorites} />
				</section>
			{/if}
			{#if savedPlaces.recent.length}
				<section aria-labelledby="recientes">
					<div class="section-head">
						<h2 id="recientes">Últimas visitas</h2>
						<button type="button" class="text-button" onclick={() => savedPlaces.clearRecent()}>
							Borrar
						</button>
					</div>
					<LinkGrid items={savedPlaces.recent} />
				</section>
			{/if}
		</div>
	{/if}

	<section aria-labelledby="ciudades">
		<div class="section-head">
			<h2 id="ciudades">El tiempo en las principales ciudades</h2>
		</div>
		<ul class="cities">
			{#each data.cities as city (city.code)}
				<li>
					<a href={city.path}>
						<span class="name">{city.name}</span>
						{#if city.temperatureC !== null}
							<WeatherIcon
								condition={city.condition ?? 'unknown'}
								night={city.isNight}
								size={26}
								label={skyLabel(null, city.condition ?? 'unknown')}
							/>
							<span class="temp num">{formatTemp(city.temperatureC)}</span>
						{/if}
					</a>
				</li>
			{/each}
		</ul>
	</section>

	<section id="comunidades" aria-labelledby="comunidades-titulo">
		<div class="section-head">
			<h2 id="comunidades-titulo">Comunidades y provincias</h2>
			<p>Entra en tu provincia para ver todos sus municipios.</p>
		</div>
		<ul class="communities">
			{#each data.communities as community (community.path)}
				<li>
					<h3><a href={community.path}>{community.name}</a></h3>
					<ul>
						{#each community.provinces as province (province.path)}
							<li><a href={province.path}>{province.name}</a></li>
						{/each}
					</ul>
				</li>
			{/each}
		</ul>
	</section>

	<section class="prose" aria-labelledby="sobre">
		<div class="section-head"><h2 id="sobre">De dónde salen los datos</h2></div>
		<p>
			Toda la previsión procede de AEMET, la Agencia Estatal de Meteorología, que publica una
			predicción propia para cada municipio. Aquí la verás tal cual, ordenada para leerla de un
			vistazo: temperatura y sensación térmica, probabilidad y cantidad de lluvia, viento y rachas,
			humedad, índice UV y cota de nieve.
		</p>
		<p>
			La predicción por horas alcanza unas 48 horas y la diaria, siete días. Los primeros días son
			los más fiables; a partir del cuarto o quinto, tómala como una tendencia y vuelve a mirarla
			cuando se acerque la fecha.
		</p>
		<p>
			Puedes guardar tus municipios con la estrella de cada ficha. La lista se queda en tu
			navegador: no hace falta crear una cuenta.
		</p>
	</section>
</div>

<style>
	h1 {
		max-width: 16ch;
		font-size: clamp(2.3rem, 1.5rem + 4vw, 4.2rem);
		font-weight: 750;
		letter-spacing: -0.035em;
		line-height: 1.02;
	}

	.lead {
		max-width: 46ch;
		margin-top: 1rem;
		font-size: var(--step-1);
	}

	/* Las sugerencias se abren por encima de lo que viene después. */
	.hero {
		--hero-min-height: clamp(26rem, 60svh, 40rem);

		position: relative;
		z-index: 2;
	}

	.intro {
		padding-top: clamp(1rem, 4vw, 2.75rem);
	}

	.now {
		display: none;
	}

	@media (min-width: 1024px) {
		.intro.split {
			display: grid;
			grid-template-columns: minmax(0, 1fr) minmax(0, 21rem);
			align-items: start;
			gap: 4rem;
		}

		.now {
			display: block;
			padding: 1rem 1.25rem 0.6rem;
			border: 1px solid rgb(255 255 255 / 0.16);
			border-radius: calc(var(--radius) + 4px);
			background: rgb(5 15 32 / 0.55);
			-webkit-backdrop-filter: blur(14px);
			backdrop-filter: blur(14px);
			--icon-cloud: rgb(255 255 255 / 0.28);
			--icon-sun: #ffd36b;
			--icon-moon: #e3e9fb;
			--rain: #a9d4ff;
		}

		.now > p {
			font-weight: 650;
		}

		.now a {
			display: flex;
			align-items: center;
			gap: 0.75rem;
			min-height: 46px;
			border-top: 1px solid rgb(255 255 255 / 0.14);
			color: inherit;
			text-decoration: none;
		}

		.now li:first-child a {
			border-top: 0;
		}

		.now a:hover .name {
			text-decoration: underline;
		}
	}

	@media (orientation: landscape) and (max-height: 540px) {
		.hero {
			--hero-min-height: 0;
		}

		h1 {
			max-width: none;
			font-size: clamp(1.6rem, 1.2rem + 1.8vw, 2.4rem);
		}

		.lead {
			max-width: none;
			margin-top: 0.4rem;
			font-size: 1rem;
		}

		.intro .search {
			margin-top: 0.9rem;
		}
	}

	.search {
		max-width: 620px;
		margin-top: 1.75rem;
	}

	.caption {
		margin-top: 1rem;
		font-size: var(--step-small);
	}

	.saved {
		display: grid;
		gap: 2rem 3rem;
		grid-template-columns: repeat(auto-fit, minmax(min(100%, 22rem), 1fr));
	}

	.text-button {
		min-height: 44px;
		padding: 0 0.25rem;
		border: 0;
		background: none;
		color: var(--accent);
		text-decoration: underline;
	}

	.cities {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(min(100%, 15rem), 1fr));
		gap: 0 2rem;
	}

	.cities a {
		display: flex;
		align-items: center;
		gap: 0.75rem;
		min-height: 54px;
		border-bottom: 1px solid var(--line);
		color: var(--ink);
		text-decoration: none;
	}

	.cities a:hover {
		border-color: var(--accent);
		color: var(--accent);
	}

	.name {
		flex: 1;
		min-width: 0;
		font-weight: 550;
	}

	.temp {
		min-width: 2.6ch;
		font-size: var(--step-1);
		font-weight: 650;
		text-align: right;
	}

	.communities {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(min(100%, 17rem), 1fr));
		gap: 1.75rem 2rem;
	}

	h3 a {
		color: var(--ink);
		text-decoration-color: var(--line);
	}

	h3 a:hover {
		color: var(--accent);
		text-decoration-color: currentColor;
	}

	.communities ul {
		display: flex;
		flex-wrap: wrap;
		gap: 0 1rem;
		margin-top: 0.35rem;
	}

	.communities ul a {
		display: inline-block;
		padding-block: 0.35rem;
	}
</style>
