import type { WeatherReport } from '$lib/domain/weather';
import {
	communityInSentence,
	communityOfProvince,
	communityPath,
	isAutonomousCity,
	ofCommunity,
	provinceInSentence,
	provincePath,
	type Community,
	type Province
} from '$lib/geo/territory';
import { formatTemp } from '$lib/weather/format';
import { skyPhrase } from '$lib/weather/summary';

export const SITE_ORIGIN = 'https://clima.iaen.es';
export const SITE_NAME = 'clima.iaen.es';

export interface PageSeo {
	title: string;
	description: string;
	/** Ruta canónica, siempre empezando por `/`. */
	canonicalPath: string;
	robots: 'index,follow' | 'noindex,follow';
	jsonLd: JsonLdNode[];
}

type JsonLdNode = Record<string, unknown>;

export interface Crumb {
	name: string;
	path: string;
}

export function absoluteUrl(path: string): string {
	return `${SITE_ORIGIN}${path}`;
}

/** Serializa JSON-LD como <script>, escapando `<` para que ningún dato cierre la etiqueta. */
export function jsonLdScript(nodes: JsonLdNode[]): string {
	const json = JSON.stringify({ '@context': 'https://schema.org', '@graph': nodes });
	return `<script type="application/ld+json">${json.replace(/</g, '\\u003c')}</script>`;
}

export function communityCrumbs(community: Community): Crumb[] {
	return [
		{ name: 'Inicio', path: '/' },
		{ name: community.name, path: communityPath(community) }
	];
}

export function provinceCrumbs(province: Province): Crumb[] {
	const community = communityOfProvince(province);
	// En las comunidades uniprovinciales los dos niveles se llaman igual.
	const name =
		province.name !== community.name
			? province.name
			: isAutonomousCity(province)
				? `Ciudad de ${province.name}`
				: `Provincia de ${province.name}`;
	return [...communityCrumbs(community), { name, path: provincePath(province) }];
}

const HOME_TITLE = 'El tiempo en los municipios de España, con datos de AEMET | clima.iaen.es';
const HOME_DESCRIPTION =
	'Consulta el tiempo en cualquier municipio de España: temperatura, lluvia, viento e índice UV por horas y a 7 días, con los datos oficiales de AEMET y sin publicidad.';

export function homeSeo(): PageSeo {
	return {
		title: HOME_TITLE,
		description: HOME_DESCRIPTION,
		canonicalPath: '/',
		robots: 'index,follow',
		jsonLd: [
			{
				...websiteNode(),
				description: HOME_DESCRIPTION,
				potentialAction: {
					'@type': 'SearchAction',
					target: {
						'@type': 'EntryPoint',
						urlTemplate: `${SITE_ORIGIN}/buscar?q={search_term_string}`
					},
					'query-input': 'required name=search_term_string'
				}
			}
		]
	};
}

export function communitySeo(community: Community): PageSeo {
	const name = communityInSentence(community);
	return directorySeo(
		`El tiempo en ${name}: provincias y municipios | clima.iaen.es`,
		`El tiempo en ${name} por provincias y municipios: temperatura, lluvia y viento por horas y a 7 días, con datos de AEMET. ${community.climate}`,
		communityCrumbs(community)
	);
}

export function provinceSeo(province: Province, municipalityCount: number | null): PageSeo {
	const name = provinceInSentence(province);
	const community = communityOfProvince(province);
	const scope =
		municipalityCount && municipalityCount > 1
			? `los ${municipalityCount} municipios`
			: 'todos los municipios';
	return directorySeo(
		isAutonomousCity(province)
			? `El tiempo en ${province.name}, ciudad autónoma | clima.iaen.es`
			: `El tiempo en los municipios ${ofProvince(province)} | clima.iaen.es`,
		isAutonomousCity(province)
			? `El tiempo en ${name}: temperatura, lluvia, viento e índice UV por horas y a 7 días, con datos oficiales de AEMET.`
			: `El tiempo en ${scope} ${ofProvince(province)}${community.name === province.name ? '' : ` (${community.name})`}: temperatura, lluvia y viento por horas y a 7 días, con datos oficiales de AEMET.`,
		provinceCrumbs(province)
	);
}

export interface CitySeoInput {
	name: string;
	path: string;
	province: Province;
	crumbs: Crumb[];
	latitude: number | null;
	longitude: number | null;
	altitudeM: number | null;
	report: WeatherReport | null;
	/** `false` si no se ha podido confirmar que el municipio existe. */
	verified: boolean;
}

