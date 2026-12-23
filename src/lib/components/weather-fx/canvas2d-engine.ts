import type { WeatherFxInput } from './types';
import {
	WeatherFxSimulation,
	sampleCloudPuff,
	sampleFogLobe,
	type CloudParticle,
	type RainParticle
} from './simulation';

const MAX_RENDER_DPR = 1.75;
/** Las nubes son difusas: basta con prerrenderizarlas pequeñas y ampliarlas. */
const CLOUD_SPRITE_WIDTH = 360;
const CLOUD_SPAN_X = 1.8;
const CLOUD_SPAN_Y = 2.8;
const RAIN_DEPTH_BUCKETS = 3;

interface Star {
	x: number;
	y: number;
	radius: number;
	phase: number;
}

/**
 * Pinta la simulación sobre un canvas 2D. Las nubes y la niebla se dibujan una vez en
 * lienzos auxiliares y después solo se copian, que es lo que la mantiene ligera en móvil.
 * El bucle se detiene por completo cuando la escena no se ve.
 */
export class WeatherFxEngine {
	private readonly context: CanvasRenderingContext2D;
	private readonly simulation = new WeatherFxSimulation();
	private readonly cloudSprites = new WeakMap<CloudParticle, HTMLCanvasElement>();
	private readonly fogSprite = createFogSprite();
	private readonly stars: Star[] = createStars(110);
	private animationHandle = 0;
	private lastTime = 0;
	private elapsedMs = 0;
	private frameBudgetMs = 0;
	private width = 0;
	private height = 0;
	private visible = true;

	constructor(
		private readonly canvas: HTMLCanvasElement,
		private input: WeatherFxInput
	) {
		const context = canvas.getContext('2d', { alpha: true });
		if (!context) {
			throw new Error('El navegador no ofrece un contexto 2D');
		}
		this.context = context;
		this.simulation.setInput(input);
		document.addEventListener('visibilitychange', this.syncLoop);
	}

	setInput(input: WeatherFxInput): void {
		const qualityChanged = input.qualityScale !== this.input.qualityScale;
		this.input = input;
		this.simulation.setInput(input);
		if (qualityChanged) {
			this.applyResolution();
		}
		this.syncLoop();
	}

	resize(width: number, height: number): void {
		const nextWidth = Math.max(1, Math.floor(width));
		const nextHeight = Math.max(1, Math.floor(height));
		if (nextWidth === this.width && nextHeight === this.height) {
			return;
		}
		this.width = nextWidth;
		this.height = nextHeight;
		this.simulation.resize(nextWidth, nextHeight);
		this.applyResolution();
		this.syncLoop();
	}

	/** La escena ha entrado o salido de la pantalla. */
	setVisible(visible: boolean): void {
		this.visible = visible;
		this.syncLoop();
	}

	destroy(): void {
		document.removeEventListener('visibilitychange', this.syncLoop);
		this.stop();
	}

	private readonly syncLoop = (): void => {
		if (!this.width || !this.visible || document.hidden) {
			this.stop();
			return;
		}
		if (this.input.still) {
			this.stop();
			this.drawStill();
			return;
		}
		if (!this.animationHandle) {
			this.lastTime = performance.now();
			this.frameBudgetMs = 0;
			this.animationHandle = requestAnimationFrame(this.tick);
		}
	};

	private stop(): void {
		cancelAnimationFrame(this.animationHandle);
		this.animationHandle = 0;
	}

	private readonly tick = (now: number): void => {
		this.animationHandle = requestAnimationFrame(this.tick);

		const elapsed = Math.max(0, Math.min(220, now - this.lastTime));
		this.lastTime = now;
		this.frameBudgetMs += elapsed;
		if (this.frameBudgetMs < resolveFrameIntervalMs(this.input.qualityScale) - 1) {
			return;
		}

		this.elapsedMs += this.frameBudgetMs;
		this.simulation.step(this.frameBudgetMs / 1000);
		this.frameBudgetMs = 0;
		this.draw();
	};

	private drawStill(): void {
		for (let index = 0; index < 24; index += 1) {
			this.simulation.step(0.05);
		}
		this.draw();
	}

	private applyResolution(): void {
		if (!this.width) {
			return;
		}
		const dpr = Math.min(
			window.devicePixelRatio || 1,
			MAX_RENDER_DPR,
			resolveDprCap(this.input.qualityScale)
		);
		this.canvas.width = Math.max(1, Math.floor(this.width * dpr));
		this.canvas.height = Math.max(1, Math.floor(this.height * dpr));
		this.context.setTransform(dpr, 0, 0, dpr, 0, 0);
	}

