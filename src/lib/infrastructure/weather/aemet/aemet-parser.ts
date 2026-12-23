import type { Municipality } from '$lib/domain/municipality';
import type {
	DailyWeather,
	DayPeriod,
	HourlyWeather,
	WeatherCondition,
	WindDirection
} from '$lib/domain/weather';
import { normalizeSearchValue } from '$lib/utils/text';
import { addDays, clockToMinutes, pad2 } from '$lib/utils/time';

type UnknownRecord = Record<string, unknown>;

/** AEMET publica «Ip» (inapreciable) cuando la lluvia no llega a 0,1 mm. */
const TRACE_PRECIPITATION_MM = 0.05;

export interface ForecastHeader {
	name: string | null;
	province: string | null;
	issuedAt: string | null;
}

export interface SunTimes {
	sunrise: string | null;
	sunset: string | null;
}

export function parseMunicipality(input: unknown): Municipality | null {
	const record = asRecord(input);
	if (!record) {
		return null;
	}

	const code = toMunicipalityCode(record.id) ?? toMunicipalityCode(record.id_old);
	const name = getString(record.nombre);
	if (!code || !name) {
		return null;
	}

	return {
		code,
		name,
		province: getString(record.provincia),
		latitude: toNumber(record.latitud_dec),
		longitude: toNumber(record.longitud_dec),
		altitudeM: toNumber(record.altitud),
		population: toNumber(record.num_hab)
	};
}

export function toMunicipalityCode(value: unknown): string | null {
	return getString(value)?.match(/^(?:id)?(\d{5})$/)?.[1] ?? null;
}

export function parseHeader(raw: unknown): ForecastHeader {
	const root = forecastRoot(raw);
	return {
		name: getString(root?.nombre),
		province: getString(root?.provincia),
		issuedAt: getString(root?.elaborado)
	};
}

export function parseSunTimes(raw: unknown): Map<string, SunTimes> {
	const result = new Map<string, SunTimes>();
	for (const day of forecastDays(raw)) {
		const date = getIsoDate(day.fecha);
		if (date) {
			result.set(date, { sunrise: getString(day.orto), sunset: getString(day.ocaso) });
		}
	}
	return result;
}

export function parseHourly(raw: unknown): HourlyWeather[] {
	const slots = new Map<string, HourlyWeather>();
	const sunTimes = parseSunTimes(raw);

	for (const day of forecastDays(raw)) {
		const date = getIsoDate(day.fecha);
		if (!date) {
			continue;
		}

		const each = (series: unknown, apply: (slot: HourlyWeather, entry: UnknownRecord) => void) => {
			for (const entry of asRecords(series)) {
				for (const isoTime of expandPeriod(date, entry.periodo)) {
					let slot = slots.get(isoTime);
					if (!slot) {
						slot = emptyHour(isoTime);
						slots.set(isoTime, slot);
					}
					apply(slot, entry);
				}
			}
		};

		each(day.temperatura, (slot, entry) => {
			slot.temperatureC = toNumber(entry.value);
		});
		each(day.sensTermica, (slot, entry) => {
			slot.feelsLikeC = toNumber(entry.value);
		});
		each(day.humedadRelativa, (slot, entry) => {
			slot.humidityPercent = toNumber(entry.value);
		});
		each(day.precipitacion, (slot, entry) => {
			slot.precipitationMm = toMillimetres(entry.value);
		});
		each(day.nieve, (slot, entry) => {
			slot.snowMm = toMillimetres(entry.value);
		});
		each(day.probPrecipitacion, (slot, entry) => {
			slot.precipitationProbabilityPercent = toNumber(entry.value);
		});
		each(day.probTormenta, (slot, entry) => {
			slot.stormProbabilityPercent = toNumber(entry.value);
		});
		each(day.vientoAndRachaMax, (slot, entry) => {
			// La serie alterna dos registros por hora: uno con el viento y otro con la racha.
			if ('velocidad' in entry) {
				slot.windKmh = toNumber(entry.velocidad);
				slot.windDirection = toWindDirection(entry.direccion);
			} else {
				slot.gustKmh = toNumber(entry.value);
			}
		});
		each(day.estadoCielo, (slot, entry) => {
			const code = getString(entry.value);
			slot.description = getString(entry.descripcion);
			slot.condition = toCondition(code, slot.description);
			slot.isNight = code?.endsWith('n') ?? slot.isNight;
		});
	}

	return [...slots.values()]
		.filter((slot) => slot.temperatureC !== null || slot.description !== null)
		.map((slot) => ({
			...slot,
			isNight: slot.isNight || isNightHour(slot.isoTime, sunTimes.get(slot.isoTime.slice(0, 10)))
		}))
		.sort((a, b) => a.isoTime.localeCompare(b.isoTime));
}

