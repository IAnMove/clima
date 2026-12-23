# clima.iaen.es

El tiempo por municipios en España sobre una atmósfera viva, con los datos oficiales de AEMET.
SvelteKit 2, Svelte 5 y `@sveltejs/adapter-node`.

## Puesta en marcha

```sh
npm install
cp .env.example .env   # y rellena AEMET_API_KEY
npm run dev
```

`AEMET_API_KEY` es la única variable de entorno necesaria. Sin ella la web arranca igual, en modo degradado:
directorios, fichas sin previsión y enlaces internos.

```sh
npm run check     # tipos y accesibilidad
npm run build
npm run preview   # servidor Node en 127.0.0.1:4173, lee .env
```

## Rutas

| Ruta | Contenido |
| --- | --- |
| `/` | Buscador, ciudades principales y directorio de comunidades y provincias |
| `/<municipio>` | Ficha con la previsión. Es la URL canónica |
| `/<municipio>?code=XXXXX` | La misma ficha por código INE. Solo es canónica si hay homónimos |
| `/comunidad/<slug>`, `/provincia/<slug>` | Directorios enlazados |
| `/buscar?q=` | Resultados de búsqueda, también sin JavaScript (`noindex`) |
| `/sitemap.xml` | Portada, comunidades, provincias y municipios principales |
| `/api/weather/<municipio>?code=&province=` | Previsión en JSON |
| `/api/photo/<municipio>?code=` | Foto elegida para la ficha, o `null` si ninguna es buena |
| `/api/municipalities?q=&province=` | Provincias, autocompletado o municipios de una provincia |

## Cómo está organizado

- `src/lib/domain`: tipos y puerto `WeatherProvider`.
- `src/lib/geo`: comunidades, provincias, nombres y **municipios principales**
  (`featured-municipalities.ts`: añade ahí una línea para ampliar el sitemap).
- `src/lib/application`: directorio de municipios, casos de uso y datos de la ficha.
- `src/lib/infrastructure`: cliente, parser y proveedor de AEMET, y caché en memoria.
- `src/lib/weather`: formato, cielo, avisos destacados y resumen redactado.
- `src/lib/components`: interfaz; `weather-fx/` es el motor de lluvia, nieve, nubes y estrellas.

## Fondo de las fichas

- **Foto**: `infrastructure/photos` reúne candidatas del artículo de Wikipedia y de Wikidata
  (P4291 y P18), comprueba que el artículo es el del municipio (código INE o coordenadas), descarta
  escudos, mapas, retratos y detalles, y puntúa el resto. Si ninguna llega al umbral no hay foto.
  Las palabras y los pesos están en `photo-scoring.ts`.
- **Minimalista**: `weather/cityscape.ts` dibuja costa, ciudad, montaña o pueblo a partir del código
  INE; `geo/landscape.ts` decide cuál toca.
- La preferencia se guarda en `localStorage` (`clima.viewMode`).
- `WIKIMEDIA_USER_AGENT` (opcional) cambia el `User-Agent` con el que se consulta Wikimedia. Conviene
  incluir en él un contacto.

## Caché y resiliencia

- Fotos: 24 h frescas y 7 días servibles; «sin foto», 6 h; fallos, 5 min. Máximo 400 (LRU) y cuatro
  búsquedas simultáneas. La ficha espera 0,7 s como mucho; si no llega, la pide el navegador.

- Predicciones: 20 min frescas, 12 h más servibles si AEMET falla, máximo 400 (LRU).
- Maestro de municipios: 24 h fresco, 30 días servible. Si no se puede descargar, se usa la lista
  de municipios principales.
- Peticiones en vuelo compartidas, seis simultáneas como mucho, plazo de 8 s, un reintento en
  errores transitorios y pausa de 30 s tras un 429.
- Un municipio válido nunca devuelve 500: si no hay datos, la ficha lo dice y conserva la navegación.