	private draw(): void {
		const ctx = this.context;
		ctx.clearRect(0, 0, this.width, this.height);

		this.drawStars(ctx);
		this.drawClouds(ctx);
		this.drawFog(ctx);
		this.drawWind(ctx);
		this.drawRain(ctx);
		this.drawSnow(ctx);
		this.drawSplashes(ctx);
		if (!this.input.still) {
			this.drawStormFlash(ctx);
		}
	}

	private drawStars(ctx: CanvasRenderingContext2D): void {
		const { condition, isNight } = this.input;
		const amount = !isNight ? 0 : condition === 'clear' ? 1 : condition === 'partly' ? 0.6 : 0;
		if (!amount) {
			return;
		}

		ctx.fillStyle = '#f4f7ff';
		for (const star of this.stars) {
			const twinkle = 0.65 + 0.35 * Math.sin(this.elapsedMs * 0.0011 + star.phase);
			ctx.globalAlpha = amount * twinkle * (1 - star.y) * 0.9;
			ctx.beginPath();
			ctx.arc(star.x * this.width, star.y * this.height * 0.75, star.radius, 0, Math.PI * 2);
			ctx.fill();
		}
		ctx.globalAlpha = 1;
	}

	private drawClouds(ctx: CanvasRenderingContext2D): void {
		ctx.globalAlpha = this.input.isNight ? 0.5 : 1;
		for (const cloud of this.simulation.getCloudParticles()) {
			let sprite = this.cloudSprites.get(cloud);
			if (!sprite) {
				sprite = createCloudSprite(cloud);
				this.cloudSprites.set(cloud, sprite);
			}
			const width = cloud.width * CLOUD_SPAN_X;
			const height = cloud.height * CLOUD_SPAN_Y;
			ctx.drawImage(sprite, cloud.x - width / 2, cloud.y - height / 2, width, height);
		}
		ctx.globalAlpha = 1;
	}

	private drawFog(ctx: CanvasRenderingContext2D): void {
		const fogParticles = this.simulation.getFogParticles();
		if (!fogParticles.length) {
			return;
		}

		ctx.globalCompositeOperation = 'screen';
		for (const fog of fogParticles) {
			for (let lobeIndex = 0; lobeIndex < 4; lobeIndex += 1) {
				const lobe = sampleFogLobe(fog, lobeIndex);
				ctx.globalAlpha = Math.min(1, lobe.alpha);
				ctx.drawImage(
					this.fogSprite,
					fog.x + lobe.offsetX - lobe.radiusX,
					fog.y + lobe.offsetY - lobe.radiusY,
					lobe.radiusX * 2,
					lobe.radiusY * 2
				);
			}
		}
		ctx.globalAlpha = 1;
		ctx.globalCompositeOperation = 'source-over';
	}

	private drawWind(ctx: CanvasRenderingContext2D): void {
		ctx.lineCap = 'round';
		ctx.lineWidth = 1.1;
		for (const gust of this.simulation.getWindParticles()) {
			ctx.beginPath();
			ctx.strokeStyle = `rgba(205, 234, 255, ${gust.alpha})`;
			ctx.moveTo(gust.x - gust.length, gust.y);
			ctx.lineTo(gust.x, gust.y + 1.3);
			ctx.stroke();
		}
	}

	/** Las gotas se agrupan por profundidad para trazarlas en tres pasadas y no en cientos. */
	private drawRain(ctx: CanvasRenderingContext2D): void {
		const drops = this.simulation.getRainParticles();
		if (!drops.length) {
			return;
		}

		const buckets: RainParticle[][] = Array.from({ length: RAIN_DEPTH_BUCKETS }, () => []);
		for (const drop of drops) {
			const position = (drop.depth - 0.58) / (1.4 - 0.58);
			const index = Math.floor(position * RAIN_DEPTH_BUCKETS);
			buckets[Math.min(RAIN_DEPTH_BUCKETS - 1, Math.max(0, index))].push(drop);
		}

		ctx.lineCap = 'round';
		buckets.forEach((bucket, index) => {
			const depth = 0.7 + index * 0.28;
			ctx.beginPath();
			ctx.strokeStyle = `rgba(185, 227, 255, ${0.2 + depth * 0.22})`;
			ctx.lineWidth = 1.2 * depth;
			for (const drop of bucket) {
				ctx.moveTo(drop.x, drop.y);
				ctx.lineTo(drop.x - drop.length * 0.24, drop.y - drop.length);
			}
			ctx.stroke();
		});
	}