export function parseDaily(raw: unknown, sunTimes: Map<string, SunTimes>): DailyWeather[] {
	const result: DailyWeather[] = [];

	for (const day of forecastDays(raw)) {
		const isoDate = getIsoDate(day.fecha);
		if (!isoDate) {
			continue;
		}

		const temperature = asRecord(day.temperatura);
		const feelsLike = asRecord(day.sensTermica);
		const humidity = asRecord(day.humedadRelativa);
		const sky = pickDaySky(asRecords(day.estadoCielo));
		const wind = strongestWind(asRecords(day.viento));

		result.push({
			isoDate,
			minTemperatureC: toNumber(temperature?.minima),
			maxTemperatureC: toNumber(temperature?.maxima),
			minFeelsLikeC: toNumber(feelsLike?.minima),
			maxFeelsLikeC: toNumber(feelsLike?.maxima),
			minHumidityPercent: toNumber(humidity?.minima),
			maxHumidityPercent: toNumber(humidity?.maxima),
			precipitationProbabilityPercent: extreme(asRecords(day.probPrecipitacion), Math.max),
			windKmh: wind.speed,
			windDirection: wind.direction,
			gustKmh: extreme(asRecords(day.rachaMax), Math.max),
			uvMax: toNumber(day.uvMax),
			snowLevelM: extreme(asRecords(day.cotaNieveProv), Math.min),
			sunrise: sunTimes.get(isoDate)?.sunrise ?? null,
			sunset: sunTimes.get(isoDate)?.sunset ?? null,
			description: sky.description,
			condition: toCondition(sky.code, sky.description),
			periods: parsePeriods(day)
		});
	}

	return result.sort((a, b) => a.isoDate.localeCompare(b.isoDate));
}

/**
 * Tramos de 6 h o, si el día no los trae, de 12 h. En el día en curso AEMET rellena los
 * tramos ya pasados con ceros y sin estado del cielo, así que esos se descartan.
 */
function parsePeriods(day: UnknownRecord): DayPeriod[] {
	const all = asRecords(day.estadoCielo).flatMap((entry) => {
		const period = getString(entry.periodo);
		const match = period?.match(/^(\d{2})-(\d{2})$/);
		const description = getString(entry.descripcion);
		if (!period || !match || !description) {
			return [];
		}
		return [
			{
				period,
				startHour: Number(match[1]),
				endHour: Number(match[2]),
				description,
				code: getString(entry.value)
			}
		];
	});

	const ofLength = (hours: number) => all.filter((item) => item.endHour - item.startHour === hours);
	const chosen = ofLength(6).length ? ofLength(6) : ofLength(12);

	const at = (series: unknown, period: string): UnknownRecord | undefined =>
		asRecords(series).find((entry) => entry.periodo === period);
	const temperatures = asRecords(asRecord(day.temperatura)?.dato);

	return chosen
		.map(({ period, startHour, endHour, description, code }) => {
			const wind = at(day.viento, period);
			return {
				startHour,
				endHour,
				description,
				condition: toCondition(code, description),
				precipitationProbabilityPercent: toNumber(at(day.probPrecipitacion, period)?.value),
				windKmh: toNumber(wind?.velocidad),
				windDirection: toWindDirection(wind?.direccion),
				gustKmh: toNumber(at(day.rachaMax, period)?.value),
				temperatureC: toNumber(
					temperatures.find((entry) => toNumber(entry.hora) === endHour)?.value
				)
			};
		})
		.sort((a, b) => a.startHour - b.startHour);
}

/** El estado del día completo o, si no viene, el del tramo más representativo que quede. */
function pickDaySky(entries: UnknownRecord[]): { code: string | null; description: string | null } {
	const preference = ['00-24', undefined, '12-24', '00-12', '12-18', '06-12', '18-24', '00-06'];
	for (const period of preference) {
		const entry = entries.find(
			(item) => item.periodo === period && getString(item.descripcion) !== null
		);
		if (entry) {
			return { code: getString(entry.value), description: getString(entry.descripcion) };
		}
	}
	return { code: null, description: null };
}

function strongestWind(entries: UnknownRecord[]): {
	speed: number | null;
	direction: WindDirection | null;
} {
	let speed: number | null = null;
	let direction: WindDirection | null = null;
	for (const entry of entries) {
		const candidate = toNumber(entry.velocidad);
		if (candidate !== null && (speed === null || candidate > speed)) {
			speed = candidate;
			direction = toWindDirection(entry.direccion);
		}
	}
	return { speed, direction };
}

function extreme(
	entries: UnknownRecord[],
	pick: (...values: number[]) => number
): number | null {
	const values = entries
		.map((entry) => toNumber(entry.value))
		.filter((value): value is number => value !== null);
	return values.length ? pick(...values) : null;
}

