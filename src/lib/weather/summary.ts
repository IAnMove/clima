import type { DailyWeather, HourlyWeather, WeatherReport } from '$lib/domain/weather';
import { joinList } from '$lib/utils/text';
import { addDays, weekdayName } from '$lib/utils/time';
import { formatMm, formatPercent, formatTemp, maxOf, sumHours, uvLevel, windName } from './format';

export interface WeatherSummary {
	today: string | null;
	tomorrow: string | null;
	week: string | null;
}

/** Redacta la previsión con los datos de AEMET. Cada frase aparece solo si hay dato detrás. */
export function buildSummary(place: string, report: WeatherReport, today: string): WeatherSummary {
	const tomorrowDate = addDays(today, 1);
	const todayDay = report.daily.find((day) => day.isoDate === today);
	const tomorrowDay = report.daily.find((day) => day.isoDate === tomorrowDate);
	const later = report.daily.filter((day) => day.isoDate > tomorrowDate);

	const hoursOf = (date: string) => report.hourly.filter((hour) => hour.isoTime.startsWith(date));

	return {
		today: todayDay ? describeToday(place, todayDay, hoursOf(today)) : null,
		tomorrow: tomorrowDay
			? describeTomorrow(tomorrowDay, todayDay ?? null, hoursOf(tomorrowDate))
			: null,
		week: later.length >= 2 ? describeWeek(later) : null
	};
}

function describeToday(place: string, day: DailyWeather, hours: HourlyWeather[]): string {
	const sky = skyPhrase(day.description);
	const range = temperatureRange(day);
	const opening = sky
		? `Hoy, ${sky} en ${place}${range ? `, con ${range}` : ''}.`
		: range
			? `Hoy se espera en ${place} ${range}.`
			: null;

	return sentences([
		opening,
		describeRain(day, hours),
		describeSnow(day, hours),
		describeWind(day, hours),
		day.uvMax !== null && day.uvMax >= 6 && Number(hours[0]?.isoTime.slice(11, 13) ?? 0) < 18
			? `El índice UV llega a ${day.uvMax} (${uvLevel(day.uvMax).label.toLowerCase()}), así que conviene protegerse del sol a mediodía.`
			: null
	]);
}

function describeTomorrow(
	day: DailyWeather,
	previous: DailyWeather | null,
	hours: HourlyWeather[]
): string {
	const sky = skyPhrase(day.description);
	const range = temperatureRange(day);
	return sentences([
		sky
			? `Mañana, ${sky}${range ? `, con ${range}` : ''}.`
			: range
				? `Mañana se espera ${range}.`
				: null,
		describeChange(day, previous),
		describeRain(day, hours),
		describeSnow(day, hours),
		describeWind(day, hours)
	]);
}

function describeWeek(days: DailyWeather[]): string {
	const withMax = days.filter(
		(day): day is DailyWeather & { maxTemperatureC: number } => day.maxTemperatureC !== null
	);
	const parts: Array<string | null> = [];

	if (withMax.length >= 2) {
		const warmest = withMax.reduce((a, b) => (b.maxTemperatureC > a.maxTemperatureC ? b : a));
		const coolest = withMax.reduce((a, b) => (b.maxTemperatureC < a.maxTemperatureC ? b : a));
		parts.push(
			warmest.maxTemperatureC - coolest.maxTemperatureC <= 2
				? `En los días siguientes las máximas apenas cambian y se quedan en torno a ${formatTemp(warmest.maxTemperatureC)}.`
				: `En los días siguientes, el más cálido será el ${weekdayName(warmest.isoDate)}, con ${formatTemp(warmest.maxTemperatureC)}, y el más fresco el ${weekdayName(coolest.isoDate)}, con ${formatTemp(coolest.maxTemperatureC)} de máxima.`
		);
	}

	const withRainData = days.filter((day) => day.precipitationProbabilityPercent !== null);
	const rainy = withRainData.filter((day) => (day.precipitationProbabilityPercent ?? 0) >= 50);
	if (rainy.length === withRainData.length && rainy.length > 2) {
		parts.push('La lluvia es probable todos los días.');
	} else if (rainy.length) {
		parts.push(
			`La lluvia es probable ${joinList(rainy.map((day) => `el ${weekdayName(day.isoDate)}`))}.`
		);
	} else if (withRainData.length) {
		parts.push(
			withRainData.some((day) => (day.precipitationProbabilityPercent ?? 0) >= 25)
				? 'Puede caer algo de lluvia, aunque ningún día supera el 50 % de probabilidad.'
				: 'No se esperan lluvias destacables.'
		);
	}

	const snowy = days.filter((day) => day.condition === 'snow');
	if (snowy.length) {
		parts.push(
			`Hay nieve prevista para ${joinList(snowy.map((day) => `el ${weekdayName(day.isoDate)}`))}.`
		);
	}

	return sentences(parts);
}

