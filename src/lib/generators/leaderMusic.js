import { escapeSqlLiteral, normalizeDisplayName, stripPrefix } from "./values.js";

export function leaderMusicSql({ leaderType, fileStem, civSuffix }, peaceFile, warFile) {
	const leader = stripPrefix(leaderType, "LEADER_");
	const tracks = [[peaceFile, "Peace"], [warFile, "War"]].map(([name, state]) => ({
		file: escapeSqlLiteral(normalizeDisplayName(name, `${fileStem}_${state}`)),
		script: `AS2D_LEADER_MUSIC_${leader}_${state.toUpperCase()}`,
		sound: `SND_LEADER_MUSIC_${civSuffix}_${leader}_${state.toUpperCase()}`,
	}));
	return [
		"INSERT INTO Audio_Sounds (SoundID, Filename, LoadType) VALUES",
		tracks.map(t => `\t('${t.sound}', '${t.file}', 'DynamicResident')`).join(",\n") + ";",
		"",
		"INSERT INTO Audio_2DSounds (ScriptID, SoundID, SoundType, TaperSoundtrackVolume, MinVolume, MaxVolume, IsMusic, Looping) VALUES",
		tracks.map(t => `\t('${t.script}', '${t.sound}', 'GAME_MUSIC', -1.0, 50, 50, 1, 0)`).join(",\n") + ";",
	].join("\n");
}
