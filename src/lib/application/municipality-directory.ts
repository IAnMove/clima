import type {
	Municipality,
	MunicipalityLink,
	ProvinceMunicipalities
} from '$lib/domain/municipality';
import { COMMON_ALIASES, FEATURED_MUNICIPALITIES } from '$lib/geo/featured-municipalities';
import { formatMunicipalityName, municipalitySlugAliases } from '$lib/geo/municipality-names';
import { PROVINCES, provinceOfCode } from '$lib/geo/territory';
import { normalizeSearchValue, toSlug } from '$lib/utils/text';

/** Cómo se llegó al municipio: por su URL propia, por otro nombre o por un nombre incompleto. */
export type MatchKind = 'exact' | 'alias' | 'partial';

export type MunicipalityResolution =
	| { kind: 'resolved'; municipality: Municipality; match: MatchKind }
	| { kind: 'ambiguous'; candidates: Municipality[] }
	| {
			kind: 'not_found';
			suggestions: Municipality[];
			provinceSuggestions: ProvinceMunicipalities[];
	  };

export interface ResolveMunicipalityInput {
	slug: string;
	code?: string | null;
	province?: string | null;
}

interface Entry {
	municipality: Municipality;
	slug: string;
	aliases: string[];
	/** Nombres normalizados sobre los que se busca. */
	keys: string[];
}

/**
 * Índice inmutable de municipios. Se construye con el maestro de AEMET o, si no hay
 * maestro, con la lista propia de municipios principales (`complete = false`).
 */
export class MunicipalityDirectory {
	private readonly entries: Entry[];
	private readonly byCode = new Map<string, Entry>();
	private readonly bySlug = new Map<string, Entry[]>();
	private readonly byAlias = new Map<string, Entry[]>();
	private readonly byProvince = new Map<string, Entry[]>();
	/** Código del municipio principal que se queda con la URL limpia de su nombre. */
	private readonly featuredBySlug = new Map<string, string>();

	private constructor(
		municipalities: Municipality[],
		readonly complete: boolean
	) {
		const featuredNames = matchFeatured(municipalities);

		this.entries = municipalities.map((raw) => {
			const name = featuredNames.get(raw.code) ?? formatMunicipalityName(raw.name);
			const slug = toSlug(name);
			const aliases = municipalitySlugAliases(raw.name, name);
			return {
				municipality: { ...raw, name, province: provinceOfCode(raw.code)?.name ?? raw.province },
				slug,
				aliases,
				keys: [...new Set([slug, ...aliases].map((item) => item.replace(/-/g, ' ')))]
			};
		});

		for (const entry of this.entries) {
			const { code } = entry.municipality;
			this.byCode.set(code, entry);
			push(this.bySlug, entry.slug, entry);
			push(this.byProvince, code.slice(0, 2), entry);
			for (const alias of entry.aliases) {
				push(this.byAlias, alias, entry);
			}
			if (featuredNames.has(code)) {
				this.featuredBySlug.set(entry.slug, code);
			}
		}

		for (const [alias, code] of Object.entries(COMMON_ALIASES)) {
			const entry = this.byCode.get(code);
			if (entry && !this.byAlias.get(alias)?.includes(entry)) {
				push(this.byAlias, alias, entry);
			}
		}
	}

	static fromMaster(municipalities: Municipality[]): MunicipalityDirectory {
		return new MunicipalityDirectory(municipalities, true);
	}

	static fromFeatured(): MunicipalityDirectory {
		return new MunicipalityDirectory(
			FEATURED_MUNICIPALITIES.map(({ code, name }) => ({
				code,
				name,
				province: provinceOfCode(code)?.name ?? null,
				latitude: null,
				longitude: null,
				altitudeM: null,
				population: null
			})),
			false
		);
	}

	get size(): number {
		return this.entries.length;
	}

	find(code: string): Municipality | null {
		return this.byCode.get(code)?.municipality ?? null;
	}

	/** `/oviedo`, o `/nombre?code=XXXXX` solo si hay otro municipio con derecho a ese nombre. */
	pathOf(municipality: Pick<Municipality, 'code' | 'name'>): string {
		const slug = toSlug(municipality.name);
		const owner = this.featuredBySlug.get(slug);
		const isOwner = owner
			? owner === municipality.code
			: this.complete && this.bySlug.get(slug)?.length === 1 && this.byCode.has(municipality.code);
		return isOwner ? `/${slug}` : `/${slug}?code=${municipality.code}`;
	}

