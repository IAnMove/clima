<script lang="ts">
	const build = __BUILD_COMMIT__;
</script>

<footer>
	<div class="wrap">
		<p>
			Datos meteorológicos elaborados por la
			<a href="https://www.aemet.es/es/portada" rel="external">Agencia Estatal de Meteorología — AEMET</a>.
		</p>
		<p class="muted">
			Esta web muestra la predicción municipal de AEMET y no emite avisos. Si el tiempo se
			complica, consulta los
			<a href="https://www.aemet.es/es/eltiempo/prediccion/avisos" rel="external">avisos oficiales</a>.
		</p>
		<ul>
			<li><a href="/#comunidades">Comunidades y provincias</a></li>
			<li><a href="https://iaen.es">iaen.es</a></li>
			<li><a href="mailto:contacto@iaen.es">contacto@iaen.es</a></li>
			<li class="muted build">Versión {build}</li>
		</ul>
	</div>
</footer>

<style>
	footer {
		border-top: 1px solid var(--line);
		padding-block: 2rem 2.5rem;
		font-size: var(--step-small);
	}

	.wrap {
		display: grid;
		gap: 0.6rem;
	}

	p {
		max-width: 75ch;
	}

	ul {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0 1.5rem;
		margin-top: 0.5rem;
	}

	li a {
		display: inline-flex;
		align-items: center;
		min-height: 44px;
	}

	.build {
		margin-left: auto;
	}
</style>
