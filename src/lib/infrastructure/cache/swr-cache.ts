export interface SwrCacheOptions<V> {
	/** Tiempo (ms) que un valor se considera fresco. Puede depender del valor. */
	ttlMs: number | ((value: V) => number);
	/** Ventana extra (ms) en la que se sirve el valor caducado mientras se revalida o si el origen falla. */
	staleMs: number;
	/** Tiempo (ms) que se recuerda un fallo para no martillear el origen (0 = no se recuerda). */
	errorTtlMs?: number;
	/** Límite estricto de entradas: al superarlo se expulsa la menos usada (LRU). */
	maxEntries: number;
}

interface CacheEntry<V> {
	value: V;
	freshUntil: number;
	staleUntil: number;
}

interface FailureEntry {
	until: number;
	error: unknown;
}

/**
 * Caché en memoria con TTL, stale-while-revalidate, dedupe de peticiones en vuelo,
 * caché negativa de errores y expulsión LRU. Nunca guarda más de `maxEntries` valores
 * ni más de `maxEntries` fallos.
 */
export class SwrCache<V> {
	private readonly entries = new Map<string, CacheEntry<V>>();
	private readonly inFlight = new Map<string, Promise<V>>();
	private readonly failures = new Map<string, FailureEntry>();
	private readonly maxEntries: number;

	constructor(private readonly options: SwrCacheOptions<V>) {
		this.maxEntries = Math.max(1, Math.floor(options.maxEntries));
	}

	get(key: string, loader: () => Promise<V>): Promise<V> {
		const entry = this.liveEntry(key);
		if (!entry) {
			return this.load(key, loader);
		}

		this.touch(key, entry);
		if (entry.freshUntil <= Date.now()) {
			// Revalidación en segundo plano; si falla seguimos sirviendo el dato caducado.
			this.load(key, loader).catch(() => undefined);
		}
		return Promise.resolve(entry.value);
	}

	/** Devuelve el valor (fresco o caducado) sin disparar cargas ni alterar el orden LRU. */
	peek(key: string): V | undefined {
		return this.liveEntry(key)?.value;
	}

	private liveEntry(key: string): CacheEntry<V> | undefined {
		const entry = this.entries.get(key);
		if (entry && entry.staleUntil <= Date.now()) {
			this.entries.delete(key);
			return undefined;
		}
		return entry;
	}

	private load(key: string, loader: () => Promise<V>): Promise<V> {
		const pending = this.inFlight.get(key);
		if (pending) {
			return pending;
		}

		const failure = this.failures.get(key);
		if (failure) {
			if (failure.until > Date.now()) {
				return Promise.reject(failure.error);
			}
			this.failures.delete(key);
		}

		const request = Promise.resolve()
			.then(loader)
			.then(
				(value) => {
					this.store(key, value);
					this.failures.delete(key);
					return value;
				},
				(error: unknown) => {
					this.recordFailure(key, error);
					throw error;
				}
			)
			.finally(() => {
				this.inFlight.delete(key);
			});

		this.inFlight.set(key, request);
		return request;
	}

	private store(key: string, value: V): void {
		const now = Date.now();
		const { ttlMs, staleMs } = this.options;
		const ttl = typeof ttlMs === 'function' ? ttlMs(value) : ttlMs;

		this.entries.delete(key);
		this.entries.set(key, { value, freshUntil: now + ttl, staleUntil: now + ttl + staleMs });
		this.evict(this.entries);
	}

	private recordFailure(key: string, error: unknown): void {
		const errorTtl = this.options.errorTtlMs ?? 0;
		if (errorTtl <= 0) {
			return;
		}

		this.failures.delete(key);
		this.failures.set(key, { until: Date.now() + errorTtl, error });
		this.evict(this.failures);
	}

	/** Un `Map` conserva el orden de inserción: la primera clave es la menos usada. */
	private evict(map: Map<string, unknown>): void {
		for (const key of map.keys()) {
			if (map.size <= this.maxEntries) {
				return;
			}
			map.delete(key);
		}
	}

	private touch(key: string, entry: CacheEntry<V>): void {
		this.entries.delete(key);
		this.entries.set(key, entry);
	}
}
