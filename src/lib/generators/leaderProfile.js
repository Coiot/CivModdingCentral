import { escapeSqlLiteral } from "./values.js";

export const personalityColumns = [
	"VictoryCompetitiveness", "WonderCompetitiveness", "MinorCivCompetitiveness", "Boldness",
	"DiploBalance", "WarmongerHate", "DenounceWillingness", "DoFWillingness", "Loyalty",
	"Neediness", "Forgiveness", "Chattiness", "Meanness",
];

const weights = [
	["Leader_MajorCivApproachBiases", "MajorCivApproachType", "Bias"],
	["Leader_MinorCivApproachBiases", "MinorCivApproachType", "Bias"],
	["Leader_Flavors", "FlavorType", "Flavor"],
];

export const baselineLeader = "LEADER_WASHINGTON";

export function leaderProfileSql(leaderType, tuning) {
	const leader = `'${escapeSqlLiteral(leaderType)}'`;
	const blocks = ["-- BEGIN LEADER PROFILE"];
	if (tuning) {
		blocks.push(`UPDATE Leaders SET\n\t${personalityColumns.map(k => `${k} = ${tuning.personality[k]}`).join(",\n\t")}\nWHERE Type = ${leader};`);
	} else {
		blocks.push("-- Stock Washington profile. Replace this block with output from Leader Tuning.");
	}
	for (const [i, [table, key, value]] of weights.entries()) {
		const insert = `INSERT INTO ${table} (LeaderType, ${key}, ${value})`;
		if (tuning) {
			const entries = Object.entries([tuning.major, tuning.minor, tuning.flavors][i]);
			blocks.push(`DELETE FROM ${table} WHERE LeaderType = ${leader};\n${insert}\nVALUES\n` +
				entries.map(([type, n]) => `\t(${leader}, '${escapeSqlLiteral(type)}', ${n})`).join(",\n") + ";");
		} else {
			blocks.push(`${insert}\nSELECT ${leader}, ${key}, ${value} FROM ${table}\nWHERE LeaderType = '${baselineLeader}';`);
		}
	}
	return [...blocks, "-- END LEADER PROFILE"].join("\n\n");
}
