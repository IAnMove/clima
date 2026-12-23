import type { WeatherCondition } from '$lib/domain/weather';
import type { Landscape } from '$lib/geo/landscape';
import { isOpenSky, skyGradient, type DayPhase } from './sky';

/**
 * Ilustración vectorial de un municipio. La geometría sale de una semilla (el código INE), de
 * modo que cada sitio tiene siempre la misma, y los colores salen aparte, de la hora y del cielo.
 *
 * El lienzo mide 2400 × 400 y se ajusta por la base: un móvil vertical ve solo la franja central
 * (de 800 a 1600, aproximadamente) y una pantalla ancha, todo. Lo importante va en el centro.
 */
export const SCENE_WIDTH = 2400;
export const SCENE_HEIGHT = 400;

const CENTER = SCENE_WIDTH / 2;
/** Línea del suelo en los paisajes de interior. */
const GROUND = 366;
/** Línea del mar. */
const SEA = 302;

export type Tone =
	| 'far'
	| 'mid'
	| 'near'
	| 'wall1'
	| 'wall2'
	| 'wall3'
	| 'roof1'
	| 'roof2'
	| 'roof3'
	| 'shade'
	| 'front'
	| 'ground'
	| 'snow'
	| 'ripple'
	| 'light';

export interface Shape {
	tone: Tone;
	d: string;
	opacity?: number;
	/** Solo se pinta si hay nieve en el paisaje. */
	onlySnow?: boolean;
}

export interface Cityscape {
	/** Relieve de fondo. */
	back: Shape[];
	/** Altura de la bruma que separa el fondo del primer término. */
	mistY: number;
	/** Edificios y laderas; en la costa se reflejan en el agua. */
	town: Shape[];
	/** Línea del horizonte si hay mar. */
	seaY: number | null;
	front: Shape[];
}

export interface CityscapeInput {
	landscape: Landscape;
	seed: number;
	altitudeM: number | null;
	population: number | null;
	/** Dos primeros dígitos del código INE: decide la vegetación. */
	provinceCode: string;
}

export function buildCityscape(input: CityscapeInput): Cityscape {
	const rng = createRandom(input.seed);
	switch (input.landscape) {
		case 'coastal':
			return coastalScene(input, rng);
		case 'metropolis':
			return metropolisScene(input, rng);
		case 'mountain':
			return mountainScene(rng);
		case 'town':
			return townScene(input, rng);
	}
}

// --- Escenas ------------------------------------------------------------------------------------

function coastalScene(input: CityscapeInput, rng: Random): Cityscape {
	const side = rng() < 0.5 ? -1 : 1;
	const isIsland = ['07', '35', '38'].includes(input.provinceCode);
	const size = citySize(input.population);
	const townCenter = CENTER - side * 105;
	const relief = isIsland ? 1.25 : 1;

	const back: Shape[] = [
		{
			tone: 'far',
			d: smoothPath(
				hills(
					SEA + 2,
					[
						bump(CENTER - side * range(rng, 620, 760), range(rng, 400, 520), 118 * relief),
						bump(CENTER - side * range(rng, 180, 330), range(rng, 190, 260), 62 * relief),
						bump(CENTER + side * range(rng, 980, 1100), range(rng, 300, 400), 58)
					],
					valueNoise(rng, 90),
					14
				)
			)
		},
		{
			tone: 'mid',
			d: smoothPath(
				hills(
					SEA + 2,
					[
						bump(townCenter - side * range(rng, 60, 160), range(rng, 330, 400), 50),
						bump(CENTER - side * range(rng, 880, 1000), range(rng, 300, 360), 76)
					],
					valueNoise(rng, 70),
					8
				)
			)
		}
	];

	const start = townCenter - 400;
	const end = townCenter + 385;
	const envelope = (x: number): number => Math.exp(-(((x - townCenter) / 260) ** 2));

	const blocks = new Buildings();
	fillRow(rng, start + 60, end - 60, [26, 44], [0, 5], (x, width) => {
		const height = 34 + envelope(x + width / 2) * (34 + size * 62) * range(rng, 0.55, 1);
		if (size > 0.45 && rng() < 0.35) {
			modernTower(blocks, rng, x, SEA + 2, width * 0.85, height * 1.15);
		} else {
			apartment(blocks, rng, x, SEA + 2, width, height);
		}
	});

	const seafront = new Buildings();
	const landmarkX = townCenter + side * range(rng, 40, 130);
	fillRow(rng, start, end, [24, 40], [0, 9], (x, width) => {
		if (Math.abs(x + width / 2 - landmarkX) < 46) {
			return;
		}
		const height = range(rng, 18, 30) + envelope(x + width / 2) * 12;
		house(seafront, rng, x, SEA + 4, width, height, range(rng, 7, 11));
	});
	if (rng() < 0.5) {
		bellTower(seafront, landmarkX, SEA + 4, 0.72, rng() < 0.5);
	} else {
		domeChurch(seafront, landmarkX, SEA + 4, 0.78);
	}

	let promenade = '';
	const hasPalms = !['15', '20', '27', '33', '36', '39', '48'].includes(input.provinceCode);
	for (let x = start + 20; x < end; x += range(rng, 34, 74)) {
		promenade += hasPalms
			? palm(x, SEA + 7, range(rng, 24, 34), range(rng, -3, 3))
			: roundTree(x, SEA + 7, range(rng, 5, 8));
	}

	const lighthouseX = CENTER + side * 325;
	const beacon = lighthouse(lighthouseX);
	const town: Shape[] = [
		...blocks.shapes(1),
		...seafront.shapes(2),
		{ tone: 'wall1', d: beacon.tower },
		{ tone: 'roof3', d: beacon.trim },
		{ tone: 'light', d: beacon.lamp },
		{ tone: 'front', d: promenade },
		{
			tone: 'front',
			d: `M${start - 60} ${SEA + 9}Q${start - 20} ${SEA + 3} ${start + 20} ${SEA + 3}H${end - 20}Q${end + 20} ${SEA + 3} ${end + 60} ${SEA + 9}z${beacon.rock}`
		}
	];

	let ripples = '';
	for (let index = 0; index < 64; index += 1) {
		const depth = rng() ** 1.4;
		const width = 14 + depth * range(rng, 40, 120);
		ripples += rect(range(rng, 0, SCENE_WIDTH), SEA + 12 + depth * 82, width, 1 + depth * 1.1);
	}

	let reflections = '';
	for (let x = start + 30; x < end - 20; x += range(rng, 26, 62)) {
		for (let y = SEA + 14; y < SEA + range(rng, 28, 66); y += 6) {
			const width = range(rng, 3, 9);
			reflections += rect(x - width / 2 + range(rng, -2, 2), y, width, 1.6);
		}
	}

	const front: Shape[] = [
		{ tone: 'ripple', d: ripples, opacity: 0.22 },
		{ tone: 'light', d: reflections, opacity: 0.42 },
		{
			tone: 'light',
			opacity: 0.09,
			d: polygon([
				[lighthouseX, 207],
				[lighthouseX + side * 520, 158],
				[lighthouseX + side * 520, 214]
			])
		}
	];
	if (rng() < 0.75) {
		front.push(...sailboat(CENTER + side * range(rng, 130, 230), SEA + 34, range(rng, 0.85, 1.1)));
	}

	return { back, mistY: SEA - 74, town, seaY: SEA, front };
}

