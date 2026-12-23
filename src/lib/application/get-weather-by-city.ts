import type { Municipality, ProvinceMunicipalities } from '$lib/domain/municipality';
import type { WeatherProvider } from '$lib/domain/ports/weather-provider';
import type { WeatherReport } from '$lib/domain/weather';
import { formatMunicipalityName } from '$lib/geo/municipality-names';
import { provinceOfCode } from '$lib/geo/territory';
import { labelFromSlug } from '$lib/utils/text';
import { getDirectory } from './get-directory';
import type { MatchKind, MunicipalityDirectory } from './municipality-directory';

export interface GetWeatherByCityInput {
	citySlug: string;
	code?: string | null;
	province?: string | null;
}

export type GetWeatherByCityResult =
	| {
			status: 'ok';
			municipality: Municipality;
			/** `false` si el municipio no se ha podido contrastar con el maestro. */
			verified: boolean;
			match: MatchKind;
			/** `null` cuando AEMET no responde y no hay copia en caché. */
			report: WeatherReport | null;
			directory: MunicipalityDirectory;
	  }
	| { status: 'ambiguous'; candidates: Municipality[]; directory: MunicipalityDirectory }
	| {
			status: 'not_found';
			suggestions: Municipality[];
			provinceSuggestions: ProvinceMunicipalities[];
			directory: MunicipalityDirectory;
	  }
	/** Sin maestro no se puede saber si el municipio existe. */
	| { status: 'unavailable'; directory: MunicipalityDirectory };

export async function getWeatherByCity(
	provider: WeatherProvider,
	input: GetWeatherByCityInput
): Promise<GetWeatherByCityResult> {
	const directory = await getDirectory(provider);
	const code = input.code?.trim().match(/^\d{5}$/)?.[0] ?? null;

	const target = pickTarget(directory, code, input);
	if (target.status !== 'ok') {
		return target;
	}

	let report: WeatherReport | null = null;
	try {
		report = await provider.getWeather(target.municipality.code);
	} catch (error) {
		console.error(
			`Sin predicción para ${target.municipality.code}:`,
			error instanceof Error ? error.message : error
		);
	}

	const officialName = report?.location.name;
	return {
		...target,
		municipality:
			!target.verified && officialName
				? { ...target.municipality, name: formatMunicipalityName(officialName) }
				: target.municipality,
		verified: target.verified || Boolean(officialName),
		report
	};
}

type Target =
	| {
			status: 'ok';
			municipality: Municipality;
			verified: boolean;
			match: MatchKind;
			directory: MunicipalityDirectory;
	  }
	| Exclude<GetWeatherByCityResult, { status: 'ok' }>;

function pickTarget(
	directory: MunicipalityDirectory,
	code: string | null,
	input: GetWeatherByCityInput
): Target {
	const province = code ? provinceOfCode(code) : null;
	if (code && province && !directory.complete && !directory.find(code)) {
		// Enlace con código INE plausible y sin maestro para comprobarlo: se intenta igualmente.
		return {
			status: 'ok',
			verified: false,
			match: 'exact',
			directory,
			municipality: {
				code,
				name: labelFromSlug(input.citySlug),
				province: province.name,
				latitude: null,
				longitude: null,
				altitudeM: null,
				population: null
			}
		};
	}

	const resolution = directory.resolve({ slug: input.citySlug, code, province: input.province });
	switch (resolution.kind) {
		case 'resolved':
			return {
				status: 'ok',
				verified: true,
				match: resolution.match,
				municipality: resolution.municipality,
				directory
			};
		case 'ambiguous':
			return { status: 'ambiguous', candidates: resolution.candidates, directory };
		case 'not_found':
			return directory.complete
				? {
						status: 'not_found',
						suggestions: resolution.suggestions,
						provinceSuggestions: resolution.provinceSuggestions,
						directory
					}
				: { status: 'unavailable', directory };
	}
}
