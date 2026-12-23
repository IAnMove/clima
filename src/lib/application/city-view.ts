import type { MunicipalityLink } from '$lib/domain/municipality';
import type { WeatherReport } from '$lib/domain/weather';
import { landscapeOf, type Landscape } from '$lib/geo/landscape';
import {
	communityOfProvince,
	communityPath,
	isAutonomousCity,
	provinceOfCode,
	provincePath,
	timeZoneOfCode
} from '$lib/geo/territory';
import { citySeo, provinceCrumbs, type Crumb, type PageSeo } from '$lib/seo';
import { formatDay, localClock } from '$lib/utils/time';
import { buildHighlights, type WeatherHighlight } from '$lib/weather/highlights';
import { skyMoment, type SkyMoment } from '$lib/weather/sky';
import { buildSummary, type WeatherSummary } from '$lib/weather/summary';
import type { GetWeatherByCityResult } from './get-weather-by-city';

const NEARBY_LIMIT = 12;

export interface NearbyLink extends MunicipalityLink {
	distanceKm: number | null;
}

export interface CityView {
	kind: 'city';
	code: string;
	name: string;
	path: string;
	province: { name: string; path: string };
	community: { name: string; path: string };
	altitudeM: number | null;
	population: number | null;
	/** Tipo de paisaje de la escena minimalista. */
	landscape: Landscape;
	latitude: number | null;
	longitude: number | null;
	crumbs: Crumb[];
	report: WeatherReport | null;
	/** Fecha de hoy en el municipio, `YYYY-MM-DD`. */
	today: string;
	issuedLabel: string | null;
	sky: SkyMoment;
	summary: WeatherSummary | null;
	highlights: WeatherHighlight[];
	nearby: NearbyLink[];
	homonyms: MunicipalityLink[];
	loadedAt: number;
}

export interface AmbiguousView {
	kind: 'ambiguous';
	name: string;
	candidates: MunicipalityLink[];
}

export function buildCityView(
	result: Extract<GetWeatherByCityResult, { status: 'ok' }>
): { view: CityView; seo: PageSeo } {
	const { municipality, directory, report, verified } = result;
	const { code, name } = municipality;
	const province = provinceOfCode(code);
	if (!province) {
		throw new Error(`Código INE sin provincia: ${code}`);
	}

	const community = communityOfProvince(province);
	const path = directory.pathOf(municipality);
	const parentCrumbs = provinceCrumbs(province);
	const crumbs = [
		// En Ceuta y Melilla el nivel de provincia no aporta nada entre ciudad y municipio.
		...(isAutonomousCity(province) ? parentCrumbs.slice(0, 2) : parentCrumbs),
		{ name, path }
	];

	const now = new Date();
	const clock = localClock(now, timeZoneOfCode(code));
	const today = report?.daily.find((day) => day.isoDate === clock.date);

	const view: CityView = {
		kind: 'city',
		code,
		name,
		path,
		province: { name: province.name, path: provincePath(province) },
		community: { name: community.name, path: communityPath(community) },
		altitudeM: municipality.altitudeM,
		population: municipality.population,
		landscape: landscapeOf(municipality),
		latitude: municipality.latitude,
		longitude: municipality.longitude,
		crumbs,
		report,
		today: clock.date,
		issuedLabel: issuedLabel(report?.issuedAt ?? null, clock.date),
		sky: skyMoment(clock.hour * 60 + clock.minute, today?.sunrise, today?.sunset),
		summary: report ? buildSummary(name, report, clock.date) : null,
		highlights: report ? buildHighlights(report) : [],
		nearby: directory
			.nearby(municipality, NEARBY_LIMIT)
			.map(({ municipality: item, distanceKm }) => ({ ...directory.linkOf(item), distanceKm })),
		homonyms: directory.homonyms(municipality).map((item) => directory.linkOf(item)),
		loadedAt: now.getTime()
	};

	return {
		view,
		seo: citySeo({
			name,
			path,
			province,
			crumbs,
			latitude: municipality.latitude,
			longitude: municipality.longitude,
			altitudeM: municipality.altitudeM,
			report,
			verified
		})
	};
}

/** «las 18:52» o «las 18:52 del 22 de febrero» si la elaboró otro día. */
function issuedLabel(issuedAt: string | null, today: string): string | null {
	const match = issuedAt?.match(/^(\d{4}-\d{2}-\d{2})T(\d{2}):(\d{2})/);
	if (!match) {
		return null;
	}
	const [, date, hour, minute] = match;
	const time = `${hour === '01' ? 'la' : 'las'} ${Number(hour)}:${minute}`;
	return date === today ? time : `${time} del ${formatDay(date, { day: 'numeric', month: 'long' })}`;
}