function metropolisScene(input: CityscapeInput, rng: Random): Cityscape {
	const size = citySize(input.population);
	const altitude = clamp((input.altitudeM ?? 400) / 1000, 0, 1);
	const core = CENTER + range(rng, -90, 90);

	const back: Shape[] = [
		{
			tone: 'far',
			d: ridgePath(mountainRange(rng, 292, 58 + altitude * 72, 7, 0.55))
		},
		{
			tone: 'mid',
			d: smoothPath(
				hills(326, scatteredBumps(rng, 6, [220, 380], [26, 58]), valueNoise(rng, 110), 12)
			)
		}
	];

	// Los edificios altos se agrupan en torno al centro y la ciudad se va apagando hacia los lados.
	const envelope = (x: number): number =>
		0.24 +
		0.76 * Math.exp(-(((x - core) / 400) ** 2)) +
		0.14 * Math.exp(-(((x - core + 760) / 170) ** 2)) +
		0.14 * Math.exp(-(((x - core - 730) / 190) ** 2));

	const skyline = new Buildings();
	fillRow(rng, -20, SCENE_WIDTH, [28, 50], [2, 22], (x, width) => {
		const reach = envelope(x + width / 2) * (96 + size * 78);
		modernTower(skyline, rng, x, GROUND, width, 32 + reach * range(rng, 0.5, 1));
	});

	const landmarkX = core + range(rng, -130, 130);
	const secondX = landmarkX + (landmarkX > core ? -1 : 1) * range(rng, 190, 260);
	const quarter = new Buildings();
	fillRow(rng, -20, SCENE_WIDTH, [34, 58], [0, 6], (x, width) => {
		const middle = x + width / 2;
		if (Math.abs(middle - landmarkX) < 74 || Math.abs(middle - secondX) < 34) {
			return;
		}
		const height = 32 + Math.min(1, envelope(middle)) * 30 * range(rng, 0.6, 1);
		apartment(quarter, rng, x, GROUND + 2, width, height);
	});

	const landmark = new Buildings();
	if (rng() < 0.55) {
		cathedral(landmark, landmarkX, GROUND + 2, 1.02);
	} else {
		domeChurch(landmark, landmarkX, GROUND + 2, 1.3);
	}
	bellTower(landmark, secondX, GROUND + 2, 0.94, rng() < 0.5);

	return {
		back,
		mistY: 246,
		town: [...skyline.shapes(1), ...quarter.shapes(2), ...landmark.shapes(3)],
		seaY: null,
		front: [
			{ tone: 'front', d: treeLine(rng, GROUND + 5, [5, 11], [15, 58]) },
			{
				tone: 'ground',
				d: smoothPath(
					hills(GROUND + 8, scatteredBumps(rng, 5, [240, 420], [3, 8]), valueNoise(rng, 160), 2)
				)
			}
		]
	};
}

