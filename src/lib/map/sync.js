export function hasCloudPinSyncConfig({ supabaseUrl, supabaseAnonKey, supabasePinsTable, mapId }) {
	return Boolean(supabaseUrl && supabaseAnonKey && supabasePinsTable && mapId);
}

export function canPushCloudPins({ hasConfig, authAccessToken, authUserEmail, canEdit }) {
	return Boolean(hasConfig && authAccessToken && authUserEmail && canEdit);
}

export function resolveCloudSyncAction({ hasConfig, visibilityState, isDirty }) {
	if (!hasConfig) {
		return "none";
	}
	if (visibilityState === "hidden") {
		return "none";
	}
	if (isDirty) {
		return "push";
	}
	return "pull";
}

export function createMapSaveQueue() {
	const revisions = new Map();
	const pending = new Map();
	const writing = new Set();
	return {
		revision: (mapId) => revisions.get(mapId) || 0,
		hasPending: (mapId) => pending.has(mapId),
		stage(mapId, value) {
			revisions.set(mapId, (revisions.get(mapId) || 0) + 1);
			pending.set(mapId, value);
		},
		async flush(mapId, write) {
			if (writing.has(mapId) || !pending.has(mapId)) return false;
			writing.add(mapId);
			try {
				while (pending.has(mapId)) {
					const revision = revisions.get(mapId);
					await write(pending.get(mapId));
					if (revisions.get(mapId) === revision) pending.delete(mapId);
				}
				return true;
			} finally {
				writing.delete(mapId);
			}
		},
	};
}
