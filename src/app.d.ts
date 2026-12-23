// See https://svelte.dev/docs/kit/types#app.d.ts
import type { MunicipalityLink } from '$lib/domain/municipality';
import type { PageSeo } from '$lib/seo';

declare global {
	const __BUILD_COMMIT__: string;

	namespace App {
		interface Error {
			message: string;
			/** Municipios parecidos al que no se ha encontrado. */
			suggestions?: MunicipalityLink[];
		}

		interface PageData {
			seo?: PageSeo;
		}
	}
}

export {};
