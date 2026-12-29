<script lang="ts">
	import PageHeader from '#lib/components/PageHeader.svelte';
	import SubmitButton from '#lib/components/form/SubmitButton.svelte';
	import { logout } from '#lib/remote/logout.remote.js';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<svelte:head><title>Réglages · Proga</title></svelte:head>

<div class="flex flex-col gap-6 px-4 pb-12">
	<PageHeader title="Réglages" back={{ href: '/', label: 'Aujourd’hui' }} />

	<section class="flex flex-col gap-4" aria-labelledby="account-title">
		<div class="flex flex-col gap-1">
			<h2 id="account-title" class="text-lg font-semibold text-ink">Compte</h2>
			<p class="text-sm text-ink-2">Connecté avec {data.user.email}.</p>
		</div>
		<form {...logout}>
			<SubmitButton remote={logout} icon="logout">Se déconnecter</SubmitButton>
		</form>
	</section>
</div>