function mountainScene(rng: Random): Cityscape {
	const summit = mountainRange(rng, 306, 168, 7, 1);
	const middle = mountainRange(rng, 330, 112, 8, 0.8);
	const valleyNoise = valueNoise(rng, 80);
	const valley: Profile = (x) => {
		const slope = smoothstep(210, 980, Math.abs(x - CENTER));
		return GROUND - slope * 128 - (valleyNoise(x) - 0.5) * 22 * (0.2 + slope);
	};

	let forest = '';
	fillRow(rng, 0, SCENE_WIDTH, [16, 26], [2, 26], (x) => {
		if (Math.abs(x - CENTER) > 235) {
			forest += conifer(x, valley(x) + range(rng, 6, 44), range(rng, 24, 42));
		}
	});

	const villageX = CENTER + range(rng, -40, 40);
	const churchX = villageX + (rng() < 0.5 ? -1 : 1) * range(rng, 18, 60);
	const upper = new Buildings();
	fillRow(rng, villageX - 165, villageX + 165, [26, 38], [2, 14], (x, width) => {
		house(upper, rng, x, GROUND - 6, width, range(rng, 20, 28), range(rng, 15, 21));
	});
	bellTower(upper, churchX, GROUND - 4, 0.74, false);
	const lower = new Buildings();
	fillRow(rng, villageX - 205, villageX + 200, [28, 42], [6, 26], (x, width) => {
		house(lower, rng, x, GROUND + 6, width, range(rng, 16, 23), range(rng, 15, 21));
	});

	let foreground = '';
	for (const direction of [-1, 1]) {
		let x = CENTER + direction * range(rng, 262, 300);
		for (let index = 0; index < 16; index += 1) {
			foreground += conifer(x, GROUND + range(rng, 14, 26), range(rng, 50, 92));
			x += direction * range(rng, 26, 104);
		}
	}

	return {
		back: [
			{ tone: 'far', d: ridgePath(summit) },
			{ tone: 'snow', d: snowCaps(rng, summit, 196), opacity: 0.85, onlySnow: true },
			{ tone: 'mid', d: ridgePath(middle) },
			{ tone: 'snow', d: snowCaps(rng, middle, 236), opacity: 0.5, onlySnow: true }
		],
		mistY: 232,
		town: [
			{ tone: 'near', d: smoothPath(valley) },
			{ tone: 'wall3', d: forest },
			...upper.shapes(2),
			...lower.shapes(3)
		],
		seaY: null,
		front: [
			{ tone: 'front', d: foreground },
			{
				tone: 'ground',
				d: smoothPath(
					hills(GROUND + 12, scatteredBumps(rng, 5, [200, 380], [4, 10]), valueNoise(rng, 120), 3)
				)
			}
		]
	};
}

function townScene(input: CityscapeInput, rng: Random): Cityscape {
	const altitude = clamp((input.altitudeM ?? 400) / 750, 0, 1);
	const core = CENTER + range(rng, -50, 50);
	const moundHeight = range(rng, 44, 66) + altitude * 14;
	const mound = hills(
		GROUND - 2,
		[
			bump(core, range(rng, 210, 260), moundHeight),
			bump(core - 640, 300, range(rng, 18, 40)),
			bump(core + 690, 320, range(rng, 18, 40))
		],
		valueNoise(rng, 120),
		6
	);

	// Tres hileras de casas que bajan por la loma, de la más alta y lejana a la más cercana.
	const summitX = core + range(rng, -28, 28);
	const rows = [0, 1, 2].map((level) => {
		const buildings = new Buildings();
		const reach = 118 + level * 74;
		fillRow(rng, core - reach, core + reach, [24, 38], [0, 7 + level * 6], (x, width) => {
			const middle = x + width / 2;
			if (level === 0 && Math.abs(middle - summitX) < 40) {
				return;
			}
			const base = mix(mound(middle), GROUND + 4, level * 0.42) + 7;
			house(buildings, rng, x, base, width, range(rng, 18, 27), range(rng, 8, 12));
		});
		return buildings;
	});

	const summit = new Buildings();
	if (rng() < 0.32) {
		castle(summit, summitX, mound(summitX) + 8, 0.95);
	} else {
		bellTower(summit, summitX - 14, mound(summitX) + 9, 0.8, rng() < 0.4);
		house(summit, rng, summitX - 6, mound(summitX) + 9, 48, 34, 14);
	}

	let grove = '';
	for (let index = 0; index < 30; index += 1) {
		const direction = index % 2 ? 1 : -1;
		const x = core + direction * (225 + rng() ** 1.3 * 980);
		const base = mound(x) + range(rng, 6, 30);
		grove +=
			rng() < 0.45 ? cypress(x, base, range(rng, 26, 44)) : roundTree(x, base, range(rng, 7, 12));
	}

	return {
		back: [
			{
				tone: 'far',
				d: smoothPath(
					hills(
						304,
						scatteredBumps(rng, 6, [190, 360], [44, 86 + altitude * 34]),
						valueNoise(rng, 100),
						16
					)
				)
			},
			{
				tone: 'mid',
				d: smoothPath(
					hills(336, scatteredBumps(rng, 6, [200, 340], [26, 62]), valueNoise(rng, 90), 12)
				)
			}
		],
		mistY: 258,
		town: [
			{ tone: 'near', d: smoothPath(mound) },
			...summit.shapes(1),
			...rows.flatMap((row, level) => row.shapes(level === 0 ? 1 : level === 1 ? 2 : 3)),
			{ tone: 'roof3', d: grove }
		],
		seaY: null,
		front: [
			{ tone: 'front', d: treeLine(rng, GROUND + 14, [6, 12], [46, 190]) },
			{
				tone: 'ground',
				d: smoothPath(
					hills(GROUND + 14, scatteredBumps(rng, 5, [220, 420], [5, 13]), valueNoise(rng, 150), 3)
				)
			}
		]
	};
}

/** De 0 (pueblo) a 1 (Madrid), en escala logarítmica. Sin dato, una ciudad mediana. */
function citySize(population: number | null): number {
	return population ? clamp((Math.log10(population) - 4) / 2.4, 0, 1) : 0.55;
}

