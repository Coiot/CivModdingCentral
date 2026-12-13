import { workerJob } from "./workerJob.js";

export async function readArchive(source,signal,progress) {
	const worker = new Worker(new URL("./archive.worker.js",import.meta.url),{type:"module"});
	const {archive}=await workerJob(worker,{file:source.file},signal,progress,45000);
	return archive;
}