/**
 * Convierte `"14"` en una hora y `"1901"` en el tramo de las 19 a la 1 del día siguiente
 * (la hora final no se incluye).
 */
function expandPeriod(date: string, value: unknown): string[] {
	const match = getString(value)?.match(/^(\d{2})(\d{2})?$/);
	if (!match) {
		return [];
	}

	const start = Number(match[1]);
	let end = match[2] === undefined ? start + 1 : Number(match[2]);
	if (end <= start) {
		end += 24;
	}

	const hours: string[] = [];
	for (let hour = start; hour < end; hour += 1) {
		const day = hour >= 24 ? addDays(date, 1) : date;
		hours.push(`${day}T${pad2(hour % 24)}:00:00`);
	}
	return hours;
}

function emptyHour(isoTime: string): HourlyWeather {
	return {
		isoTime,
		temperatureC: null,
		feelsLikeC: null,
		humidityPercent: null,
		precipitationProbabilityPercent: null,
		precipitationMm: null,
		snowMm: null,
		stormProbabilityPercent: null,
		windKmh: null,
		gustKmh: null,
		windDirection: null,
		description: null,
		condition: 'unknown',
		isNight: false
	};
}

function isNightHour(isoTime: string, sun: SunTimes | undefined): boolean {
	const minutes = Number(isoTime.slice(11, 13)) * 60 + 30;
	const sunrise = clockToMinutes(sun?.sunrise ?? null) ?? 7 * 60;
	const sunset = clockToMinutes(sun?.sunset ?? null) ?? 21 * 60;
	return minutes < sunrise || minutes >= sunset;
}

/** Códigos de estado del cielo de AEMET; la descripción queda como respaldo. */
function toCondition(code: string | null, description: string | null): WeatherCondition {
	const numeric = Number(code?.match(/^\d+/)?.[0] ?? NaN);

	if (numeric === 11) return 'clear';
	if (numeric === 12 || numeric === 13 || numeric === 17) return 'partly';
	if (numeric >= 14 && numeric <= 16) return 'cloudy';
	if ((numeric >= 23 && numeric <= 26) || (numeric >= 43 && numeric <= 46)) return 'rain';
	if ((numeric >= 33 && numeric <= 36) || (numeric >= 71 && numeric <= 74)) return 'snow';
	if (numeric >= 51 && numeric <= 64) return 'storm';
	if (numeric >= 81 && numeric <= 83) return 'fog';

	const text = normalizeSearchValue(description ?? '');
	if (text.includes('torment')) return 'storm';
	if (text.includes('nieve') || text.includes('granizo')) return 'snow';
	if (/lluv|chubasc|precipit/.test(text)) return 'rain';
	if (/niebla|bruma|calima/.test(text)) return 'fog';
	if (/despej|solead/.test(text)) return 'clear';
	if (/poco nuboso|intervalos|nubes altas/.test(text)) return 'partly';
	if (/nub|cubierto/.test(text)) return 'cloudy';
	return 'unknown';
}

const WIND_DIRECTIONS: ReadonlySet<string> = new Set<WindDirection>([
	'N', 'NE', 'E', 'SE', 'S', 'SO', 'O', 'NO', 'C'
]);

function toWindDirection(value: unknown): WindDirection | null {
	const text = getString(value)?.toUpperCase() ?? '';
	return WIND_DIRECTIONS.has(text) ? (text as WindDirection) : null;
}

function toMillimetres(value: unknown): number | null {
	return getString(value)?.toLowerCase() === 'ip' ? TRACE_PRECIPITATION_MM : toNumber(value);
}

function forecastRoot(raw: unknown): UnknownRecord | null {
	return asRecord(Array.isArray(raw) ? raw[0] : raw);
}

function forecastDays(raw: unknown): UnknownRecord[] {
	return asRecords(asRecord(forecastRoot(raw)?.prediccion)?.dia);
}

function getIsoDate(value: unknown): string | null {
	return getString(value)?.match(/^\d{4}-\d{2}-\d{2}/)?.[0] ?? null;
}

function asRecord(value: unknown): UnknownRecord | null {
	return value && typeof value === 'object' && !Array.isArray(value)
		? (value as UnknownRecord)
		: null;
}

function asRecords(value: unknown): UnknownRecord[] {
	return Array.isArray(value)
		? value.map(asRecord).filter((item): item is UnknownRecord => item !== null)
		: [];
}

function getString(value: unknown): string | null {
	if (Array.isArray(value)) {
		return getString(value[0]);
	}
	return typeof value === 'string' ? value.trim() || null : null;
}

function toNumber(value: unknown): number | null {
	if (typeof value === 'number') {
		return Number.isFinite(value) ? value : null;
	}
	const text = getString(value);
	if (!text) {
		return null;
	}
	const parsed = Number(text.replace(',', '.'));
	return Number.isFinite(parsed) ? parsed : null;
}
