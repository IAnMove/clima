import { env } from '$env/dynamic/private';
import type { Municipality } from '$lib/domain/municipality';
import type { MunicipalityPhoto } from '$lib/domain/photo';
import { provinceOfCode } from '$lib/geo/territory';
import { SwrCache } from '$lib/infrastructure/cache/swr-cache';
import {
	MIN_SCORE,
	isPlausibleFile,
	nameScore,
	placeNameVariants,
	scorePhoto,
	type PhotoSource
} from './photo-scoring';

const WIKIPEDIA_API = 'https://es.wikipedia.org/w/api.php';
const WIKIDATA_API = 'https://www.wikidata.org/w/api.php';
const COMMONS_API = 'https://commons.wikimedia.org/w/api.php';
/** Wikimedia pide identificarse. `WIKIMEDIA_USER_AGENT` permite añadir un contacto. */
const DEFAULT_USER_AGENT = 'clima.iaen.es/1.0 (https://clima.iaen.es)';

const REQUEST_TIMEOUT_MS = 3_500;
/** Plazo de toda la búsqueda, que encadena varias peticiones. */
const LOOKUP_TIMEOUT_MS = 9_000;
const HOUR_MS = 60 * 60 * 1000;
const MAX_CONCURRENT_LOOKUPS = 4;
const MAX_QUEUED_LOOKUPS = 60;

const THUMB_WIDTH = 1600;
/** Anchura estándar de miniatura en Wikimedia, siempre disponible. */
const SMALL_WIDTH = 960;
const MAX_CANDIDATES = 25;
/** El artículo y el municipio pueden situar su punto en núcleos distintos. */
const SAME_PLACE_KM = 20;

const cache = new SwrCache<MunicipalityPhoto | null>({
	maxEntries: 400,
	// «No hay foto buena» también se recuerda, pero menos: alguien puede subir una.
	ttlMs: (photo) => (photo ? 24 * HOUR_MS : 6 * HOUR_MS),
	staleMs: 7 * 24 * HOUR_MS,
	errorTtlMs: 5 * 60 * 1000
});

let activeLookups = 0;
const waiting: Array<() => void> = [];

/**
 * La mejor foto apaisada del municipio, o `null` si ninguna da la talla. Rechaza solo cuando
 * Wikimedia no responde, para que un corte no se guarde como «sin foto».
 */
export function getMunicipalityPhoto(municipality: Municipality): Promise<MunicipalityPhoto | null> {
	return cache.get(municipality.code, () => withLookupSlot(() => findPhoto(municipality)));
}

async function withLookupSlot<T>(task: () => Promise<T>): Promise<T> {
	if (activeLookups >= MAX_CONCURRENT_LOOKUPS) {
		if (waiting.length >= MAX_QUEUED_LOOKUPS) {
			throw new Error('Demasiadas búsquedas de fotos en cola');
		}
		// Quien termina cede su hueco: el contador no cambia.
		await new Promise<void>((resolve) => waiting.push(resolve));
	} else {
		activeLookups += 1;
	}

	try {
		return await task();
	} finally {
		const next = waiting.shift();
		if (next) {
			next();
		} else {
			activeLookups -= 1;
		}
	}
}

async function findPhoto(municipality: Municipality): Promise<MunicipalityPhoto | null> {
	const signal = AbortSignal.timeout(LOOKUP_TIMEOUT_MS);
	const place =
		(await findPlace(municipality, candidateTitles(municipality), signal)) ??
		(await findPlace(municipality, await suggestTitles(municipality.name, signal), signal));
	if (!place) {
		return null;
	}

	const names = placeNameVariants(municipality.name);
	const sources = new Map<string, PhotoSource>();
	const add = (file: string, source: PhotoSource): void => {
		const key = file.replace(/_/g, ' ').trim();
		if (!sources.has(key) && isPlausibleFile(key, names)) {
			sources.set(key, source);
		}
	};
	place.panoramas.forEach((file) => add(file, 'panorama'));
	place.mainImages.forEach((file) => add(file, 'main'));
	place.articleImages.forEach((file) => add(file, 'article'));

	const shortlist = [...sources]
		.map(([file, source]) => ({ file, source, score: nameScore(file, source, names) }))
		.sort((a, b) => b.score - a.score)
		.slice(0, MAX_CANDIDATES);
	if (!shortlist.length) {
		return null;
	}

	const infos = await fetchImageInfo(
		shortlist.map((item) => item.file),
		signal
	);
	const ranked = shortlist
		.flatMap(({ file, source }) => {
			const info = infos.get(file);
			const photo = info ? toPhoto(info) : null;
			if (!info || !photo) {
				return [];
			}
			const score = scorePhoto(
				{
					file,
					source,
					width: photo.width,
					height: photo.height,
					mime: info.mime ?? '',
					description: plainText(info.extmetadata?.ImageDescription?.value).slice(0, 400)
				},
				names
			);
			return score !== null && score >= MIN_SCORE ? [{ photo, score }] : [];
		})
		.sort((a, b) => b.score - a.score);
	return ranked[0]?.photo ?? null;
}

// --- Artículo de Wikipedia y elemento de Wikidata ---------------------------------------------

