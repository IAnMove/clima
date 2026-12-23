import type { DailyWeather, HourlyWeather, WeatherReport } from '$lib/domain/weather';
import { formatKmh, formatMm, formatTemp, maxOf, sumHours, uvLevel } from './format';

export interface WeatherHighlight {
	id: 'storm' | 'rain' | 'snow' | 'wind' | 'heat' | 'cold' | 'uv';
	level: 'notice' | 'severe';
	title: string;
	detail: string;
}

/**
 * Situaciones que conviene destacar en las próximas 24 h. Los umbrales de lluvia y viento
 * siguen los términos que usa AEMET (lluvia fuerte a partir de 15 mm/h, rachas muy fuertes
 * a partir de 70 km/h), pero esto no equivale a un aviso oficial.
 */
export function buildHighlights(report: WeatherReport): WeatherHighlight[] {
	const hours = report.hourly.slice(0, 24);
	const today: DailyWeather | undefined = report.daily[0];
	const highlights: WeatherHighlight[] = [];

	const stormChance = maxOf(hours, (hour) => hour.stormProbabilityPercent) ?? 0;
	if (stormChance >= 40) {
		highlights.push({
			id: 'storm',
			level: stormChance >= 70 ? 'severe' : 'notice',
			title: 'Tormentas probables',
			detail: `Hasta un ${stormChance} % de probabilidad en las próximas 24 horas.`
		});
	}

	const rain = sumHours(hours, 'precipitationMm') ?? 0;
	const rainPeak = maxOf(hours, (hour) => hour.precipitationMm) ?? 0;
	if (rainPeak >= 15 || rain >= 30) {
		highlights.push({
			id: 'rain',
			level: rainPeak >= 30 || rain >= 60 ? 'severe' : 'notice',
			title: 'Lluvia intensa',
			detail: `Unos ${formatMm(rain)} en 24 horas, con ${formatMm(rainPeak)} en la hora de más lluvia.`
		});
	}

	const snow = sumHours(hours, 'snowMm') ?? 0;
	if (snow >= 1) {
		highlights.push({
			id: 'snow',
			level: snow >= 10 ? 'severe' : 'notice',
			title: 'Nieve prevista',
			detail: `Unos ${formatMm(snow)} de precipitación en forma de nieve en 24 horas.`
		});
	}

	const gust = Math.max(maxOf(hours, (hour) => hour.gustKmh) ?? 0, today?.gustKmh ?? 0);
	if (gust >= 60) {
		highlights.push({
			id: 'wind',
			level: gust >= 90 ? 'severe' : 'notice',
			title: gust >= 70 ? 'Rachas muy fuertes' : 'Rachas fuertes',
			detail: `El viento puede alcanzar ${formatKmh(gust)}.`
		});
	}

	const maxTemperature = highestTemperature(hours, today);
	if (maxTemperature !== null && maxTemperature >= 36) {
		highlights.push({
			id: 'heat',
			level: maxTemperature >= 40 ? 'severe' : 'notice',
			title: maxTemperature >= 40 ? 'Calor extremo' : 'Mucho calor',
			detail: `Se esperan ${formatTemp(maxTemperature)}. Bebe agua y evita el esfuerzo en las horas centrales.`
		});
	}

	const minTemperature = lowestTemperature(hours, today);
	if (minTemperature !== null && minTemperature <= 0) {
		highlights.push({
			id: 'cold',
			level: minTemperature <= -8 ? 'severe' : 'notice',
			title: minTemperature <= -8 ? 'Frío extremo' : 'Riesgo de heladas',
			detail: `Las temperaturas bajan hasta ${formatTemp(minTemperature)}.`
		});
	}

	const currentHour = Number(hours[0]?.isoTime.slice(11, 13) ?? 0);
	if (today?.uvMax && today.uvMax >= 6 && currentHour < 18) {
		const level = uvLevel(today.uvMax);
		highlights.push({
			id: 'uv',
			level: level.step >= 5 ? 'severe' : 'notice',
			title: `Índice UV ${level.label.toLowerCase()}`,
			detail: `Máximo de ${today.uvMax}. ${level.advice}.`
		});
	}

	return highlights.sort((a, b) => Number(b.level === 'severe') - Number(a.level === 'severe'));
}

/** Mandan las horas que quedan: la máxima y la mínima de hoy pueden haber pasado ya. */
function highestTemperature(hours: HourlyWeather[], today?: DailyWeather): number | null {
	return maxOf(hours, (hour) => hour.temperatureC) ?? today?.maxTemperatureC ?? null;
}

function lowestTemperature(hours: HourlyWeather[], today?: DailyWeather): number | null {
	const upcoming = hours
		.map((hour) => hour.temperatureC)
		.filter((value): value is number => value !== null);
	return upcoming.length ? Math.min(...upcoming) : (today?.minTemperatureC ?? null);
}
