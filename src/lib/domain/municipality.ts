export interface Municipality {
	/** Código INE de cinco dígitos. */
	code: string;
	name: string;
	province: string | null;
	latitude: number | null;
	longitude: number | null;
	altitudeM: number | null;
	population: number | null;
}

/** Lo mínimo para pintar un enlace a un municipio. */
export interface MunicipalityLink {
	code: string;
	name: string;
	province: string | null;
	path: string;
}

export interface ProvinceMunicipalities {
	province: string;
	totalMunicipalities: number;
	municipalities: MunicipalityLink[];
}