interface WikiPage {
	title: string;
	missing?: boolean;
	pageprops?: { wikibase_item?: string; disambiguation?: string };
	images?: Array<{ title: string }>;
	coordinates?: Array<{ lat: number; lon: number }>;
}

interface WikidataClaim {
	rank?: string;
	mainsnak?: { datavalue?: { value?: unknown } };
}

interface WikidataEntity {
	claims?: Record<string, WikidataClaim[] | undefined>;
}

interface Place {
	articleImages: string[];
	panoramas: string[];
	mainImages: string[];
}

function candidateTitles({ code, name }: Municipality): string[] {
	const province = provinceOfCode(code)?.name;
	const names = [...new Set([name, ...name.split('/').map((part) => part.trim())])].filter(Boolean);
	const titles = names.flatMap((item) => [
		item,
		`${item} (España)`,
		...(province ? [`${item} (${province})`] : [])
	]);
	// El artículo de Palma lleva el nombre completo.
	return code === '07040' ? ['Palma de Mallorca', ...titles] : titles;
}

async function suggestTitles(name: string, signal: AbortSignal): Promise<string[]> {
	const body = await fetchJson<unknown>(
		WIKIPEDIA_API,
		{ action: 'opensearch', search: name.split('/')[0], limit: '6', namespace: '0' },
		signal
	);
	const titles: unknown = Array.isArray(body) ? body[1] : null;
	return Array.isArray(titles)
		? titles.filter((title): title is string => typeof title === 'string')
		: [];
}

/**
 * Busca el artículo del municipio entre varios títulos. Hay demasiados homónimos (Arona,
 * Mérida, Toledo…) como para fiarse del título: tiene que coincidir el código INE de
 * Wikidata (P772) o, en su defecto, las coordenadas.
 */
async function findPlace(
	municipality: Municipality,
	titles: string[],
	signal: AbortSignal
): Promise<Place | null> {
	if (!titles.length) {
		return null;
	}
	const body = await fetchJson<{ query?: { pages?: WikiPage[] } }>(
		WIKIPEDIA_API,
		{
			action: 'query',
			titles: titles.join('|'),
			prop: 'pageprops|images|coordinates',
			ppprop: 'wikibase_item|disambiguation',
			// La lista viene por orden alfabético: con 40, una ciudad grande se quedaría en la «C».
			imlimit: 'max',
			colimit: 'max',
			redirects: '1'
		},
		signal
	);

	const pages = (body.query?.pages ?? []).filter(
		(page) => !page.missing && page.pageprops && page.pageprops.disambiguation === undefined
	);
	const nearby = pages.filter((page) => isNear(page, municipality));
	const shortlist = (nearby.length ? nearby : pages).slice(0, 3);
	const ids = shortlist.flatMap((page) => page.pageprops?.wikibase_item ?? []);
	if (!shortlist.length || (!ids.length && !nearby.length)) {
		return null;
	}

	let entities: Record<string, WikidataEntity | undefined> = {};
	if (ids.length) {
		try {
			const data = await fetchJson<{ entities?: Record<string, WikidataEntity | undefined> }>(
				WIKIDATA_API,
				{ action: 'wbgetentities', ids: [...new Set(ids)].join('|'), props: 'claims' },
				signal
			);
			entities = data.entities ?? {};
		} catch (error) {
			// Con las coordenadas confirmadas bastan las imágenes del artículo.
			if (!nearby.length) {
				throw error;
			}
		}
	}

	const described = shortlist.map((page) => {
		const entity = entities[page.pageprops?.wikibase_item ?? ''];
		return { page, entity, ineCodes: stringClaims(entity, 'P772') };
	});
	const match =
		described.find((item) => item.ineCodes.some((code) => code.startsWith(municipality.code))) ??
		described.find((item) => !item.ineCodes.length && nearby.includes(item.page));
	if (!match) {
		return null;
	}

	return {
		articleImages: (match.page.images ?? []).map((image) => image.title.replace(/^[^:]+:/, '')),
		panoramas: stringClaims(match.entity, 'P4291'),
		mainImages: stringClaims(match.entity, 'P18')
	};
}

function isNear(page: WikiPage, { latitude, longitude }: Municipality): boolean {
	const point = page.coordinates?.[0];
	if (!point || latitude === null || longitude === null) {
		return false;
	}
	const kmPerDegree = 111.2;
	const dLat = (point.lat - latitude) * kmPerDegree;
	const dLon = (point.lon - longitude) * kmPerDegree * Math.cos((latitude * Math.PI) / 180);
	return Math.hypot(dLat, dLon) <= SAME_PLACE_KM;
}

/** Valores de texto de una propiedad; los preferidos, delante. */
function stringClaims(entity: WikidataEntity | undefined, property: string): string[] {
	return (entity?.claims?.[property] ?? [])
		.filter((claim) => claim.rank !== 'deprecated')
		.sort((a, b) => Number(b.rank === 'preferred') - Number(a.rank === 'preferred'))
		.map((claim) => claim.mainsnak?.datavalue?.value)
		.filter((value): value is string => typeof value === 'string');
}

