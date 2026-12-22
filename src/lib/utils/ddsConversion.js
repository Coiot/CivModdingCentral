import { buildZipBlob } from "../map/zip.js";

const endpoint = import.meta.env?.VITE_DDS_CONVERTER_ENDPOINT?.trim() || "/.netlify/functions/convert-dds";

export async function checkEncoder(signal) {
  const response = await fetch(endpoint, {cache: "no-store", signal});
  if (!response.ok) throw new Error("Converter status unavailable.");
  const { nativeEncoderAvailable } = await response.json();
  if (typeof nativeEncoderAvailable !== "boolean") throw new Error("Invalid converter response.");
  return nativeEncoderAvailable ? "native" : "fallback";
}

// Keep all resizing and compression in the existing DDS service.
export function conversionForm(job, plan) {
  const {workflow, compression, sizes, rows, cols} = job.settings;
  const fields = {
    assetType: ["terrain","unit"].includes(workflow) ? workflow : "ui",
    compressionFormat: plan.spec.single ? "RGBA8" : compression,
    workflow: plan.grid ? "icon_bundle" : workflow,
    preset: plan.preset?.label || plan.spec.label,
    encoderBackend: plan.native ? "native" : "dxtjs",
  };
  if (plan.expected) Object.assign(fields, {targetWidth:plan.expected.width, targetHeight:plan.expected.height});
  if (plan.grid || plan.mipmaps) Object.assign(fields, {
    nativeOutputMode: "rgba8", nativeQuality: 1, colorMetric: "uniform", filePrefix:plan.prefix,
  });
  if (plan.mipmaps) Object.assign(fields, {generateMipmaps:1, outputSize:plan.preset.size, fileSuffix:plan.suffix});
  if (plan.grid) Object.assign(fields, {
    selectedSizes:sizes.join(","), currentIconSize:plan.grid.cellSize, gridRows:rows, gridCols:cols,
    resizeSheet:1, resampleMode:"lanczos3", alphaAware:1, sharpenAmount:0, preBlurAmount:0.25, colorBoost:1,
    ditherAmount:0.25, alphaSmoothAmount:0.25, detailBoost:0, encoderMode:"iterative", weightColorByAlpha:0,
    exportName:plan.base, atlasType:plan.suffix === "AlphaAtlas" ? "alpha" : "icon",
    atlasToken:plan.atlasName,
  });
  const data = new FormData();
  data.append("file", job.file, plan.base + ".png");
  for (const [key,value] of Object.entries(fields)) data.append(key, String(value));
  return data;
}

export async function convertPng(job, plan, signal) {
  const response = await fetch(endpoint, {method:"POST", body:conversionForm(job, plan), signal});
  if (!response.ok) {
    const body = await response.text();
    let message;
    try { message = JSON.parse(body).error; }
    catch { if (response.headers.get("content-type")?.startsWith("text/plain")) message = body.trim().slice(0,300); }
    throw new Error(message || "Conversion failed (" + response.status + "). Retry this file.");
  }
  const blob = await response.blob();
  const header = new DataView(await blob.slice(0,4).arrayBuffer());
  const zipped = plan.files.length > 1;
  if (header.byteLength < 4 || header.getUint32(0) !== (zipped ? 0x504b0304 : 0x44445320)) {
    throw new Error("The converter returned an invalid " + (zipped ? "ZIP" : "DDS") + " file. Reconnect and try again.");
  }
  // The converter service uses atlas filenames. A single DDS can be named at download time.
  const name = plan.useExportName ? plan.filename :
    response.headers.get("content-disposition")?.match(/filename="?([^";]+)"?/i)?.[1]?.trim() || plan.filename;
  const get = key => response.headers.get("x-"+key);
  const details = [
    ["Backend",get("encoder-backend")],["Encoder",get("encoder-mode")],["Quality",get("native-quality")],
    ["Resampling",get("resample-mode")],["Alpha weighting",get("alpha-aware") === "1" ? "On" : get("alpha-aware") === "0" ? "Off" : ""],
    ["Initial blur",get("pre-blur-amount")],["Dither",get("dither-amount")],["Alpha smoothing",get("alpha-smooth-amount")],
    ["Color metric",get("color-metric")],["Mipmaps",get("mipmap-enabled") === "1" ? "On" : get("mipmap-sizes")],
  ].filter(([,v]) => v);
  return {blob, name, zipped, format:get("compression-format") || plan.format, details, files:plan.files,
    rows:plan.sqlRows.map(row => zipped ? row : {...row, filename:name})};
}

// The service emits stored ZIP records (no compression or data descriptors).
// Flatten them for batch downloads, preserving the names referenced by SQL.
export async function batchArchive(results, sql) {
  const files = [], names = new Set();
  let total = 0;
  function add(name, content) {
    if (!/^[\w.-]+\.dds$/i.test(name) || names.has(name.toLowerCase())) {
      throw new Error("Check for duplicate or invalid output names before downloading the queue.");
    }
    names.add(name.toLowerCase());
    files.push({name, content});
  }
  for (const result of results) {
    total += result.blob.size;
    if (total >= 0xffffffff || files.length + result.files.length >= 65535) throw new Error("These exports exceed ZIP limits. Download them individually.");
    const buffer = await result.blob.arrayBuffer();
    if (!result.zipped) { add(result.name, new Uint8Array(buffer)); continue; }
    const view = new DataView(buffer);
    let cursor = 0;
    for (let i = 0; i < result.files.length; i++) {
      if (cursor + 30 > buffer.byteLength || view.getUint32(cursor,true) !== 0x04034b50 || view.getUint16(cursor+8,true) !== 0) {
        throw new Error("Unexpected bundle format. Download this bundle individually.");
      }
      const length = view.getUint32(cursor+18,true);
      const nameSize = view.getUint16(cursor+26,true);
      const start = cursor + 30 + nameSize + view.getUint16(cursor+28,true);
      const name = new TextDecoder().decode(new Uint8Array(buffer,cursor+30,nameSize));
      add(name,new Uint8Array(buffer,start,length));
      cursor = start + length;
    }
  }
  if (sql) files.push({name:"IconTextureAtlases.sql",content:sql});
  return buildZipBlob(files);
}

export function download(url, filename) {
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
}
