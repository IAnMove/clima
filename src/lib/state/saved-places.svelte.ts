import { browser } from '$app/environment';
import type { MunicipalityLink } from '$lib/domain/municipality';

const FAVORITES_KEY = 'clima:favoritos';
const RECENT_KEY = 'clima:recientes';
const MAX_FAVORITES = 24;
const MAX_RECENT = 6;

/**
 * Favoritos y últimas visitas. Viven solo en el `localStorage` del navegador; en el servidor
 * las listas están siempre vacías.
 */
class SavedPlaces {
	favorites = $state.raw<MunicipalityLink[]>([]);
	recent = $state.raw<MunicipalityLink[]>([]);

	/** Se llama una vez desde el layout; mantiene sincronizadas las pestañas abiertas. */
	connect(): () => void {
		this.load();
		const onStorage = (event: StorageEvent): void => {
			if (event.key === null || event.key === FAVORITES_KEY || event.key === RECENT_KEY) {
				this.load();
			}
		};
		window.addEventListener('storage', onStorage);
		return () => window.removeEventListener('storage', onStorage);
	}

	isFavorite(code: string): boolean {
		return this.favorites.some((item) => item.code === code);
	}

	toggleFavorite(place: MunicipalityLink): void {
		const next = this.isFavorite(place.code)
			? this.favorites.filter((item) => item.code !== place.code)
			: [toLink(place), ...this.favorites].slice(0, MAX_FAVORITES);
		this.favorites = next;
		write(FAVORITES_KEY, next);
	}

	/** Se llama desde un efecto: no debe leer `this.recent` o el efecto se repetiría. */
	addRecent(place: MunicipalityLink): void {
		const next = [
			toLink(place),
			...read(RECENT_KEY).filter((item) => item.code !== place.code)
		].slice(0, MAX_RECENT);
		this.recent = next;
		write(RECENT_KEY, next);
	}

	clearRecent(): void {
		this.recent = [];
		write(RECENT_KEY, []);
	}

	private load(): void {
		this.favorites = read(FAVORITES_KEY);
		this.recent = read(RECENT_KEY);
	}
}

export const savedPlaces = new SavedPlaces();

function toLink({ code, name, province, path }: MunicipalityLink): MunicipalityLink {
	return { code, name, province, path };
}

function read(key: string): MunicipalityLink[] {
	if (!browser) {
		return [];
	}
	try {
		const parsed: unknown = JSON.parse(localStorage.getItem(key) ?? '[]');
		return Array.isArray(parsed) ? parsed.filter(isLink) : [];
	} catch {
		return [];
	}
}

function write(key: string, value: MunicipalityLink[]): void {
	try {
		localStorage.setItem(key, JSON.stringify(value));
	} catch {
		// Navegación privada o cuota agotada: se conserva solo en memoria.
	}
}

/** Lo guardado puede venir de otra versión o estar manipulado: solo valen rutas internas. */
function isLink(value: unknown): value is MunicipalityLink {
	if (!value || typeof value !== 'object') {
		return false;
	}
	const item = value as Partial<Record<keyof MunicipalityLink, unknown>>;
	return (
		typeof item.code === 'string' &&
		typeof item.name === 'string' &&
		(item.province === null || typeof item.province === 'string') &&
		typeof item.path === 'string' &&
		/^\/[^/\\]/.test(item.path)
	);
}
