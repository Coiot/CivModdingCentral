export async function workerJob(worker, payload, signal, progress, timeout) {
	let cancel,timer;
	try {
		return await new Promise((resolve,reject)=>{
			cancel=()=>reject(signal.reason);
			if (signal.aborted) return cancel();
			signal.addEventListener("abort",cancel,{once:true});
			if (timeout) timer=setTimeout(()=>reject(new Error("Package scan timed out. Try the source folder.")),timeout);
			worker.onerror=e=>reject(new Error(e.message || "The local scan could not start."));
			worker.onmessage=({data})=>{
				if (data.type==="error") reject(new Error(data.message));
				if (data.type==="status") progress({message:data.message});
				if (data.type==="result") resolve(data);
			};
			worker.postMessage(payload);
		});
	} finally {
		clearTimeout(timer);
		signal.removeEventListener("abort",cancel);
		worker.terminate();
	}
}
