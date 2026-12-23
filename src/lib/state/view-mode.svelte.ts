import type { ViewMode } from '$lib/domain/photo';

/** La misma clave se lee en `app.html`, antes de pintar, para que no se vea el cambio. */
const STORAGE_KEY = 'clima.viewMode';

/**
 * Fondo preferido de las fichas. En el servidor es siempre «foto»; la preferencia guardada se
 * aplica por CSS desde el primer momento y aquí al hidratar.
 */
class ViewModePreference {
	mode = $state<ViewMode>('photo');

	/** Se llama una vez desde el layout; mantiene sincronizadas las pestañas abiertas. */
	connect(): () => void {
		this.load();
		const onStorage = (event: StorageEvent): void => {
			if (event.key === null || event.key === STORAGE_KEY) {
				this.load();
			}
		};
		window.addEventListener('storage', onStorage);
		return () => window.removeEventListener('storage', onStorage);
	}

	set(mode: ViewMode): void {
		this.apply(mode);
		try {
			localStorage.setItem(STORAGE_KEY, mode);
		} catch {
			// Navegación privada o cuota agotada: vale para esta visita.
		}
	}

	private load(): void {
		let stored: string | null = null;
		try {
			stored = localStorage.getItem(STORAGE_KEY);
		} catch {
			// Sin acceso al almacenamiento se queda el modo por defecto.
		}
		this.apply(stored === 'minimal' ? 'minimal' : 'photo');
	}

	private apply(mode: ViewMode): void {
		this.mode = mode;
		document.documentElement.dataset.viewMode = mode;
	}
}

export const viewMode = new ViewModePreference();