	private drawSnow(ctx: CanvasRenderingContext2D): void {
		for (const flake of this.simulation.getSnowParticles()) {
			ctx.beginPath();
			ctx.fillStyle = `rgba(250, 253, 255, ${0.32 + flake.depth * 0.34})`;
			ctx.arc(flake.x, flake.y, flake.radius, 0, Math.PI * 2);
			ctx.fill();
		}
	}

	private drawSplashes(ctx: CanvasRenderingContext2D): void {
		for (const splash of this.simulation.getSplashParticles()) {
			ctx.beginPath();
			ctx.fillStyle = `rgba(204, 236, 255, ${Math.max(0, splash.life * 2.4)})`;
			ctx.arc(splash.x, splash.y, splash.size, 0, Math.PI * 2);
			ctx.fill();
		}
	}

	private drawStormFlash(ctx: CanvasRenderingContext2D): void {
		const flash = this.simulation.getStormFlash();
		if (flash > 0) {
			ctx.fillStyle = `rgba(225, 240, 255, ${flash * 0.26})`;
			ctx.fillRect(0, 0, this.width, this.height);
		}
	}
}

function createCloudSprite(cloud: CloudParticle): HTMLCanvasElement {
	const sprite = document.createElement('canvas');
	const scale = CLOUD_SPRITE_WIDTH / (cloud.width * CLOUD_SPAN_X);
	sprite.width = CLOUD_SPRITE_WIDTH;
	sprite.height = Math.max(1, Math.ceil(cloud.height * CLOUD_SPAN_Y * scale));

	const ctx = sprite.getContext('2d');
	if (!ctx) {
		return sprite;
	}

	// Origen en el centro de la nube y unidades de la escena.
	ctx.setTransform(scale, 0, 0, scale, sprite.width / 2, sprite.height / 2);
	paintEllipse(
		ctx, 0, cloud.height * 0.16, cloud.width * 0.58, cloud.height * 0.42,
		'57, 74, 95', cloud.alpha * 0.44
	);
	paintEllipse(
		ctx, 0, cloud.height * -0.04, cloud.width * 0.64, cloud.height * 0.5,
		'215, 228, 241', cloud.alpha * 0.22
	);
	for (let index = 0; index < cloud.puffCount; index += 1) {
		const puff = sampleCloudPuff(cloud, index);
		paintEllipse(
			ctx, puff.offsetX, puff.offsetY - puff.radiusY * 0.08, puff.radiusX, puff.radiusY,
			'212, 226, 240', puff.alpha
		);
		paintEllipse(
			ctx, puff.offsetX + puff.radiusX * 0.08, puff.offsetY + puff.radiusY * 0.14,
			puff.radiusX * 0.9, puff.radiusY * 0.78,
			'123, 143, 165', puff.alpha * 0.3
		);
	}
	return sprite;
}

function createFogSprite(): HTMLCanvasElement {
	const sprite = document.createElement('canvas');
	sprite.width = 256;
	sprite.height = 128;
	const ctx = sprite.getContext('2d');
	if (ctx) {
		paintEllipse(ctx, 128, 64, 128, 64, '214, 229, 243', 1);
	}
	return sprite;
}

function paintEllipse(
	ctx: CanvasRenderingContext2D,
	x: number,
	y: number,
	radiusX: number,
	radiusY: number,
	rgb: string,
	alpha: number
): void {
	ctx.save();
	ctx.translate(x, y);
	ctx.scale(radiusX / radiusY, 1);
	const gradient = ctx.createRadialGradient(0, 0, 0, 0, 0, radiusY);
	gradient.addColorStop(0, `rgba(${rgb}, ${alpha})`);
	gradient.addColorStop(0.5, `rgba(${rgb}, ${alpha * 0.8})`);
	gradient.addColorStop(1, `rgba(${rgb}, 0)`);
	ctx.fillStyle = gradient;
	ctx.beginPath();
	ctx.arc(0, 0, radiusY, 0, Math.PI * 2);
	ctx.fill();
	ctx.restore();
}

function createStars(count: number): Star[] {
	return Array.from({ length: count }, () => ({
		x: Math.random(),
		y: Math.random(),
		radius: 0.5 + Math.random() ** 3 * 1.2,
		phase: Math.random() * Math.PI * 2
	}));
}

function resolveDprCap(quality: number): number {
	if (quality <= 0.2) return 0.85;
	if (quality <= 0.32) return 1;
	if (quality <= 0.5) return 1.2;
	if (quality <= 0.72) return 1.45;
	return MAX_RENDER_DPR;
}

function resolveFrameIntervalMs(quality: number): number {
	if (quality <= 0.18) return 1000 / 20;
	if (quality <= 0.5) return 1000 / 30;
	if (quality <= 0.75) return 1000 / 40;
	return 1000 / 60;
}