export function citySeo(input: CitySeoInput): PageSeo {
	const { name, province, report } = input;
	const community = communityOfProvince(province);
	const place = name === province.name ? name : `${name} (${province.name})`;
	const now = report?.current?.temperatureC ?? null;
	const today = report?.daily[0];

	const title =
		now !== null
			? `El tiempo en ${place}: ${formatTemp(now)} y previsión a 7 días`
			: `El tiempo en ${place} hoy y a 7 días | clima.iaen.es`;

	const facts = [
		now !== null
			? `Ahora, ${formatTemp(now)}${report?.current?.description ? ` y ${skyPhrase(report.current.description)}` : ''}.`
			: null,
		today && today.maxTemperatureC !== null && today.minTemperatureC !== null
			? `Hoy, máxima de ${formatTemp(today.maxTemperatureC)} y mínima de ${formatTemp(today.minTemperatureC)}${today.precipitationProbabilityPercent !== null ? `, con un ${today.precipitationProbabilityPercent} % de probabilidad de lluvia` : ''}.`
			: null
	].filter(Boolean);
	const description = `El tiempo en ${place}. ${facts.length ? `${facts.join(' ')} ` : ''}Previsión por horas y a 7 días con datos de AEMET.`;

	const url = absoluteUrl(input.path);
	const geo =
		input.latitude !== null && input.longitude !== null
			? {
					geo: {
						'@type': 'GeoCoordinates',
						latitude: input.latitude,
						longitude: input.longitude,
						...(input.altitudeM !== null ? { elevation: input.altitudeM } : {})
					}
				}
			: {};

	return {
		title,
		description,
		canonicalPath: input.path,
		robots: input.verified ? 'index,follow' : 'noindex,follow',
		jsonLd: [
			{
				...webPageNode(url, title, description),
				about: { '@id': `${url}#lugar` }
			},
			{
				'@type': 'Place',
				'@id': `${url}#lugar`,
				name,
				address: {
					'@type': 'PostalAddress',
					addressLocality: name,
					addressRegion: community.name,
					addressCountry: 'ES'
				},
				...geo
			},
			breadcrumbNode(url, input.crumbs)
		]
	};
}

export function ambiguousSeo(name: string, slug: string): PageSeo {
	return {
		title: `Municipios llamados ${name} | clima.iaen.es`,
		description: `Hay varios municipios llamados ${name}. Elige la provincia para ver el tiempo.`,
		canonicalPath: `/${slug}`,
		robots: 'noindex,follow',
		jsonLd: []
	};
}

export function searchSeo(query: string): PageSeo {
	return {
		title: query
			? `Resultados para «${query}» | clima.iaen.es`
			: 'Buscar un municipio | clima.iaen.es',
		description: 'Busca cualquier municipio de España y consulta su previsión del tiempo.',
		canonicalPath: '/buscar',
		robots: 'noindex,follow',
		jsonLd: []
	};
}

export function buildSitemapXml(paths: Iterable<string>): string {
	const urls = [...new Set(paths)]
		.map((path) => `  <url><loc>${escapeXml(absoluteUrl(path))}</loc></url>`)
		.join('\n');
	return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;
}

function ofProvince(province: Province): string {
	const community = communityOfProvince(province);
	return provinceInSentence(province).startsWith('la provincia')
		? `de la provincia de ${province.name}`
		: ofCommunity(community);
}

function directorySeo(title: string, description: string, crumbs: Crumb[]): PageSeo {
	const { path } = crumbs[crumbs.length - 1];
	const url = absoluteUrl(path);
	return {
		title,
		description,
		canonicalPath: path,
		robots: 'index,follow',
		jsonLd: [webPageNode(url, title, description), breadcrumbNode(url, crumbs)]
	};
}

function websiteNode(): JsonLdNode {
	return {
		'@type': 'WebSite',
		'@id': `${SITE_ORIGIN}/#web`,
		name: SITE_NAME,
		url: `${SITE_ORIGIN}/`,
		inLanguage: 'es-ES'
	};
}

function webPageNode(url: string, name: string, description: string): JsonLdNode {
	return {
		'@type': 'WebPage',
		'@id': url,
		url,
		name,
		description,
		inLanguage: 'es-ES',
		isPartOf: websiteNode(),
		breadcrumb: { '@id': `${url}#ruta` }
	};
}

function breadcrumbNode(url: string, crumbs: Crumb[]): JsonLdNode {
	return {
		'@type': 'BreadcrumbList',
		'@id': `${url}#ruta`,
		itemListElement: crumbs.map((crumb, index) => ({
			'@type': 'ListItem',
			position: index + 1,
			name: crumb.name,
			item: absoluteUrl(crumb.path)
		}))
	};
}

function escapeXml(value: string): string {
	return value
		.replaceAll('&', '&amp;')
		.replaceAll('<', '&lt;')
		.replaceAll('>', '&gt;')
		.replaceAll('"', '&quot;')
		.replaceAll("'", '&apos;');
}
