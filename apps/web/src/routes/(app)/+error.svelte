<script lang="ts">
	import { page } from '$app/state';
	import ErrorState from '#lib/components/ErrorState.svelte';
</script>

<!-- Dans le cadre de l'application : la navigation reste disponible. -->
<div class="flex flex-col px-4 pt-12 pb-10">
	<ErrorState status={page.status} message={page.error?.message} />
</div>
