import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { PNG } from "pngjs";

const {chromium,webkit} = createRequire(import.meta.url)(process.env.CIV_ICON_PLAYWRIGHT_PATH || "playwright");
const origin = process.env.CIV_ICON_BASE_URL || "http://127.0.0.1:5200";
const name = "Tibet_Thupten_Gyatso_Traditional_Symbol_Artwork_2026.png";
const source = new PNG({width:512,height:512});
for (let y=48; y<464; y++) for (let x=56; x<456; x++) {
	if (Math.hypot(x-256,y-256)<208) source.data[(512*y+x)*4+3]=255;
}
const file = {name,mimeType:"image/png",buffer:PNG.sync.write(source)};

for (const engine of [chromium,webkit]) {
	const browser=await engine.launch();
	try {
		const context=await browser.newContext({viewport:{width:1440,height:900},acceptDownloads:true});
		context.setDefaultTimeout(14000);
		const errors=[];
		context.on("page",tab=>tab.on("pageerror",err=>{ console.error(err); errors.push(err.message); }));
		// Only verify the queue. No test PNG goes to a remote conversion service.
		await context.route("**/*", r=>{
			const u=new URL(r.request().url());
			if (u.pathname.endsWith("convert-dds")) return r.fulfill({status:200,json:{nativeEncoderAvailable:false},headers:{"access-control-allow-origin":"*"}});
			return u.origin===origin ? r.continue() : r.abort();
		});
		const p=await context.newPage();
		const btn=name=>p.getByRole("button",{name,exact:true});
		const upload=p.locator(".alpha-upload");
		const settle=()=>p.waitForTimeout(450);
		const preview=p.locator(".civ-icon-preview");
		const scale=p.locator("#icon-scale");
		const hx=p.locator(".color-hex-input");
		await p.goto(origin+"/civ-icon-maker");
		await p.getByRole("heading", { name: "From alpha to icon" }).waitFor();
		await btn("Choose a stock alpha").click();
		await btn("America").click();
		await preview.waitFor();
		await btn("Guides").click();
		await p.getByText(/Rim clearance 16 px/).waitFor();
		assert.equal(await scale.inputValue(), "150");
		assert.equal(await p.getByLabel("Offset Y",{exact:true}).inputValue(), "-0.7");
		assert.equal(await p.locator(".palettes .option").count(), 12);
		assert.equal(await btn("High contrast").count(), 0);
		assert.deepEqual(await p.locator(".modes button").allTextContents(), ["Painted","Alpha mask"]);
		await scale.fill("175"); await scale.press("Enter");
		await p.getByText(/extends beyond the safety guide/).waitFor();
		await btn("Fit and center").click();
		await p.getByText(/Rim clearance 16 px/).waitFor();
		const option = p.locator(".palettes .option").first();
		const tile = option.locator("canvas");
		const before = await tile.boundingBox();
		await option.hover();
		await p.locator(".preview").getByText("Palette preview", {exact:true}).waitFor();
		await settle();
		assert.equal((await tile.boundingBox()).width, before.width);
		// Re-open the same PNG through the gallery and the browser's saved project.
		await p.getByText("Saved locally", {exact:true}).waitFor();
		await p.goto(origin+"/civ-icon-maker?gallery=CIV_ALPHA_ATLAS%5B0%5D");
		await preview.waitFor();
		assert.equal(await scale.inputValue(), "150");
		assert.equal(await hx.first().inputValue(), "#1f3378");
		await p.goto(origin+"/civ-icon-maker");
		await preview.waitFor();
		assert.equal(await scale.inputValue(), "150");
		await btn("Reset transform").click();
		assert.equal(await p.getByLabel("Offset Y", {exact:true}).inputValue(), "-0.7");
		console.log(engine.name(),"stock alpha safety margin, gallery and project restore, stable palette thumbnails passed");
		await btn("Close").click();
		await p.getByRole("heading", { name: "From alpha to icon" }).waitFor();
		await upload.setInputFiles(file);
		await preview.waitFor();
		assert.equal(await scale.inputValue(),"34");
		assert.ok(await scale.evaluate(e=>e.validity.valid));
		assert.deepEqual(await p.locator(".samples canvas").evaluateAll(els=>els.map(e=>e.width)),[256,128,80,64,45,32]);
		for (const width of [320,390,768,1024,1440]) {
			await p.setViewportSize({width,height:900});
			await p.waitForTimeout(120);
			assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,"overflow at "+width);
			const sizes=await p.locator(".sizes").boundingBox();
			const palettes=await p.locator(".palettes").boundingBox();
			assert.ok(Math.abs(sizes.width-palettes.width)<1 && sizes.y+sizes.height<=palettes.y,"full-width sizes above palettes at "+width);
			assert.ok(await p.locator(".samples canvas").evaluateAll(nodes=>nodes.length===6 && nodes.every(canvas=>{
				const r=canvas.getBoundingClientRect();
				return r.width===canvas.width && r.height===canvas.height && r.left>=0 && r.right<=innerWidth;
			})),"unscaled samples at "+width);
			const bounds=await preview.boundingBox();
			assert.ok(Math.abs(bounds.width-bounds.height)<1,"square preview at "+width);
			assert.ok(await p.locator(".icon-export button.primary").evaluate(el=>el.scrollWidth<=el.clientWidth+1),"export actions at "+width);
		}
		await scale.fill("84"); await scale.press("Enter");
		assert.equal(await scale.inputValue(),"84");
		await btn("Reset transform").click();
		assert.equal(await scale.inputValue(),"34");
		await preview.focus();
		for (let i=0;i<6;i++) await p.keyboard.press("ArrowRight");
		await settle();
		const x=p.getByLabel("Offset X",{exact:true});
		assert.equal(await x.inputValue(),"6");
		await p.keyboard.press("Control+z");
		assert.equal(await x.inputValue(),"0");
		await p.keyboard.press("Control+Shift+z");
		assert.equal(await x.inputValue(),"6");
		await btn("Fit and center").click();
		await p.locator("details.history summary").click();
		await btn("Use edit 1 as reference").click();
		await btn("A/B Compare").click();
		await p.getByLabel("Reference compare preview").waitFor();
		await btn("A/B Compare").click();
		for (const label of ["Alpha mask","Painted"]) {
			await btn(label).click();
			await settle();
			const alpha=await preview.evaluate(el=>el.getContext("2d").getImageData(el.width/2,el.height/2,1,1).data[3]);
			assert.ok(alpha>0,"visible "+label);
		}
		console.log(engine.name(),"whole percentage, square canvas, history, grouped nudges, compare and modes passed");
		await hx.first().fill("#cc0055"); await hx.last().fill("#fec840"); await settle();
		await btn("My projects").click();
		const project=p.getByLabel("Project name",{exact:true});
		await project.fill("My icon");
		await btn("Rename").click();
		await p.getByText("Saved “My icon” in this browser.").waitFor();
		await btn("Duplicate").click();
		await p.getByText("Saved “My icon copy” in this browser.").waitFor();
		await btn("Close projects").click();
		await p.reload(); await preview.waitFor();
		await p.getByText("My icon copy",{exact:true}).first().waitFor();
		assert.equal(await hx.first().inputValue(),"#cc0055");
		await upload.setInputFiles({...file,buffer:Buffer.from("broken png")});
		await p.locator(".warning").first().waitFor();
		assert.ok(await preview.isVisible());
		await btn("Stock alpha").click();
		await p.getByLabel("Search alphas").fill("Morocco");
		await btn("Morocco").click();
		await p.getByText("Morocco.png",{exact:true}).waitFor();
		assert.equal(await hx.first().inputValue(),"#cc0055");
		console.log(engine.name(),"named projects, restoration, rejected replacement and stock art passed");
		const download=async(label,expected)=>{
			const [dl]=await Promise.all([p.waitForEvent("download"),btn(label).click()]);
			assert.equal(dl.suggestedFilename(),expected);
			return readFile(await dl.path());
		};
		const painted=await download("Download PNG","Morocco_icon_256.png");
		assert.equal(PNG.sync.read(painted).width,256);
		assert.deepEqual(await download("Download again","Morocco_icon_256.png"),painted);
		const alpha=await download("Download alpha PNG","Morocco_alpha_256.png");
		const mask=PNG.sync.read(alpha);
		assert.equal(mask.height,256);
		assert.ok(!painted.equals(alpha));
		assert.ok(mask.data.some((v,i)=>i%4===3 && v===255));
		const archive=await download("Download both PNGs as ZIP","Morocco_icons_256.zip");
		assert.ok(archive.includes(painted) && archive.includes(alpha));
		console.log(engine.name(),"matched painted and alpha PNGs with ZIP contents");
		const popup=async name=>{
			const [tab]=await Promise.all([context.waitForEvent("page"),btn(name).click()]);
			return tab;
		};
		await btn("Alpha mask").click();
		const ui=await popup("Preview in UI Screen Helper ↗");
		await ui.getByRole("button",{name:"Use in project"}).waitFor();
		assert.equal(await ui.locator("#field-primaryColor").inputValue(),"#cc0055");
		assert.equal(await ui.locator("#field-iconColor").inputValue(),"#fec840");
		assert.equal(await ui.getByRole("button",{name:"Recolored",exact:true}).getAttribute("aria-pressed"),"true");
		await ui.close();await p.bringToFront();
		const dds=await popup("Send icon + alpha to DDS Converter");
		await dds.locator(".queue .files img").nth(1).waitFor();
		assert.equal(await dds.locator("#dds-export").inputValue(),"Morocco");
		assert.match(await dds.locator(".queue").innerText(),/Morocco_Alpha.png/);
		assert.match(await dds.locator(".queue").innerText(),/Morocco_Icon.png/);
		await dds.close();await p.bringToFront();
		assert.equal(p.url(),origin+"/civ-icon-maker");
		assert.deepEqual(errors,[]);
		console.log(engine.name(),"both tool transfers and retained editor passed");
	} finally {
		await browser.close();
	}
}