function temperatureRange(day: DailyWeather): string | null {
	const { maxTemperatureC: max, minTemperatureC: min } = day;
	if (max !== null && min !== null) {
		return `una máxima de ${formatTemp(max)} y una mínima de ${formatTemp(min)}`;
	}
	return max !== null
		? `una máxima de ${formatTemp(max)}`
		: min !== null
			? `una mínima de ${formatTemp(min)}`
			: null;
}

function describeChange(day: DailyWeather, previous: DailyWeather | null): string | null {
	if (day.maxTemperatureC === null || previous?.maxTemperatureC == null) {
		return null;
	}
	const change = Math.round(day.maxTemperatureC - previous.maxTemperatureC);
	if (Math.abs(change) < 3) {
		return null;
	}
	return `La máxima ${change > 0 ? 'sube' : 'baja'} ${Math.abs(change)} grados respecto a hoy.`;
}

function describeRain(day: DailyWeather, hours: HourlyWeather[]): string | null {
	const total = sumHours(hours, 'precipitationMm') ?? 0;
	const firstWet = hours.find((hour) => (hour.precipitationMm ?? 0) >= 0.1);
	if (firstWet && total >= 0.5) {
		const start = Number(firstWet.isoTime.slice(11, 13));
		const opening =
			firstWet !== hours[0]
				? `La lluvia puede llegar hacia ${hourPhrase(start)}`
				: start === 0
					? 'Lloverá desde la madrugada'
					: 'Hay lluvia prevista a esta hora';
		return `${opening} y pueden caer unos ${formatMm(total)} hasta el final del día.`;
	}

	// Con datos horarios la probabilidad se limita a lo que queda de día.
	const chance =
		maxOf(hours, (hour) => hour.precipitationProbabilityPercent) ??
		day.precipitationProbabilityPercent;
	if (chance === null) {
		return null;
	}
	if (chance >= 60) {
		return `La lluvia es probable, con un ${formatPercent(chance)}.`;
	}
	if (chance >= 25) {
		return `Puede caer algo de lluvia (${formatPercent(chance)} de probabilidad).`;
	}
	return 'No se espera lluvia.';
}

function describeSnow(day: DailyWeather, hours: HourlyWeather[]): string | null {
	const snow = sumHours(hours, 'snowMm') ?? 0;
	if (snow < 0.1 && day.condition !== 'snow') {
		return null;
	}
	return day.snowLevelM !== null
		? `Puede nevar, con la cota en torno a ${day.snowLevelM} metros.`
		: 'Puede nevar.';
}

function describeWind(day: DailyWeather, hours: HourlyWeather[]): string | null {
	const strongest = hours.reduce<HourlyWeather | null>(
		(best, hour) => ((hour.windKmh ?? -1) > (best?.windKmh ?? -1) ? hour : best),
		null
	);
	const speed = strongest?.windKmh ?? day.windKmh;
	if (speed === null || speed === undefined) {
		return null;
	}

	const gust = maxOf(hours, (hour) => hour.gustKmh) ?? day.gustKmh ?? 0;
	const name = windName(strongest?.windKmh != null ? strongest.windDirection : day.windDirection);
	const gusts = gust >= 40 ? `, con rachas de ${Math.round(gust)} km/h` : '';
	if (speed < 8 && !gusts) {
		return 'Apenas habrá viento.';
	}
	return `El viento${name ? ` del ${name}` : ''} soplará a unos ${Math.round(speed)} km/h${gusts}.`;
}

function hourPhrase(hour: number): string {
	return hour === 1 ? 'la 1:00' : `las ${hour}:00`;
}

/** Encaja la descripción de AEMET en una frase: «cielo despejado», «intervalos nubosos». */
export function skyPhrase(description: string | null): string | null {
	if (!description) {
		return null;
	}
	const text = description.charAt(0).toLocaleLowerCase('es-ES') + description.slice(1);
	return /^(despejado|poco nuboso|nuboso|muy nuboso|cubierto)/.test(text) ? `cielo ${text}` : text;
}

function sentences(parts: Array<string | null>): string {
	return parts.filter(Boolean).join(' ');
}
