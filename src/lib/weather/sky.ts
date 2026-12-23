import type { WeatherCondition } from '$lib/domain/weather';
import { clockToMinutes } from '$lib/utils/time';

export type DayPhase = 'night' | 'dawn' | 'day' | 'dusk';

export interface SkyMoment {
	phase: DayPhase;
	/** Recorrido del sol o de la luna de este (0) a oeste (1). */
	progress: number;
}

type Gradient = readonly [top: string, middle: string, bottom: string];

const TWILIGHT_MINUTES = 40;
const DAY_MINUTES = 24 * 60;

/** Sitúa un minuto del día respecto al orto y el ocaso. */
export function skyMoment(
	minutes: number,
	sunrise: string | null = null,
	sunset: string | null = null
): SkyMoment {
	const rise = clockToMinutes(sunrise) ?? 7 * 60 + 30;
	const set = clockToMinutes(sunset) ?? 20 * 60;

	const phase: DayPhase =
		Math.abs(minutes - rise) <= TWILIGHT_MINUTES
			? 'dawn'
			: Math.abs(minutes - set) <= TWILIGHT_MINUTES
				? 'dusk'
				: minutes > rise && minutes < set
					? 'day'
					: 'night';

	const progress =
		phase === 'night'
			? ((minutes - set + DAY_MINUTES) % DAY_MINUTES) / (DAY_MINUTES - (set - rise))
			: (minutes - rise) / (set - rise);

	return { phase, progress: Math.min(1, Math.max(0, progress)) };
}

/**
 * Degradados del cielo. Todos los tonos dan al menos 4,5:1 con texto blanco sin contar el
 * velo oscuro que la escena pone encima, así que el texto se lee también sin JavaScript.
 */
const NIGHT: Record<'open' | 'covered', Gradient> = {
	open: ['#050b1c', '#0d1b3a', '#1d2f57'],
	covered: ['#0a101c', '#161f30', '#273346']
};
const DAWN: Gradient = ['#1f2a55', '#5a3f6d', '#8c4f4f'];
const DUSK: Gradient = ['#1b1d45', '#5b2f5e', '#98482f'];
const DAY: Record<WeatherCondition, Gradient> = {
	clear: ['#0f4c94', '#1c62ad', '#2f73b4'],
	partly: ['#1b4f87', '#2f679c', '#4b7196'],
	cloudy: ['#34495f', '#4a6177', '#5c7184'],
	rain: ['#22313f', '#34495b', '#4a6071'],
	storm: ['#14182a', '#272d45', '#3f4560'],
	snow: ['#3a4d63', '#506479', '#5f7487'],
	fog: ['#3f4a52', '#566169', '#667079'],
	unknown: ['#1b4f87', '#2f679c', '#4b7196']
};

export function isOpenSky(condition: WeatherCondition): boolean {
	return condition === 'clear' || condition === 'partly' || condition === 'unknown';
}

export function skyGradient(condition: WeatherCondition, phase: DayPhase): Gradient {
	if (phase === 'night') {
		return isOpenSky(condition) ? NIGHT.open : NIGHT.covered;
	}
	if (isOpenSky(condition)) {
		return phase === 'dawn' ? DAWN : phase === 'dusk' ? DUSK : DAY[condition];
	}
	return DAY[condition];
}

/**
 * Perfil del horizonte: colinas suaves a nivel del mar y crestas marcadas en altura.
 * Es determinista, de modo que cada municipio tiene siempre el mismo.
 */
export function horizonPath(seed: number, altitudeM: number | null, layer: number): string {
	const altitude = Math.min(1600, Math.max(0, altitudeM ?? 350));
	const relief = 14 + (altitude / 1600) * 78;
	const base = 118 + layer * 26;
	const height = relief * (1 - layer * 0.32);
	const steps = 24;

	const points = Array.from({ length: steps + 1 }, (_, index) => {
		const x = (index / steps) * 1200;
		const wave =
			Math.sin(index * 0.55 + seed * 0.7 + layer * 2.1) * 0.55 +
			Math.sin(index * 1.7 + seed * 1.3 + layer) * 0.3 +
			Math.sin(index * 3.1 + seed * 2.9) * 0.15;
		return `${x.toFixed(0)} ${(base - ((wave + 1) / 2) * height).toFixed(1)}`;
	});

	return `M0 200 L${points.join(' L')} L1200 200 Z`;
}
