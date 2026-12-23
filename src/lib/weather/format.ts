import type { HourlyWeather, WeatherCondition, WindDirection } from '$lib/domain/weather';

const NO_DATA = '–';

const decimal = new Intl.NumberFormat('es-ES', { maximumFractionDigits: 1 });
const integer = new Intl.NumberFormat('es-ES', { maximumFractionDigits: 0 });

export function formatInteger(value: number): string {
	return integer.format(value);
}

export function formatTemp(value: number | null | undefined): string {
	if (value === null || value === undefined) {
		return NO_DATA;
	}
	const rounded = Math.round(value);
	return `${rounded < 0 ? '−' : ''}${Math.abs(rounded)}°`;
}

export function formatPercent(value: number | null | undefined): string {
	return value === null || value === undefined ? NO_DATA : `${Math.round(value)} %`;
}

export function formatKmh(value: number | null | undefined): string {
	return value === null || value === undefined ? NO_DATA : `${Math.round(value)} km/h`;
}

export function formatMm(value: number | null | undefined): string {
	if (value === null || value === undefined) {
		return NO_DATA;
	}
	return value > 0 && value < 0.1 ? '<0,1 mm' : `${decimal.format(value)} mm`;
}

const WIND_NAMES: Record<WindDirection, string> = {
	N: 'norte',
	NE: 'noreste',
	E: 'este',
	SE: 'sureste',
	S: 'sur',
	SO: 'suroeste',
	O: 'oeste',
	NO: 'noroeste',
	C: 'calma'
};

const WIND_DEGREES: Record<Exclude<WindDirection, 'C'>, number> = {
	N: 0, NE: 45, E: 90, SE: 135, S: 180, SO: 225, O: 270, NO: 315
};

/** «norte», «suroeste»… `null` si no hay dirección o hay calma. */
export function windName(direction: WindDirection | null | undefined): string | null {
	return direction && direction !== 'C' ? WIND_NAMES[direction] : null;
}

/** Grados desde los que sopla el viento, para orientar la flecha. */
export function windDegrees(direction: WindDirection | null | undefined): number | null {
	return direction && direction !== 'C' ? WIND_DEGREES[direction] : null;
}

export interface UvLevel {
	label: string;
	/** De 1 (bajo) a 5 (extremo), según la escala de la OMS. */
	step: 1 | 2 | 3 | 4 | 5;
	advice: string;
}

export function uvLevel(uv: number): UvLevel {
	if (uv >= 11) return { label: 'Extremo', step: 5, advice: 'Evita el sol en las horas centrales' };
	if (uv >= 8) return { label: 'Muy alto', step: 4, advice: 'Sombra, crema y gorra a mediodía' };
	if (uv >= 6) return { label: 'Alto', step: 3, advice: 'Protégete a mediodía' };
	if (uv >= 3) return { label: 'Moderado', step: 2, advice: 'Crema si vas a estar fuera' };
	return { label: 'Bajo', step: 1, advice: 'No hace falta protección' };
}

const CONDITION_LABELS: Record<WeatherCondition, string> = {
	clear: 'Despejado',
	partly: 'Intervalos nubosos',
	cloudy: 'Nuboso',
	rain: 'Lluvia',
	snow: 'Nieve',
	storm: 'Tormenta',
	fog: 'Niebla',
	unknown: 'Estado del cielo sin datos'
};

export function skyLabel(description: string | null, condition: WeatherCondition): string {
	return description ?? CONDITION_LABELS[condition];
}

/** Suma de una serie horaria; `null` si no hay ningún dato. */
export function sumHours(
	hours: HourlyWeather[],
	field: 'precipitationMm' | 'snowMm'
): number | null {
	const values = hours
		.map((hour) => hour[field])
		.filter((value): value is number => value !== null);
	return values.length ? values.reduce((total, value) => total + value, 0) : null;
}

/** Máximo de un campo numérico; `null` si no hay ningún dato. */
export function maxOf<T>(items: T[], read: (item: T) => number | null): number | null {
	const values = items.map(read).filter((value): value is number => value !== null);
	return values.length ? Math.max(...values) : null;
}

/**
 * Color de una temperatura: escala divergente azul – gris – naranja centrada en 16°.
 * Siempre acompaña a la cifra, nunca la sustituye.
 */
export function temperatureColor(celsius: number): string {
	const distance = Math.max(-1, Math.min(1, (celsius - 16) / 20));
	const pole = distance < 0 ? 'var(--temp-cold)' : 'var(--temp-warm)';
	return `color-mix(in oklab, ${pole} ${Math.round(Math.abs(distance) * 100)}%, var(--temp-mid))`;
}