// --- Metadatos de Commons -----------------------------------------------------------------------

interface ImageInfo {
	url?: string;
	thumburl?: string;
	thumbwidth?: number;
	descriptionurl?: string;
	width?: number;
	height?: number;
	mime?: string;
	extmetadata?: Record<string, { value?: unknown } | undefined>;
}

interface Rename {
	from: string;
	to: string;
}

interface ImageInfoResponse {
	query?: {
		normalized?: Rename[];
		redirects?: Rename[];
		pages?: Array<{ title: string; imageinfo?: ImageInfo[] }>;
	};
}

async function fetchImageInfo(
	files: string[],
	signal: AbortSignal
): Promise<Map<string, ImageInfo>> {
	const { query } = await fetchJson<ImageInfoResponse>(
		COMMONS_API,
		{
			action: 'query',
			titles: files.map((file) => `File:${file}`).join('|'),
			prop: 'imageinfo',
			iiprop: 'url|size|mime|extmetadata',
			iiurlwidth: String(THUMB_WIDTH),
			iiextmetadatafilter: 'Artist|LicenseShortName|ImageDescription',
			iiextmetadatalanguage: 'es',
			redirects: '1'
		},
		signal
	);

	const byTitle = new Map<string, ImageInfo>();
	for (const page of query?.pages ?? []) {
		const info = page.imageinfo?.[0];
		if (info) {
			byTitle.set(page.title, info);
		}
	}
	const renamed = new Map<string, string>();
	for (const { from, to } of [...(query?.normalized ?? []), ...(query?.redirects ?? [])]) {
		renamed.set(from, to);
	}

	const result = new Map<string, ImageInfo>();
	for (const file of files) {
		// Un nombre puede normalizarse y además redirigir a otro archivo.
		let title = `File:${file}`;
		title = renamed.get(title) ?? title;
		title = renamed.get(title) ?? title;
		const info = byTitle.get(title);
		if (info) {
			result.set(file, info);
		}
	}
	return result;
}

function toPhoto(info: ImageInfo): MunicipalityPhoto | null {
	const url = safeUrl(info.thumburl ?? info.url, ['upload.wikimedia.org', 'thumb.wikimedia.org']);
	const pageUrl = safeUrl(info.descriptionurl, ['commons.wikimedia.org']);
	if (!url || !pageUrl || !info.width || !info.height) {
		return null;
	}

	const smallUrl = url.replace(/\/\d+px-/, `/${SMALL_WIDTH}px-`);
	return {
		url,
		urlWidth: info.thumbwidth ?? info.width,
		smallUrl: smallUrl !== url && info.width > SMALL_WIDTH ? smallUrl : null,
		width: info.width,
		height: info.height,
		author: plainText(info.extmetadata?.Artist?.value).slice(0, 80) || 'Autor en Commons',
		license: plainText(info.extmetadata?.LicenseShortName?.value).slice(0, 40) || 'Ver licencia',
		pageUrl
	};
}

function safeUrl(value: string | undefined, hosts: readonly string[]): string | null {
	if (!value) {
		return null;
	}
	try {
		const url = new URL(value, `https://${hosts[0]}`);
		return url.protocol === 'https:' && hosts.includes(url.hostname) ? url.href : null;
	} catch {
		return null;
	}
}

const ENTITIES: Record<string, string | undefined> = {
	amp: '&',
	lt: '<',
	gt: '>',
	quot: '"',
	apos: "'",
	nbsp: ' '
};

/** Commons devuelve HTML en autor y descripción. Svelte escapa después lo que quede. */
function plainText(value: unknown): string {
	if (typeof value !== 'string') {
		return '';
	}
	return value
		.replace(/<(style|script)\b[\s\S]*?<\/\1>/gi, ' ')
		.replace(/<[^>]*>/g, ' ')
		.replace(/&#(\d{1,6});/g, (_match, digits: string) => String.fromCodePoint(Number(digits)))
		.replace(/&([a-z]+);/gi, (match, name: string) => ENTITIES[name.toLowerCase()] ?? match)
		.replace(/\s+/g, ' ')
		.trim();
}

async function fetchJson<T>(
	endpoint: string,
	params: Record<string, string>,
	signal: AbortSignal
): Promise<T> {
	const query = new URLSearchParams({ ...params, format: 'json', formatversion: '2' });
	const { hostname } = new URL(endpoint);
	const response = await fetch(`${endpoint}?${query}`, {
		headers: {
			accept: 'application/json',
			'user-agent': env.WIKIMEDIA_USER_AGENT?.trim() || DEFAULT_USER_AGENT
		},
		signal: AbortSignal.any([signal, AbortSignal.timeout(REQUEST_TIMEOUT_MS)])
	});
	if (!response.ok) {
		await response.body?.cancel();
		throw new Error(`${hostname} respondió ${response.status}`);
	}

	const body: unknown = await response.json();
	// MediaWiki comunica sus fallos con un 200.
	if (body && typeof body === 'object' && 'error' in body) {
		throw new Error(`${hostname} devolvió un error: ${JSON.stringify(body.error).slice(0, 160)}`);
	}
	return body as T;
}
