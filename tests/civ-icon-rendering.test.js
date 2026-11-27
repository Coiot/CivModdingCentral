import test from 'node:test';
import assert from 'node:assert/strict';
import {resampleRGBA} from '../src/lib/civIconRendering.js';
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