// --- Edificios ----------------------------------------------------------------------------------

/** Agrupa muchos edificios en cuatro trazados: muros, sombra lateral, tejados y ventanas. */
class Buildings {
	walls = '';
	shade = '';
	roofs = '';
	lights = '';

	shapes(level: 1 | 2 | 3): Shape[] {
		const shapes: Shape[] = [
			{ tone: `wall${level}`, d: this.walls },
			{ tone: 'shade', d: this.shade, opacity: 0.16 },
			{ tone: `roof${level}`, d: this.roofs },
			{ tone: 'light', d: this.lights, opacity: level === 1 ? 0.75 : 1 }
		];
		return shapes.filter((shape) => shape.d);
	}
}

function modernTower(
	target: Buildings,
	rng: Random,
	x: number,
	base: number,
	width: number,
	height: number
): void {
	const top = base - height;
	const kind = rng();
	let shadeTop = top;
	if (kind < 0.34) {
		target.walls +=
			rect(x, top, width, height) + rect(x + width * 0.3, top - 5, width * 0.36, 6);
	} else if (kind < 0.6) {
		const shoulder = height * 0.26;
		target.walls +=
			rect(x, top + shoulder, width, height - shoulder) +
			rect(x + width * 0.17, top, width * 0.66, shoulder + 1);
		shadeTop = top + shoulder;
	} else if (kind < 0.76) {
		const slant = Math.min(16, height * 0.16);
		target.walls += polygon([
			[x, base],
			[x, top + slant],
			[x + width, top],
			[x + width, base]
		]);
		shadeTop = top + slant;
	} else if (kind < 0.9) {
		target.walls += rect(x, top, width, height);
		if (height > 90) {
			target.walls += rect(x + width / 2 - 0.9, top - 20, 1.8, 21);
		}
	} else {
		const curve = width * 0.22;
		target.walls += `M${n(x)} ${n(base)}V${n(top + curve)}a${n(width / 2)} ${n(curve)} 0 0 1 ${n(width)} 0V${n(base)}z`;
		shadeTop = top + curve;
	}
	target.shade += rect(x + width * 0.62, shadeTop, width * 0.38, base - shadeTop);
	target.lights += windows(rng, x + 4, shadeTop + 7, width - 8, base - shadeTop - 26, 0.3);
}

function apartment(
	target: Buildings,
	rng: Random,
	x: number,
	base: number,
	width: number,
	height: number
): void {
	const top = base - height;
	target.walls += rect(x, top, width, height);
	target.shade += rect(x + width * 0.66, top, width * 0.34, height);
	target.roofs += rect(x - 1.5, top - 2.5, width + 3, 3.5);

	const kind = rng();
	if (kind < 0.42) {
		// Tejado a cuatro aguas bajo, el más común en los ensanches.
		const rise = range(rng, 6, 10);
		target.roofs += polygon([
			[x - 1.5, top - 2],
			[x + width * 0.16, top - 2 - rise],
			[x + width * 0.84, top - 2 - rise],
			[x + width + 1.5, top - 2]
		]);
	} else if (kind < 0.56) {
		// Torreón en la esquina.
		const turret = width * 0.32;
		target.walls += rect(x, top - 13, turret, 14);
		target.roofs += `M${n(x - 1)} ${n(top - 12)}Q${n(x + turret / 2)} ${n(top - 30)} ${n(x + turret + 1)} ${n(top - 12)}z`;
	} else if (kind < 0.78) {
		target.walls += rect(x + width * 0.55, top - 8, width * 0.24, 8);
	}
	target.lights += windows(rng, x + 4, top + 7, width - 8, height - 18, 0.36);
}

function house(
	target: Buildings,
	rng: Random,
	x: number,
	base: number,
	width: number,
	height: number,
	rise: number
): void {
	const top = base - height;
	target.walls += rect(x, top, width, height);
	target.shade += rect(x + width * 0.64, top, width * 0.36, height);
	if (rng() < 0.42) {
		target.roofs += polygon([
			[x - 3, top + 1.5],
			[x + width / 2, top - rise],
			[x + width + 3, top + 1.5]
		]);
	} else {
		target.roofs += polygon([
			[x - 3, top + 1.5],
			[x + width * 0.13, top - rise * 0.86],
			[x + width * 0.87, top - rise * 0.86],
			[x + width + 3, top + 1.5]
		]);
		if (rng() < 0.5) {
			target.roofs += rect(x + width * range(rng, 0.55, 0.72), top - rise * 0.86 - 5, 4, 7);
		}
	}
	target.lights += windows(rng, x + 4, top + 6, width - 8, height - 10, 0.4);
}

