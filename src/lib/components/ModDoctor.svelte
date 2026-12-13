<script>
	import Doctor from "../doctor/Doctor.svelte";
	import HelpfulLinksPanel from "./HelpfulLinksPanel.svelte";
	import { modDoctorLinks } from "../data/helpfulLinks.js";
</script>

<Doctor>
	{#snippet related(analysis)}
		<HelpfulLinksPanel ariaLabel="Related mod doctor tools" links={modDoctorLinks(analysis)} tone="support" />
	{/snippet}
</Doctor>
