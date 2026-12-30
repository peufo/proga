<script lang="ts" module>
	import type { Domain } from '#lib/server/catalog/schema.js';
	import type { IconName } from '#lib/ui/Icon.svelte';

	const SIGNS: Record<Domain, { icon: IconName; color: string }> = {
		pull: { icon: 'domain-pull', color: 'bg-domain-pull/15 text-domain-pull' },
		core: { icon: 'domain-core', color: 'bg-domain-core/15 text-domain-core' },
		push: { icon: 'domain-push', color: 'bg-domain-push/15 text-domain-push' },
		balance: { icon: 'domain-balance', color: 'bg-domain-balance/15 text-domain-balance' },
		mobility: { icon: 'domain-mobility', color: 'bg-domain-mobility/15 text-domain-mobility' },
		legs: { icon: 'domain-legs', color: 'bg-domain-legs/15 text-domain-legs' }
	};
</script>

<script lang="ts">
	import Icon from '#lib/ui/Icon.svelte';

	// Signe d'un domaine : une icône et une teinte, car la teinte seule ne se lit pas pour tous. Il est
	// décoratif : le parent écrit ou annonce le nom du domaine.
	type Props = { domain: Domain; class?: string };

	let { domain, class: className = '' }: Props = $props();
</script>

<span
	data-domain={domain}
	class={[
		'flex size-5.5 shrink-0 items-center justify-center rounded-md',
		SIGNS[domain].color,
		className
	]}
>
	<Icon name={SIGNS[domain].icon} size={15} />
</span>
