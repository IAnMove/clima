export interface LocalClock {
	/** `YYYY-MM-DD` */
	date: string;
	hour: number;
	minute: number;
}

/** Fecha y hora de reloj en una zona horaria, sin depender de la del servidor. */
export function localClock(now: Date, timeZone: string): LocalClock {
	const parts = new Intl.DateTimeFormat('en-CA', {
		timeZone,
		hourCycle: 'h23',
		year: 'numeric',
		month: '2-digit',
		day: '2-digit',
		hour: '2-digit',
		minute: '2-digit'
	}).formatToParts(now);
	const read = (type: Intl.DateTimeFormatPartTypes): string =>
		parts.find((part) => part.type === type)?.value ?? '00';

	return {
		date: `${read('year')}-${read('month')}-${read('day')}`,
		hour: Number(read('hour')),
		minute: Number(read('minute'))
	};
}

export function pad2(value: number): string {
	return String(value).padStart(2, '0');
}

export function addDays(isoDate: string, days: number): string {
	const date = parseIsoDate(isoDate);
	date.setUTCDate(date.getUTCDate() + days);
	return date.toISOString().slice(0, 10);
}

/** `HH:MM` → minutos desde medianoche. */
export function clockToMinutes(value: string | null): number | null {
	const match = value?.match(/^(\d{1,2}):(\d{2})/);
	return match ? Number(match[1]) * 60 + Number(match[2]) : null;
}

/** Formatea `YYYY-MM-DD` en español; el resultado es idéntico en servidor y navegador. */
export function formatDay(isoDate: string, options: Intl.DateTimeFormatOptions): string {
	return new Intl.DateTimeFormat('es-ES', { ...options, timeZone: 'UTC' }).format(
		parseIsoDate(isoDate)
	);
}

export function weekdayName(isoDate: string): string {
	return formatDay(isoDate, { weekday: 'long' });
}

/** «Hoy», «Mañana» o el día de la semana con mayúscula inicial. */
export function relativeDayName(isoDate: string, today: string): string {
	if (isoDate === today) {
		return 'Hoy';
	}
	if (isoDate === addDays(today, 1)) {
		return 'Mañana';
	}
	const name = weekdayName(isoDate);
	return name.charAt(0).toLocaleUpperCase('es-ES') + name.slice(1);
}

function parseIsoDate(isoDate: string): Date {
	return new Date(`${isoDate.slice(0, 10)}T00:00:00Z`);
}
