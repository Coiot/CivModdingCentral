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
export function resizeSharpCanvas(source,size) {
 // Bound the expensive JS pass. Canvas supplies a high-resolution prefilter;
 // Lanczos controls the final edge. Native Accelerate is not byte-identical.
 let input=source;
 if(source.width>size*4||source.height>size*4){input=canvasOf(Math.min(source.width,size*4),Math.min(source.height,size*4));const c=input.getContext('2d');c.imageSmoothingEnabled=true;c.imageSmoothingQuality='high';c.drawImage(source,0,0,input.width,input.height);}
 const ctx=input.getContext('2d'), pixels=ctx.getImageData(0,0,input.width,input.height);
 const out=canvasOf(size);out.getContext('2d').putImageData(new ImageData(resampleRGBA(pixels.data,input.width,input.height,size,size),size,size),0,0);return out;
}
