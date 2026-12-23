/** Políticas de `Cache-Control` de todo el sitio, en un solo sitio para que no diverjan. */
export const CACHE = {
	/** Páginas con datos del tiempo. */
	weather: 'public, max-age=300, stale-while-revalidate=600',
	/** Directorios de comunidades y provincias. */
	directory: 'public, max-age=3600, stale-while-revalidate=86400',
	photo: 'public, max-age=21600, stale-while-revalidate=86400',
	sitemap:'public, max-age=3600',
	/** Respuestas incompletas porque AEMET no contesta: que duren poco. */
	degraded: 'public, max-age=30',
	none: 'no-store'
} as const;