	linkOf(municipality: Municipality): MunicipalityLink {
		return {
			code: municipality.code,
			name: municipality.name,
			province: municipality.province,
			path: this.pathOf(municipality)
		};
	}

	resolve(input: ResolveMunicipalityInput): MunicipalityResolution {
		const byCode = input.code ? this.byCode.get(input.code) : undefined;
		if (byCode) {
			return { kind: 'resolved', municipality: byCode.municipality, match: 'exact' };
		}

		const slug = toSlug(input.slug);
		if (!slug) {
			return { kind: 'not_found', suggestions: [], provinceSuggestions: [] };
		}

		const provinceFilter = normalizeSearchValue(input.province ?? '');
		const inProvince = (entry: Entry): boolean =>
			!provinceFilter ||
			normalizeSearchValue(entry.municipality.province ?? '').includes(provinceFilter);

		const owner = this.byCode.get(this.featuredBySlug.get(slug) ?? '');
		if (owner && inProvince(owner)) {
			return { kind: 'resolved', municipality: owner.municipality, match: 'exact' };
		}

		const primary = (this.bySlug.get(slug) ?? []).filter(inProvince);
		if (primary.length) {
			return toResolution(primary, 'exact');
		}

		const alias = (this.byAlias.get(slug) ?? []).filter(inProvince);
		if (alias.length) {
			return toResolution(alias, 'alias');
		}

		const query = slug.replace(/-/g, ' ');
		const partial = this.entries.filter(
			(entry) => inProvince(entry) && entry.keys.some((key) => key.includes(query))
		);
		// Solo se acepta un nombre incompleto si no deja lugar a dudas.
		if (this.complete && query.length >= 4 && partial.length === 1) {
			return { kind: 'resolved', municipality: partial[0].municipality, match: 'partial' };
		}

		const suggestions = this.search(query, 12);
		return {
			kind: 'not_found',
			suggestions: suggestions.length ? suggestions : this.search(query.slice(0, 4), 12),
			provinceSuggestions: this.suggestProvinces(query)
		};
	}

	/** Búsqueda ordenada: nombre exacto, comienzo del nombre, comienzo de palabra, contenido. */
	search(rawQuery: string, limit: number, provinceCode?: string): Municipality[] {
		const query = normalizeSearchValue(rawQuery);
		if (!query) {
			return [];
		}

		const pool = provinceCode ? (this.byProvince.get(provinceCode) ?? []) : this.entries;
		const matches: Array<{ entry: Entry; rank: number }> = [];
		for (const entry of pool) {
			const rank = rankMatch(entry.keys, query);
			if (rank !== null) {
				matches.push({ entry, rank });
			}
		}

		return matches
			.sort(
				(a, b) =>
					a.rank - b.rank || this.compareRelevance(a.entry.municipality, b.entry.municipality)
			)
			.slice(0, limit)
			.map((item) => item.entry.municipality);
	}

	/** Todos los municipios de una provincia, por orden alfabético. */
	listProvince(provinceCode: string): Municipality[] {
		return (this.byProvince.get(provinceCode) ?? [])
			.map((entry) => entry.municipality)
			.sort((a, b) => a.name.localeCompare(b.name, 'es'));
	}

	/** Los más relevantes de una o varias provincias; las capitales van primero. */
	highlights(provinceCodes: readonly string[], limit: number): Municipality[] {
		const capitals = new Set(
			PROVINCES.filter((item) => provinceCodes.includes(item.code)).map((item) => item.capitalCode)
		);
		return provinceCodes
			.flatMap((code) => this.byProvince.get(code) ?? [])
			.map((entry) => entry.municipality)
			.sort(
				(a, b) =>
					Number(capitals.has(b.code)) - Number(capitals.has(a.code)) || this.compareRelevance(a, b)
			)
			.slice(0, limit);
	}

	/** Los más cercanos en línea recta o, sin coordenadas, los principales de la misma provincia. */
	nearby(
		target: Municipality,
		limit: number
	): Array<{ municipality: Municipality; distanceKm: number | null }> {
		const { latitude, longitude } = target;
		if (latitude !== null && longitude !== null) {
			const ranked: Array<{ municipality: Municipality; distanceKm: number }> = [];
			for (const { municipality } of this.entries) {
				if (
					municipality.code === target.code ||
					municipality.latitude === null ||
					municipality.longitude === null
				) {
					continue;
				}
				ranked.push({
					municipality,
					distanceKm: distanceKm(
						latitude,
						longitude,
						municipality.latitude,
						municipality.longitude
					)
				});
			}
			if (ranked.length) {
				return ranked.sort((a, b) => a.distanceKm - b.distanceKm).slice(0, limit);
			}
		}

		return this.highlights([target.code.slice(0, 2)], limit + 1)
			.filter((item) => item.code !== target.code)
			.slice(0, limit)
			.map((municipality) => ({ municipality, distanceKm: null }));
	}