/** Torre de iglesia: fuste, cornisa, cuerpo de campanas y chapitel o cupulín. */
function bellTower(
	target: Buildings,
	x: number,
	base: number,
	scale: number,
	hasDome: boolean
): void {
	const s = (value: number): number => value * scale;
	const shaft = base - s(82);
	const belfry = shaft - s(26);
	target.walls += rect(x - s(13), shaft, s(26), s(82)) + rect(x - s(11), belfry, s(22), s(26));
	target.shade += rect(x + s(4), shaft, s(9), s(82)) + rect(x + s(4), belfry, s(7), s(26));
	target.roofs +=
		rect(x - s(15), shaft - s(2), s(30), s(4)) + rect(x - s(13), belfry - s(2), s(26), s(4));
	if (hasDome) {
		target.roofs +=
			`M${n(x - s(11))} ${n(belfry - s(1))}C${n(x - s(12))} ${n(belfry - s(15))} ${n(x - s(4))} ${n(belfry - s(18))} ${n(x)} ${n(belfry - s(27))}` +
			`C${n(x + s(4))} ${n(belfry - s(18))} ${n(x + s(12))} ${n(belfry - s(15))} ${n(x + s(11))} ${n(belfry - s(1))}z`;
	} else {
		target.roofs += polygon([
			[x - s(12), belfry - s(1)],
			[x, belfry - s(32)],
			[x + s(12), belfry - s(1)]
		]);
	}
	target.roofs += rect(x - 0.7, belfry - s(40), 1.4, s(14));
	target.lights +=
		arch(x - s(7), belfry + s(6), s(5), s(13)) + arch(x + s(2), belfry + s(6), s(5), s(13));
}

function domeChurch(target: Buildings, x: number, base: number, scale: number): void {
	const s = (value: number): number => value * scale;
	const nave = base - s(42);
	const drum = nave - s(24);
	target.walls +=
		rect(x - s(48), nave, s(96), s(42)) +
		rect(x - s(19), drum, s(38), s(25)) +
		rect(x - s(4), drum - s(33), s(8), s(10));
	target.shade += rect(x + s(16), nave, s(32), s(42)) + rect(x + s(6), drum, s(13), s(25));
	target.roofs +=
		polygon([
			[x - s(51), nave + 1],
			[x - s(40), nave - s(12)],
			[x + s(40), nave - s(12)],
			[x + s(51), nave + 1]
		]) +
		`M${n(x - s(22))} ${n(drum + 1)}C${n(x - s(22))} ${n(drum - s(17))} ${n(x - s(10))} ${n(drum - s(26))} ${n(x)} ${n(drum - s(26))}` +
		`C${n(x + s(10))} ${n(drum - s(26))} ${n(x + s(22))} ${n(drum - s(17))} ${n(x + s(22))} ${n(drum + 1)}z` +
		polygon([
			[x - s(6), drum - s(32)],
			[x, drum - s(43)],
			[x + s(6), drum - s(32)]
		]) +
		rect(x - 0.7, drum - s(52), 1.4, s(12));
	for (const offset of [-13, -2.5, 8]) {
		target.lights += arch(x + s(offset), drum + s(7), s(5), s(12));
	}
	for (const offset of [-38, -22, 17, 33]) {
		target.lights += arch(x + s(offset), nave + s(12), s(5), s(15));
	}
}

/** Fachada con dos torres y agujas, y la nave y el cimborrio detrás. */
function cathedral(target: Buildings, x: number, base: number, scale: number): void {
	const s = (value: number): number => value * scale;
	const nave = base - s(50);
	target.walls +=
		rect(x - s(20), nave, s(84), s(50)) +
		rect(x + s(22), nave - s(26), s(22), s(20)) +
		polygon([
			[x - s(34), base],
			[x - s(34), base - s(62)],
			[x - s(20), base - s(76)],
			[x - s(6), base - s(62)],
			[x - s(6), base]
		]);
	target.shade += rect(x + s(34), nave, s(30), s(50)) + rect(x + s(34), nave - s(26), s(10), s(16));
	target.roofs +=
		polygon([
			[x - s(8), nave + 1],
			[x - s(4), nave - s(14)],
			[x + s(56), nave - s(14)],
			[x + s(67), nave + 1]
		]) +
		polygon([
			[x + s(20), nave - s(25)],
			[x + s(33), nave - s(48)],
			[x + s(46), nave - s(25)]
		]);

	for (const offset of [-48, -8]) {
		const left = x + s(offset);
		const top = base - s(94);
		target.walls += rect(left, top, s(17), s(94));
		target.shade += rect(left + s(11), top, s(6), s(94));
		target.roofs +=
			rect(left - s(1.5), top - s(1), s(20), s(3)) +
			polygon([
				[left, top],
				[left + s(8.5), top - s(40)],
				[left + s(17), top]
			]);
		target.lights += arch(left + s(6), top + s(9), s(5), s(15)) + arch(left + s(6), top + s(36), s(5), s(12));
	}
	// Rosetón.
	target.lights += circle(x - s(19.5), base - s(50), s(5.5));
	for (const offset of [17, 31, 45, 57]) {
		target.lights += arch(x + s(offset), nave + s(14), s(4), s(18));
	}
}

function castle(target: Buildings, x: number, base: number, scale: number): void {
	const s = (value: number): number => value * scale;
	const battlements = (left: number, top: number, count: number): string =>
		Array.from({ length: count }, (_, index) =>
			rect(left + s(index * 6.4), top - s(4), s(3.8), s(5))
		).join('');
	target.walls +=
		rect(x - s(46), base - s(30), s(92), s(30)) +
		battlements(x - s(44), base - s(30), 14) +
		rect(x - s(54), base - s(46), s(18), s(46)) +
		battlements(x - s(54), base - s(46), 3) +
		rect(x + s(36), base - s(42), s(18), s(42)) +
		battlements(x + s(36), base - s(42), 3) +
		rect(x - s(14), base - s(66), s(24), s(66)) +
		battlements(x - s(14), base - s(66), 4);
	target.shade +=
		rect(x + s(1), base - s(66), s(9), s(66)) +
		rect(x - s(42), base - s(46), s(6), s(46)) +
		rect(x + s(47), base - s(42), s(7), s(42));
	target.lights +=
		arch(x - s(5), base - s(52), s(4), s(9)) +
		arch(x - s(47), base - s(34), s(3), s(8)) +
		arch(x + s(43), base - s(31), s(3), s(8));
}

