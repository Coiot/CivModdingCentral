export function buildScreenItems(screens) {
	return screens.map((screen) => ({
		id: `ui-screen-${screen.id}`,
		type: "UI Screen",
		title: screen.label,
		subtitle: "UI Screen Helper",
		href: `/ui-screen-viewer?${new URLSearchParams({ screen: screen.id })}`,
		identifiers: [screen.id],
		keywords: [screen.id, ...screen.fields.map((field) => field.label), ...screen.states.map((state) => state.label)],
		priority: 9,
	}));
}

export function buildPlannerTaskItems(tracks, tasks) {
	const byId = new Map(tasks.map((task) => [task.id, task]));
	return tracks.flatMap((track) => track.deliverableIds.map((id) => {
		const task = byId.get(id);
		return {
			id: `planner-task-${track.id}-${id}`,
			type: "Planner Task",
			title: task.label,
			subtitle: `Guided Planner · ${track.label}`,
			href: `/guided-planner?${new URLSearchParams({ lane: track.id, task: id })}`,
			identifiers: [id],
			keywords: [id, track.id, task.pillar, task.summary],
			priority: 9,
			preview: { copy: task.summary, meta: [track.label] },
		};
	}));
}

export function buildCbrxTechItems({ technologies, eras, textByTag }) {
	const eraNames = new Map(eras.map((era) => [era.Type, era.Description]));
	return technologies.map((tech) => ({
		id: `tech-tree-cbrx-${tech.Type}`,
		type: "Technology",
		title: textByTag[tech.Description] || tech.Description,
		subtitle: `CBRX · ${eraNames.get(tech.Era)} · ${tech.Cost} science`,
		href: `/tech-tree-viewer?dataset=cbrx#${tech.Type}`,
		identifiers: [tech.Type],
		keywords: [tech.Type, tech.Description, "CBRX S5", "CBRX Season 5", tech.Era],
		priority: 8,
		resultGroup: "content",
	}));
}
