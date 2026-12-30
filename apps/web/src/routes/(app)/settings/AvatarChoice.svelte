<script lang="ts">
	import anatomical from '#lib/components/animation/avatars/anatomical.webp';
	import classic from '#lib/components/animation/avatars/classic.webp';
	import hero from '#lib/components/animation/avatars/hero.webp';
	import ninja from '#lib/components/animation/avatars/ninja.webp';
	import robot from '#lib/components/animation/avatars/robot.webp';
	import stickman from '#lib/components/animation/avatars/stickman.webp';
	import { AVATAR_LABELS } from '#lib/format/avatars.js';
	import type { Avatar } from '#lib/server/domain/index.js';
	import Icon from '#lib/ui/Icon.svelte';
	import Notice from '#lib/ui/Notice.svelte';
	import { chooseAvatar } from './settings.remote.js';

	// Choix de l'avatar des animations, enregistré dès qu'on le touche.
	let { avatars, saved }: { avatars: readonly Avatar[]; saved: Avatar } = $props();

	const IMAGES: Record<Avatar, string> = { stickman, classic, robot, ninja, hero, anatomical };

	let form = $state<HTMLFormElement>();
	/** Choix pas encore enregistré. */
	let wanted = $state<Avatar>();
	let failed = $state(false);
	const shown = $derived(wanted ?? saved);

	function choose(avatar: Avatar) {
		wanted = avatar;
		failed = false;
		// Un envoi à la fois : le dernier choix part à la fin de l'envoi en cours.
		if (chooseAvatar.pending === 0) form?.requestSubmit();
	}

	const enhanced = chooseAvatar.enhance(async ({ submit }) => {
		const sent = wanted;
		try {
			failed = !(await submit());
		} catch {
			failed = true;
		}
		if (wanted === sent) wanted = undefined;
		else form?.requestSubmit();
	});
</script>

<form {...enhanced} bind:this={form} class="flex flex-col gap-3">
	<fieldset class="grid grid-cols-3 gap-2" aria-labelledby="avatar-title">
		{#each avatars as id (id)}
			<label
				class="relative flex cursor-pointer flex-col items-center gap-1 rounded-xl border border-line-strong bg-raised px-1 pt-2 pb-2.5 has-checked:border-accent has-checked:bg-accent-soft has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-focus"
			>
				<input
					{...chooseAvatar.fields.avatar.as('radio', id)}
					class="sr-only"
					checked={id === shown}
					onchange={() => choose(id)}
				/>
				<img src={IMAGES[id]} alt="" width="300" height="360" class="h-auto w-full max-w-28" />
				<span class="text-sm font-medium">{AVATAR_LABELS[id]}</span>
				{#if id === shown}
					<Icon name="check" size={18} class="absolute top-2 right-2 text-accent-text" />
				{/if}
			</label>
		{/each}
	</fieldset>
	{#if failed}
		<Notice tone="danger" title="Avatar pas enregistré">Vérifie ta connexion et réessaie.</Notice>
	{/if}
</form>