function lighthouse(x: number): { rock: string; tower: string; trim: string; lamp: string } {
	return {
		rock: `M${n(x - 92)} ${SEA + 9}C${n(x - 58)} ${SEA - 5} ${n(x - 34)} ${SEA - 18} ${n(x - 12)} ${SEA - 20}L${n(x + 16)} ${SEA - 21}C${n(x + 36)} ${SEA - 18} ${n(x + 44)} ${SEA - 6} ${n(x + 76)} ${SEA + 9}z`,
		tower: polygon([
			[x - 8.5, SEA - 18],
			[x - 5.5, 214],
			[x + 5.5, 214],
			[x + 8.5, SEA - 18]
		]),
		trim:
			rect(x - 8.5, 211, 17, 3.5) +
			polygon([
				[x - 6, 202],
				[x, 194],
				[x + 6, 202]
			]) +
			polygon([
				[x - 7.6, 262],
				[x - 6.9, 246],
				[x + 6.9, 246],
				[x + 7.6, 262]
			]),
		lamp: rect(x - 4, 202, 8, 9)
	};
}

function sailboat(x: number, y: number, scale: number): Shape[] {
	const s = (value: number): number => value * scale;
	return [
		{
			tone: 'ripple',
			opacity: 0.8,
			d:
				polygon([
					[x - s(1), y - s(5)],
					[x - s(1), y - s(40)],
					[x - s(17), y - s(5)]
				]) +
				polygon([
					[x + s(2), y - s(5)],
					[x + s(2), y - s(34)],
					[x + s(12), y - s(5)]
				])
		},
		{
			tone: 'front',
			d: `M${n(x - s(20))} ${n(y - s(3))}H${n(x + s(19))}Q${n(x + s(13))} ${n(y + s(4))} ${n(x + s(8))} ${n(y + s(4))}H${n(x - s(12))}Q${n(x - s(17))} ${n(y + s(3))} ${n(x - s(20))} ${n(y - s(3))}z`
		}
	];
}

/** Retícula de huecos; se dibuja solo una parte, como si el resto estuviera a oscuras. */
function windows(
	rng: Random,
	x: number,
	y: number,
	width: number,
	height: number,
	density: number
): string {
	const columns = Math.floor((width + 5) / 9);
	const rows = Math.floor((height + 7) / 12);
	if (columns < 1 || rows < 1) {
		return '';
	}
	const left = x + (width - (columns * 9 - 5)) / 2;
	let path = '';
	for (let row = 0; row < rows; row += 1) {
		for (let column = 0; column < columns; column += 1) {
			if (rng() < density) {
				path += rect(left + column * 9, y + row * 12, 4, 5.5);
			}
		}
	}
	return path;
}

// --- Vegetación ---------------------------------------------------------------------------------

function roundTree(x: number, base: number, radius: number): string {
	return (
		circle(x, base - radius * 1.7, radius) +
		circle(x + radius * 0.75, base - radius * 1.25, radius * 0.7) +
		rect(x - 0.8, base - radius, 1.6, radius + 2)
	);
}

function cypress(x: number, base: number, height: number): string {
	const half = height * 0.13;
	const top = base - height;
	return (
		`M${n(x)} ${n(base)}C${n(x - half * 1.5)} ${n(base - height * 0.2)} ${n(x - half)} ${n(base - height * 0.7)} ${n(x)} ${n(top)}` +
		`C${n(x + half)} ${n(base - height * 0.7)} ${n(x + half * 1.5)} ${n(base - height * 0.2)} ${n(x)} ${n(base)}z`
	);
}

function conifer(x: number, base: number, height: number): string {
	const half = height * 0.19;
	const at = (part: number): number => base - height * part;
	return polygon([
		[x, at(1)],
		[x + half * 0.5, at(0.66)],
		[x + half * 0.24, at(0.66)],
		[x + half * 0.78, at(0.36)],
		[x + half * 0.4, at(0.36)],
		[x + half, at(0.05)],
		[x - half, at(0.05)],
		[x - half * 0.4, at(0.36)],
		[x - half * 0.78, at(0.36)],
		[x - half * 0.24, at(0.66)],
		[x - half * 0.5, at(0.66)]
	]);
}

function palm(x: number, base: number, height: number, lean: number): string {
	const top = base - height;
	const crown = x + lean;
	const fronds = [
		[-15, 5],
		[-13, -5],
		[-5, -10],
		[6, -10],
		[13, -5],
		[15, 5]
	];
	return (
		`M${n(x - 1.3)} ${n(base)}Q${n(x)} ${n(base - height / 2)} ${n(crown - 0.8)} ${n(top)}h1.6Q${n(x + 2)} ${n(base - height / 2)} ${n(x + 1.3)} ${n(base)}z` +
		fronds
			.map(
				([dx, dy]) =>
					`M${n(crown)} ${n(top)}Q${n(crown + dx * 0.55)} ${n(top + dy - 7)} ${n(crown + dx)} ${n(top + dy)}Q${n(crown + dx * 0.5)} ${n(top + dy - 2.5)} ${n(crown)} ${n(top + 1.5)}z`
			)
			.join('')
	);
}

