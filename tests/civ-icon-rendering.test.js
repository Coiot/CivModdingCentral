import test from 'node:test';
import assert from 'node:assert/strict';
import {accentGlossLip, accentRelief, resampleRGBA} from '../src/lib/civIconRendering.js';

test('gloss lip lifts only the leading edge of the white crown texture', () => {
 const alpha = [0, 0, 120, 120, 120, 90, 60, 0];
 const pixels = new Uint8ClampedArray(alpha.flatMap(a => [255, 255, 255, a]));
 accentGlossLip(pixels, 1);
 const result = pixels.filter((_, i) => i % 4 === 3);
 assert.ok(result[2] > 120);
 assert.equal(result[3], result[2]);
 assert.deepEqual([...result.slice(4)], alpha.slice(4));
 assert.deepEqual([...result.slice(0, 2)], [0, 0]);
});
test('premultiplied resize excludes hidden RGB from a transparent neighbor',()=>{
 const pixels=new Uint8ClampedArray([255,0,0,255,0,0,255,0]);const p=resampleRGBA(pixels,2,1,1,1);
 assert.deepEqual([...p],[255,0,0,128]);
});
test('constant translucent field remains constant across noninteger reduction',()=>{
 const data=new Uint8ClampedArray(45*45*4);for(let i=0;i<data.length;i+=4)data.set([230,180,80,128],i);
 const out=resampleRGBA(data,45,45,16,16);for(let i=0;i<out.length;i+=4)assert.deepEqual([...out.slice(i,i+4)],[230,180,80,128]);
});
test('sharp resampling preserves a solid white alpha and transparent surroundings',()=>{
 const data=new Uint8ClampedArray(64*64*4);for(let y=16;y<48;y++)for(let x=16;x<48;x++)data.set([255,255,255,255],(y*64+x)*4);
 const out=resampleRGBA(data,64,64,16,16);assert.equal(out[3],0);assert.equal(out[(8*16+8)*4+3],255);
 for(let i=0;i<out.length;i+=4)if(out[i+3])assert.deepEqual([...out.slice(i,i+3)],[255,255,255]);
});

test('relief separates the lit and shaded sides of an edge without shifting flat colors', () => {
 for (const scale of [1, 3]) {
  const size = 8 * scale, pixels = new Uint8ClampedArray(size * size * 4);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
   const v = x < size / 2 ? 90 : 160;
   pixels.set([v, v, v, 255], (y * size + x) * 4);
  }
  const result = accentRelief(pixels, size, size, scale);
  const at = x => result[(4 * scale * size + x * scale) * 4];
  assert.equal(at(2), 90);
  assert.ok(at(3) < 90);
  assert.ok(at(4) > 160);
  assert.equal(at(5), 160);
 }
});

test('relief leaves the antialiased silhouette and transparent padding untouched', () => {
 const pixels = new Uint8ClampedArray(6 * 6 * 4);
 for (let y = 0; y < 6; y++) for (let x = 0; x < 6; x++) {
  const color = x < 3 ? [64, 24, 20, 255] : x === 3 ? [100, 90, 80, 128] : [255, 255, 255, 0];
  pixels.set(color, (y * 6 + x) * 4);
 }
 assert.deepEqual(accentRelief(pixels, 6, 6), pixels);
});
