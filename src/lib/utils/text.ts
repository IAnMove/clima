export function normalizeSearchValue(value: string): string {
	return value
		.normalize('NFD')
		.replace(/\p{Diacritic}/gu, '')
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, ' ')
		.trim();
}

export function slugToQuery(value: string): string {
	return value.replace(/-/g, ' ').trim();
}

export function toSlug(value: string): string {
	return normalizeSearchValue(value).replace(/\s+/g, '-');
}

export function labelFromSlug(slug: string): string {
	return slugToQuery(slug)
		.split(/\s+/)
		.filter(Boolean)
		.map((word) => word.charAt(0).toLocaleUpperCase('es-ES') + word.slice(1))
		.join(' ');
}

/** «a, b y c», con «e» delante de i-/hi-. */
export function joinList(items: string[]): string {
	if (items.length <= 1) {
		return items[0] ?? '';
	}
	const last = items[items.length - 1];
	const conjunction = /^h?i(?![aeou])/i.test(normalizeSearchValue(last)) ? 'e' : 'y';
	return `${items.slice(0, -1).join(', ')} ${conjunction} ${last}`;
}