function treeLine(
	rng: Random,
	base: number,
	radius: readonly [number, number],
	gap: readonly [number, number]
): string {
	let path = '';
	fillRow(rng, 0, SCENE_WIDTH, [8, 14], gap, (x) => {
		path += roundTree(x, base, range(rng, ...radius));
	});
	return path;
}

// --- Relieve ------------------------------------------------------------------------------------

/** Altura (y) del terreno en cada x. */
type Profile = (x: number) => number;

interface Bump {
	center: number;
	width: number;
	height: number;
}

function bump(center: number, width: number, height: number): Bump {
	return { center, width, height };
}

function scatteredBumps(
	rng: Random,
	count: number,
	width: readonly [number, number],
	height: readonly [number, number]
): Bump[] {
	const spacing = SCENE_WIDTH / count;
	return Array.from({ length: count }, (_, index) =>
		bump((index + range(rng, 0.15, 0.85)) * spacing, range(rng, ...width), range(rng, ...height))
	);
}

/** Lomas suaves. La irregularidad crece con la altura para que lo llano siga siendo llano. */
function hills(base: number, bumps: Bump[], noise: Profile, roughness: number): Profile {
	return (x) => {
		const height = bumps.reduce(
			(total, item) =>
				total + item.height * Math.exp(-(((x - item.center) / item.width) ** 2)),
			0
		);
		return base - height - (noise(x) - 0.5) * roughness * Math.min(1, height / 24);
	};
}

/** Cordillera: picos asimétricos que se cruzan en collados y dos escalas de rugosidad. */
function mountainRange(
	rng: Random,
	base: number,
	height: number,
	count: number,
	ruggedness: number
): Profile {
	const spacing = SCENE_WIDTH / count;
	const peaks = Array.from({ length: count + 2 }, (_, index) => ({
		center: (index - 0.5 + range(rng, -0.3, 0.3)) * spacing,
		height: height * range(rng, 0.58, 1),
		left: spacing * range(rng, 0.75, 1.3),
		right: spacing * range(rng, 0.75, 1.3)
	}));
	const coarse = valueNoise(rng, 74);
	const fine = valueNoise(rng, 26);
	return (x) => {
		const crest = peaks.reduce((highest, peak) => {
			const distance = Math.abs(x - peak.center) / (x < peak.center ? peak.left : peak.right);
			return Math.max(highest, peak.height * Math.max(0, 1 - distance) ** 1.2);
		}, height * 0.16);
		return base - crest - ((coarse(x) - 0.5) * 26 + (fine(x) - 0.5) * 11) * ruggedness;
	};
}

function ridgePath(profile: Profile): string {
	let path = `M0 ${SCENE_HEIGHT}`;
	for (let x = 0; x <= SCENE_WIDTH; x += 16) {
		path += `L${x} ${n(profile(x))}`;
	}
	return `${path}V${SCENE_HEIGHT}z`;
}

function smoothPath(profile: Profile): string {
	const step = 40;
	let path = `M0 ${SCENE_HEIGHT}V${n(profile(0))}`;
	for (let x = step; x < SCENE_WIDTH; x += step) {
		const y = profile(x);
		path += `Q${x} ${n(y)} ${x + step / 2} ${n((y + profile(x + step)) / 2)}`;
	}
	return `${path}L${SCENE_WIDTH} ${n(profile(SCENE_WIDTH))}V${SCENE_HEIGHT}z`;
}

/** Nieve entre la cresta y una cota irregular: baja más por las canales que por los espolones. */
function snowCaps(rng: Random, profile: Profile, level: number): string {
	const ragged = valueNoise(rng, 20);
	let ridge = '';
	let edge = '';
	for (let x = 0; x <= SCENE_WIDTH; x += 16) {
		const top = profile(x);
		const bottom = Math.max(top, Math.min(level + (ragged(x) - 0.5) * 44, top + 46));
		ridge += `${ridge ? 'L' : 'M'}${x} ${n(top)}`;
		edge = `L${x} ${n(bottom)}${edge}`;
	}
	return `${ridge}${edge}z`;
}

// --- Azar reproducible y trazado ------------------------------------------------------------------

type Random = () => number;

/** mulberry32: pequeño, rápido y con el mismo resultado en el servidor y en el navegador. */
function createRandom(seed: number): Random {
	let state = (seed * 2_654_435_761) >>> 0;
	return () => {
		state = (state + 0x6d2b79f5) >>> 0;
		let value = Math.imul(state ^ (state >>> 15), state | 1);
		value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
		return ((value ^ (value >>> 14)) >>> 0) / 4_294_967_296;
	};
}

function range(rng: Random, min: number, max: number): number {
	return min + rng() * (max - min);
}

/** Ruido suave entre 0 y 1; `scale` es la distancia entre valores independientes. */
function valueNoise(rng: Random, scale: number): Profile {
	const values = Array.from({ length: Math.ceil(SCENE_WIDTH / scale) + 3 }, rng);
	return (x) => {
		const position = clamp(x / scale, 0, values.length - 2);
		const index = Math.floor(position);
		const part = position - index;
		return mix(values[index], values[index + 1], part * part * (3 - 2 * part));
	};
}

function fillRow(
	rng: Random,
	from: number,
	to: number,
	width: readonly [number, number],
	gap: readonly [number, number],
	draw: (x: number, width: number) => void
): void {
	let x = from;
	while (x < to) {
		const current = range(rng, ...width);
		draw(x, current);
		x += current + range(rng, ...gap);
	}
}

