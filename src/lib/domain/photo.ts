/** Foto panorámica de un municipio, ya filtrada y lista para pintar. */
export interface MunicipalityPhoto {
	/** Versión de unos 1600 px de ancho. */
	url: string;
	/** Anchura real de `url`. */
	urlWidth: number;
	/** Versión ligera para pantallas pequeñas; `null` si el original ya lo es. */
	smallUrl: string | null;
	/** Dimensiones del original, para reservar la proporción. */
	width: number;
	height: number;
	/** Autor tal como figura en Wikimedia Commons. */
	author: string;
	license: string;
	/** Página del archivo en Wikimedia Commons. */
	pageUrl: string;
}

export type ViewMode = 'photo' | 'minimal';
