<script lang="ts">
	import { resolve } from '$app/paths';
	import PageHeader from '#lib/components/PageHeader.svelte';
	import SubmitButton from '#lib/components/form/SubmitButton.svelte';
	import { logout } from '#lib/remote/logout.remote.js';
	import type { PageProps } from './$types';
	import AvatarChoice from './AvatarChoice.svelte';
	import DefaultEquipment from './DefaultEquipment.svelte';

	let { data }: PageProps = $props();
</script>

<svelte:head><title>Réglages · Proga</title></svelte:head>

<div class="flex flex-col gap-6 px-4 pb-12">
	<PageHeader title="Réglages" back={{ href: '/', label: 'Aujourd’hui' }} />

	<section class="flex flex-col gap-4" aria-labelledby="equipment-title">
		<h2 id="equipment-title" class="text-lg font-semibold text-ink">Matériel</h2>
		<DefaultEquipment
			options={data.allEquipment}
			saved={data.equipment}
			labelledby="equipment-title"
		/>
	</section>

	<section class="flex flex-col gap-4" aria-labelledby="avatar-title">
		<div class="flex flex-col gap-1">
			<h2 id="avatar-title" class="text-lg font-semibold text-ink">Avatar</h2>
			<p class="text-sm text-ink-2">Il montre les mouvements sur la fiche des exercices.</p>
		</div>
		<AvatarChoice avatars={data.avatars} saved={data.avatar} />
	</section>

	<section class="flex flex-col gap-4" aria-labelledby="account-title">
		<div class="flex flex-col gap-1">
			<h2 id="account-title" class="text-lg font-semibold text-ink">Compte</h2>
			<p class="text-sm text-ink-2">Connecté avec {data.user.email}.</p>
		</div>
		<form {...logout}>
			<SubmitButton remote={logout} icon="logout">Se déconnecter</SubmitButton>
		</form>
	</section>

	<!-- CC BY-SA 4.0 : l'auteur, la licence et le lien vers les détails restent visibles. -->
	<p class="text-sm text-ink-2">
		Animations dérivées d’Écorché, CC BY-SA 4.0 ·
		<a class="text-accent-text underline" href={resolve('settings/credits')}>Détails</a>
	</p>
</div>
