// Browser counterpart of Civ Art Studio's crisp atlas sampling. RGB is filtered
// premultiplied by alpha, then unpremultiplied; transparent RGB cannot bleed in.
function kernel(x) { x=Math.abs(x); if(x<1e-8)return 1; if(x>=3)return 0; const p=Math.PI*x; return Math.sin(p)/p*Math.sin(p/3)/(p/3); }
function weights(source,target) {
 const ratio=source/target, scale=Math.max(1,ratio), radius=3*scale;
 return Array.from({length:target},(_,i)=>{const center=(i+.5)*ratio-.5, taps=[];let total=0;
  for(let j=Math.max(0,Math.ceil(center-radius));j<=Math.min(source-1,Math.floor(center+radius));j++){const w=kernel((j-center)/scale);taps.push([j,w]);total+=w;}
  return taps.map(([j,w])=>[j,w/total]);});
}
export function resampleRGBA(data,width,height,targetWidth,targetHeight) {
 if (![width,height,targetWidth,targetHeight].every(v=>Number.isInteger(v)&&v>0&&v<=8192)||data.length!==width*height*4)throw new Error('Invalid raster dimensions.');
 const wx=weights(width,targetWidth),wy=weights(height,targetHeight);
 const temp=new Float32Array(targetWidth*height*4),output=new Uint8ClampedArray(targetWidth*targetHeight*4);
 for(let y=0;y<height;y++)for(let x=0;x<targetWidth;x++){
  const out=(y*targetWidth+x)*4;
  for(const [sx,w] of wx[x]){const p=(y*width+sx)*4,a=data[p+3]/255;temp[out]+=data[p]*a*w;temp[out+1]+=data[p+1]*a*w;temp[out+2]+=data[p+2]*a*w;temp[out+3]+=data[p+3]*w;}
 }
 for(let y=0;y<targetHeight;y++)for(let x=0;x<targetWidth;x++){
  const out=(y*targetWidth+x)*4;let r=0,g=0,b=0,a=0;
  for(const [sy,w] of wy[y]){const p=(sy*targetWidth+x)*4;r+=temp[p]*w;g+=temp[p+1]*w;b+=temp[p+2]*w;a+=temp[p+3]*w;}
  a=Math.min(255,Math.max(0,a));output[out+3]=a;
  if(output[out+3]){output[out]=Math.max(0,Math.min(a,r))*255/a;output[out+1]=Math.max(0,Math.min(a,g))*255/a;output[out+2]=Math.max(0,Math.min(a,b))*255/a;}
 }
 return output;
}
export function canvasOf(w,h=w) { const c=document.createElement('canvas');c.width=w;c.height=h;return c; }

// The white crown texture carries its shape in alpha. Strengthen only its
// upward-facing lip. Work upwards so each comparison reads the original alpha.
export function accentGlossLip(data, width) {
 const offset = 2 * width * 4;
 for (let i = data.length - 1; i >= offset; i -= 4) {
  data[i] += Math.max(0, data[i] - data[i - offset]) * 0.13;
 }
}
// Restore local contrast lost when antialiased emblem and gloss edges are sampled
// together. Only sharpen the opaque face; transparent padding must never tint a rim.
export function accentRelief(data, width, height, tilePixel = 1) {
 const step = Math.max(1, Math.round(tilePixel));
 const out = new Uint8ClampedArray(data);
 const stride = width * 4 * step;
 const dx = 4 * step;
 for (let y = step; y < height - step; y++) {
  for (let x = step; x < width - step; x++) {
   const p = (y * width + x) * 4;
   if (data[p+3] !== 255 || data[p-dx+3] !== 255 || data[p+dx+3] !== 255 ||
       data[p-stride+3] !== 255 || data[p+stride+3] !== 255) continue;
   for (let c = p; c < p + 3; c++) {
    const mean = (data[c-dx] + data[c+dx] + data[c-stride] + data[c+stride]) / 4;
    out[c] += Math.max(-24, Math.min(24, (data[c] - mean) * 0.85));
   }
  }
 }
 return out;
}

export function resizeSharpCanvas(source,size,tilePixel = 1) {
 // Bound the expensive JS pass. Canvas supplies a high-resolution prefilter;
 // Lanczos controls the final edge. Native Accelerate is not byte-identical.
 let input=source;
 // WebKit and Firefox can bilinearly sample just the middle of each 4x4
 // block even at "high" quality. Halve in stages so every source texel counts.
 while (input.width > size*4 || input.height > size*4) {
  const next = canvasOf(
   Math.min(input.width, Math.max(size*4, Math.ceil(input.width/2))),
   Math.min(input.height, Math.max(size*4, Math.ceil(input.height/2)))
  );
  const ctx = next.getContext('2d');
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(input, 0, 0, next.width, next.height);
  input = next;
 }
 const ctx=input.getContext('2d'), pixels=ctx.getImageData(0,0,input.width,input.height);
 const sampled=resampleRGBA(pixels.data,input.width,input.height,size,size);
 const out=canvasOf(size);out.getContext('2d').putImageData(new ImageData(accentRelief(sampled,size,size,tilePixel),size,size),0,0);return out;
}
