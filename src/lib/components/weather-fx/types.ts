import type { WeatherCondition } from '$lib/domain/weather';

export interface WeatherFxInput {
	condition: WeatherCondition;
	windKmh: number;
	precipitationProbabilityPercent: number;
	isNight: boolean;
	/** De 0.12 a 1: ajusta partículas, resolución y fotogramas al dispositivo. */
	qualityScale: number;
	/** Dibuja un único fotograma quieto (`prefers-reduced-motion`). */
	still: boolean;
}