	/** Otros municipios con exactamente el mismo nombre. */
	homonyms(target: Municipality): Municipality[] {
		return (this.bySlug.get(toSlug(target.name)) ?? [])
			.map((entry) => entry.municipality)
			.filter((item) => item.code !== target.code);
	}

	private compareRelevance(a: Municipality, b: Municipality): number {
		const featured = Number(this.isFeatured(b)) - Number(this.isFeatured(a));
		const population = (b.population ?? 0) - (a.population ?? 0);
		return population || featured || a.name.localeCompare(b.name, 'es');
	}

	private isFeatured(municipality: Municipality): boolean {
		return this.featuredBySlug.get(toSlug(municipality.name)) === municipality.code;
	}

	private suggestProvinces(query: string): ProvinceMunicipalities[] {
		return PROVINCES.filter((item) =>
			[item.slug, ...item.aliases].some((slug) => slug.replace(/-/g, ' ').includes(query))
		)
			.slice(0, 5)
			.map((item) => {
				const municipalities = this.listProvince(item.code);
				return {
					province: item.name,
					totalMunicipalities: municipalities.length,
					municipalities: municipalities.slice(0, 30).map((entry) => this.linkOf(entry))
				};
			});
	}
}

function toResolution(entries: Entry[], match: MatchKind): MunicipalityResolution {
	return entries.length === 1
		? { kind: 'resolved', municipality: entries[0].municipality, match }
		: { kind: 'ambiguous', candidates: entries.map((entry) => entry.municipality) };
}

/**
 * Empareja la lista de principales con el maestro. Si un código no corresponde al nombre
 * esperado se busca el nombre dentro de la provincia, y si tampoco aparece se descarta:
 * nunca se rebautiza un municipio por un código mal escrito.
 */
function matchFeatured(municipalities: Municipality[]): Map<string, string> {
	const byCode = new Map(municipalities.map((item) => [item.code, item]));
	const names = new Map<string, string>();

	for (const { code, name } of FEATURED_MUNICIPALITIES) {
		const slug = toSlug(name);
		const candidate = byCode.get(code);
		if (candidate && isSamePlace(candidate, slug)) {
			names.set(code, name);
			continue;
		}

		const provinceCode = code.slice(0, 2);
		const replacement = municipalities.find(
			(item) => item.code.startsWith(provinceCode) && slugsOf(item).includes(slug)
		);
		if (replacement) {
			names.set(replacement.code, name);
		}
		console.warn(
			`Municipio principal ${code} (${name}) no coincide con el maestro de AEMET` +
				(replacement ? `; se usa ${replacement.code}` : '')
		);
	}

	return names;
}

function slugsOf(municipality: Municipality): string[] {
	const display = formatMunicipalityName(municipality.name);
	return [toSlug(display), ...municipalitySlugAliases(municipality.name, display)];
}

function isSamePlace(municipality: Municipality, featuredSlug: string): boolean {
	return slugsOf(municipality).some(
		(slug) =>
			slug === featuredSlug ||
			slug.startsWith(`${featuredSlug}-`) ||
			featuredSlug.startsWith(`${slug}-`) ||
			COMMON_ALIASES[slug] === municipality.code
	);
}

function push<K, V>(map: Map<K, V[]>, key: K, value: V): void {
	const list = map.get(key);
	if (list) {
		list.push(value);
	} else {
		map.set(key, [value]);
	}
}

function rankMatch(keys: string[], query: string): number | null {
	let best: number | null = null;
	for (const key of keys) {
		const index = key.indexOf(query);
		if (index < 0) {
			continue;
		}
		const rank =
			key === query ? 0 : index === 0 ? 1 : key.includes(` ${query}`) ? 2 : 3;
		best = best === null ? rank : Math.min(best, rank);
	}
	return best;
}

function distanceKm(latA: number, lonA: number, latB: number, lonB: number): number {
	const toRad = Math.PI / 180;
	const dLat = (latB - latA) * toRad;
	const dLon = (lonB - lonA) * toRad;
	const h =
		Math.sin(dLat / 2) ** 2 +
		Math.cos(latA * toRad) * Math.cos(latB * toRad) * Math.sin(dLon / 2) ** 2;
	return 6371 * 2 * Math.asin(Math.min(1, Math.sqrt(h)));
}
