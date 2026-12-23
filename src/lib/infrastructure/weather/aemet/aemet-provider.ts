import type { Municipality } from '$lib/domain/municipality';
import type { WeatherProvider } from '$lib/domain/ports/weather-provider';
import type { WeatherReport } from '$lib/domain/weather';
import { timeZoneOfCode } from '$lib/geo/territory';
import { SwrCache } from '$lib/infrastructure/cache/swr-cache';
import { localClock, pad2 } from '$lib/utils/time';
import { AemetClient, AemetError } from './aemet-client';
import {
	parseDaily,
	parseHeader,
	parseHourly,
	parseMunicipality,
	parseSunTimes
} from './aemet-parser';

const MINUTE_MS = 60_000;
const HOUR_MS = 60 * MINUTE_MS;

/** AEMET actualiza la predicción municipal unas pocas veces al día. */
const WEATHER_TTL_MS = 20 * MINUTE_MS;
/** Si solo llegó una de las dos predicciones se vuelve a intentar pronto. */
const PARTIAL_WEATHER_TTL_MS = 2 * MINUTE_MS;
/** La predicción horaria cubre 48 h: medio día de margen sigue siendo útil si AEMET cae. */
const WEATHER_STALE_MS = 12 * HOUR_MS;
/** Un informe ocupa unos 40 KB, así que la caché completa ronda los 16 MB. */
const MAX_WEATHER_ENTRIES = 400;
const MUNICIPALITIES_TTL_MS = 24 * HOUR_MS;
const MUNICIPALITIES_STALE_MS = 30 * 24 * HOUR_MS;
const FAILURE_BACKOFF_MS = 30_000;

export class AemetWeatherProvider implements WeatherProvider {
	readonly id = 'aemet';

	private readonly municipalities = new SwrCache<Municipality[]>({
		ttlMs: MUNICIPALITIES_TTL_MS,
		staleMs: MUNICIPALITIES_STALE_MS,
		errorTtlMs: FAILURE_BACKOFF_MS,
		maxEntries: 1
	});
	private readonly reports = new SwrCache<WeatherReport>({
		ttlMs: (report) =>
			report.hourly.length && report.daily.length ? WEATHER_TTL_MS : PARTIAL_WEATHER_TTL_MS,
		staleMs: WEATHER_STALE_MS,
		errorTtlMs: FAILURE_BACKOFF_MS,
		maxEntries: MAX_WEATHER_ENTRIES
	});

	constructor(private readonly client: AemetClient = new AemetClient()) {}

	listMunicipalities(): Promise<Municipality[]> {
		return this.municipalities.get('all', async () => {
			const raw = await this.client.getMunicipalitiesRaw();
			const parsed = raw
				.map(parseMunicipality)
				.filter((item): item is Municipality => item !== null);

			if (!parsed.length) {
				// Un maestro vacío es un fallo: se sigue sirviendo el anterior.
				throw new AemetError('AEMET devolvió un maestro de municipios vacío');
			}
			return parsed;
		});
	}

	async getWeather(code: string): Promise<WeatherReport> {
		const report = await this.reports.get(code, () => this.fetchReport(code));
		const current = fromNow(report, new Date());
		if (!current) {
			throw new AemetError(`La predicción de ${code} en caché ya no cubre la fecha actual`);
		}
		return current;
	}

	peekWeather(code: string): WeatherReport | null {
		const report = this.reports.peek(code);
		return report ? fromNow(report, new Date()) : null;
	}

	private async fetchReport(code: string): Promise<WeatherReport> {
		const [hourlyResult, dailyResult] = await Promise.allSettled([
			this.client.getHourlyForecastRaw(code),
			this.client.getDailyForecastRaw(code)
		]);
		const hourlyRaw = hourlyResult.status === 'fulfilled' ? hourlyResult.value : null;
		const dailyRaw = dailyResult.status === 'fulfilled' ? dailyResult.value : null;

		const hourly = parseHourly(hourlyRaw);
		const daily = parseDaily(dailyRaw, parseSunTimes(hourlyRaw));

		if (!hourly.length && !daily.length) {
			throw dailyResult.status === 'rejected'
				? dailyResult.reason
				: new AemetError(`AEMET no devolvió predicción para ${code}`);
		}

		const previous = this.reports.peek(code);
		if (previous?.hourly.length && previous.daily.length && !(hourly.length && daily.length)) {
			// Mejor el informe completo anterior que uno nuevo a medias.
			throw new AemetError(`Predicción incompleta para ${code}`);
		}

		const header = parseHeader(dailyRaw ?? hourlyRaw);
		return {
			source: this.id,
			generatedAtIso: new Date().toISOString(),
			issuedAt: header.issuedAt,
			location: { code, name: header.name ?? '', province: header.province },
			current: null,
			hourly,
			daily
		};
	}
}

/** Recorta las horas y los días ya pasados y fija la hora actual del municipio. */
function fromNow(report: WeatherReport, now: Date): WeatherReport | null {
	const clock = localClock(now, timeZoneOfCode(report.location.code));
	const currentHour = `${clock.date}T${pad2(clock.hour)}`;
	const hourly = report.hourly.filter((hour) => hour.isoTime >= currentHour);
	const daily = report.daily.filter((day) => day.isoDate >= clock.date);

	if (!hourly.length && !daily.length) {
		return null;
	}

	return {
		...report,
		// AEMET puede publicar ya desde la hora siguiente: sirve como dato actual si es hoy.
		current: hourly[0]?.isoTime.startsWith(clock.date) ? hourly[0] : null,
		hourly,
		daily
	};
}