function clamp(value: number, min: number, max: number): number {
	return Math.min(max, Math.max(min, value));
}

function mix(from: number, to: number, amount: number): number {
	return from + (to - from) * amount;
}

function smoothstep(from: number, to: number, value: number): number {
	const part = clamp((value - from) / (to - from), 0, 1);
	return part * part * (3 - 2 * part);
}

/** Un decimal basta a esta escala y ahorra mucho HTML. */
function n(value: number): string {
	return String(Math.round(value * 10) / 10);
}

function rect(x: number, y: number, width: number, height: number): string {
	return `M${n(x)} ${n(y)}h${n(width)}v${n(height)}h${n(-width)}z`;
}

function circle(x: number, y: number, radius: number): string {
	const r = n(radius);
	return `M${n(x - radius)} ${n(y)}a${r} ${r} 0 1 1 ${n(radius * 2)} 0a${r} ${r} 0 1 1 ${n(-radius * 2)} 0z`;
}

function arch(x: number, y: number, width: number, height: number): string {
	const r = width / 2;
	return `M${n(x)} ${n(y + height)}v${n(-(height - r))}a${n(r)} ${n(r)} 0 0 1 ${n(width)} 0v${n(height - r)}z`;
}

function polygon(points: ReadonlyArray<readonly [number, number]>): string {
	return `M${points.map(([x, y]) => `${n(x)} ${n(y)}`).join('L')}z`;
}

// --- Color --------------------------------------------------------------------------------------

export interface CityscapePalette {
	tones: Record<Tone, string>;
	/** Bruma del horizonte. */
	haze: string;
	water: readonly [top: string, bottom: string];
	/** Luces encendidas: de 0 a 1. De día quedan como reflejos en los cristales. */
	lightOpacity: number;
	/** Resplandor de la ciudad sobre el horizonte. */
	glow: string;
	glowOpacity: number;
	orb: string;
}

const HAZE_LIGHT: Record<DayPhase, string> = {
	night: '#5b74b0',
	dawn: '#f3b9a0',
	day: '#d3e8f7',
	dusk: '#f7ab73'
};

const INK: Record<DayPhase, string> = {
	night: '#040916',
	dawn: '#1a1735',
	day: '#0a2036',
	dusk: '#190f2b'
};

/** Con el cielo cubierto los planos se acercan entre sí; con niebla, casi se confunden. */
const DEPTH: Partial<Record<WeatherCondition, number>> = { fog: 0.62, snow: 0.84, rain: 0.92 };

export function cityscapePalette(
	condition: WeatherCondition,
	phase: DayPhase,
	snowy: boolean
): CityscapePalette {
	const [, , horizon] = skyGradient(condition, phase);
	const open = isOpenSky(condition);
	const ink = INK[phase];
	const haze = mixColor(
		horizon,
		open ? HAZE_LIGHT[phase] : phase === 'night' ? '#56657f' : '#b9c8d4',
		open ? 0.34 : 0.24
	);
	const depth = DEPTH[condition] ?? 1;
	const plane = (amount: number): string => mixColor(haze, ink, amount * depth);

	const isDark = phase === 'night' || phase === 'dusk';
	const snow = mixColor(haze, '#ffffff', isDark ? 0.42 : 0.8);
	// La teja solo se distingue con luz.
	const tile = phase === 'night' ? 0.06 : phase === 'day' && open ? 0.3 : 0.2;
	const roof = (amount: number): string =>
		snowy ? mixColor(snow, ink, amount * 0.22) : mixColor(plane(amount), '#a4512f', tile);

	const litByClouds = condition === 'storm' || condition === 'fog' || condition === 'rain';
	return {
		tones: {
			far: plane(0.12),
			mid: plane(0.32),
			near: plane(0.52),
			wall1: plane(0.4),
			wall2: plane(0.55),
			wall3: plane(0.66),
			roof1: roof(0.54),
			roof2: roof(0.7),
			roof3: roof(0.8),
			shade: ink,
			front: plane(0.88),
			ground: snowy ? mixColor(snow, ink, isDark ? 0.62 : 0.36) : plane(0.96),
			snow,
			ripple: mixColor(haze, '#ffffff', 0.5),
			light: phase === 'day' && !litByClouds ? mixColor(haze, '#ffffff', 0.45) : '#ffd28a'
		},
		haze,
		water: [mixColor(haze, ink, 0.2), mixColor(horizon, ink, 0.74)],
		lightOpacity: phase === 'night' ? 0.92 : phase === 'dusk' ? 0.86 : phase === 'dawn' ? 0.5 : 0.34,
		glow: isDark ? '#ffb567' : HAZE_LIGHT[phase],
		glowOpacity: phase === 'night' ? 0.26 : phase === 'dusk' ? 0.4 : phase === 'dawn' ? 0.36 : 0.22,
		orb: phase === 'night' ? '#eef2ff' : phase === 'day' ? '#ffeab8' : '#ffd19a'
	};
}

function mixColor(from: string, to: string, amount: number): string {
	const channel = (index: number): string => {
		const start = parseInt(from.slice(1 + index * 2, 3 + index * 2), 16);
		const end = parseInt(to.slice(1 + index * 2, 3 + index * 2), 16);
		return Math.round(mix(start, end, clamp(amount, 0, 1)))
			.toString(16)
			.padStart(2, '0');
	};
	return `#${channel(0)}${channel(1)}${channel(2)}`;
}
