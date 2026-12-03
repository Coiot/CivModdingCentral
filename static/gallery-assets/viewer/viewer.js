import * as T from 'three';
import { loadLeaderLighting } from './lighting.js';
import { OrbitControls } from './OrbitControls.js';

if (document.documentElement.classList.contains('embedded')) {
    window.addEventListener('keydown', event => {
        if (event.key === 'Escape') window.frameElement?.closest('dialog')?.close();
    });
}

async function main() {
    const canvas = document.querySelector('canvas');
    const catalog = await fetch('leaders.json').then(r=>r.json());
    const url = new URL(location.href);
    const selected = catalog.find(leader=>leader.id===url.searchParams.get('leader')) ?? catalog.find(leader=>leader.id==='selassie') ?? catalog[0];
    const picker = document.querySelector('#leader');
    for(const leader of catalog) {
        picker.add(new Option(leader.name+' · '+leader.civilization,leader.id));
    }
    picker.value = selected.id;
    picker.onchange = ()=>{
        url.searchParams.set('leader',picker.value);
        location.assign(url.href);
    };
    window.addEventListener('pageshow',()=>{picker.value=selected.id;});
    document.title = selected.name+' · Leader scene viewer';
    canvas.setAttribute('aria-label','Interactive 3D scene of '+selected.name);
    const directory = 'scenes/'+selected.id+'/';
    const renderer = new T.WebGLRenderer({canvas, antialias:true});
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    const scene = new T.Scene();
    scene.background = new T.Color(0x272525);
    const camera = new T.PerspectiveCamera(40, 16/9, 0.3, 5000);
    camera.up.set(0,0,1);
    const controls = new OrbitControls(camera,canvas);
    controls.minDistance = 1;
    controls.maxDistance = 2000;
    controls.listenToKeyEvents(canvas);
    const [meta, buffer] = await Promise.all([
        fetch(directory+'scene.json').then(r=>r.json()), fetch(directory+'scene.bin').then(r=>r.arrayBuffer())
    ]);
    camera.far = meta.farClip;
    const scenery = new T.Group();
    scene.add(scenery);
    const loader = new T.TextureLoader();
    const textures = new Map();
    const animations = [];
    const filenames = new Set();
    for(const model of meta.models) {
        for(const mesh of model.meshes) {
            for(const group of mesh.groups) {
                for(const value of Object.values(group)) {
                    if(typeof value==='string' && /\.(webp|png)$/.test(value)) filenames.add(value);
                }
            }
        }
    }
    const effectTime = {value:0};
    const textureJobs = [...filenames].map(async name=>{
        const texture = await loader.loadAsync(directory+encodeURIComponent(name)).catch(()=>{
            throw new Error('Could not load '+name+'. Reload to try again.');
        });
        texture.flipY=false;
        texture.wrapS=texture.wrapT=T.RepeatWrapping;
        textures.set(name,texture);
    });
    const [material] = await Promise.all([loadLeaderLighting(meta.lights,directory,effectTime), ...textureJobs]);
    const floats = ([start,bytes])=>new Float32Array(buffer,start,bytes/4);
    for(const model of meta.models) {
        const moving = model.frames>1;
        const container = new T.Group();
        (model.role==='leader'?scene:scenery).add(container);
        let skeleton;
        if(moving) {
            const bones = model.parents.map(()=>new T.Bone());
            model.parents.forEach((p,i)=>(p<0?container:bones[p]).add(bones[i]));
            const inverse = floats(model.bind);
            skeleton = new T.Skeleton(bones,bones.map((_,i)=>new T.Matrix4().fromArray(inverse,i*16)));
            const poses=floats(model.poses);
            const nextRotation=new T.Quaternion(), nextPosition=new T.Vector3(), nextScale=new T.Vector3();
            animations.push(time=>{
                const t=(time%model.duration)*model.frames/model.duration;
                const frame=Math.floor(t), mix=t-frame;
                bones.forEach((bone,i)=>{
                    const a=(frame*bones.length+i)*10, b=(((frame+1)%model.frames)*bones.length+i)*10;
                    bone.position.fromArray(poses,a).lerp(nextPosition.fromArray(poses,b),mix);
                    bone.quaternion.fromArray(poses,a+3).normalize().slerp(nextRotation.fromArray(poses,b+3).normalize(),mix);
                    bone.scale.fromArray(poses,a+7).lerp(nextScale.fromArray(poses,b+7),mix);
                });
            });
        }
        for(const part of model.meshes) {
            const geometry=new T.BufferGeometry();
            if(!part.groups.length) continue;
            if(part.effectUV) {
                const coords=new T.InterleavedBuffer(floats(part.effectUV),6);
                for(let i=0;i<3;i++)
                    geometry.setAttribute('effectUv'+(i+1),new T.InterleavedBufferAttribute(coords,2,i*2));
            }
            const [start,bytes]=part.vertices;
            const vertices=new T.InterleavedBuffer(new Float32Array(buffer,start,bytes/4),10);
            for(const [name,size,offset] of [['position',3,0],['normal',3,5],['uv',2,8]])
                geometry.setAttribute(name,new T.InterleavedBufferAttribute(vertices,size,offset));
            const basis = new T.InterleavedBuffer(floats(part.basis),6);
            geometry.setAttribute('leaderTangent',new T.InterleavedBufferAttribute(basis,3,0));
            geometry.setAttribute('leaderBinormal',new T.InterleavedBufferAttribute(basis,3,3));
            if(moving) {
                const u8=new Uint8Array(buffer,start,bytes), n=bytes/40;
                const joints=new Uint16Array(n*4),weights=new Float32Array(n*4);
                for(let i=0;i<n;i++) {
                    let total=0;
                    for(let j=0;j<4;j++)total+=u8[i*40+12+j];
                    for(let j=0;j<4;j++) {
                        joints[i*4+j]=part.joints[u8[i*40+16+j]]??0;
                        weights[i*4+j]=total?u8[i*40+12+j]/total:Number(j===0);
                    }
                }
                geometry.setAttribute('skinIndex',new T.BufferAttribute(joints,4));
                geometry.setAttribute('skinWeight',new T.BufferAttribute(weights,4));
            }
            geometry.setIndex(new T.BufferAttribute(new Uint32Array(buffer,part.indices[0],part.indices[1]/4),1));
            const materials=part.groups.map((g,i)=>{geometry.addGroup(g.start,g.count,i);return material(g,textures)});
            const mesh=moving?new T.SkinnedMesh(geometry,materials):new T.Mesh(geometry,materials);
            mesh.name=part.label;
            if(moving) {mesh.bind(skeleton,new T.Matrix4());mesh.frustumCulled=false;}
            container.add(mesh);
        }
    }
    function reset() {
        const [fov,...values]=meta.camera;
        const m=new T.Matrix4().fromArray(values);
        camera.fov=T.MathUtils.radToDeg(2*Math.atan(Math.tan(fov/2)/(16/9)));
        camera.updateProjectionMatrix();
        camera.position.setFromMatrixPosition(m);
        camera.quaternion.setFromRotationMatrix(new T.Matrix4().extractRotation(m));
        camera.getWorldDirection(controls.target).multiplyScalar(100).add(camera.position);
        controls.update();
    }
    const orbit = document.querySelector('#orbit');
    const fly = document.querySelector('#fly');
    const hint = document.querySelector('#hint');
    const keys = new Set();
    const pointers = new Map();
    const movement = new T.Vector3(), forward = new T.Vector3(), right = new T.Vector3();
    const up = new T.Vector3(0,0,1);
    let flying = false;
    let touch = matchMedia('(pointer: coarse)').matches;
    function updateHint() {
        if (touch) {
            hint.textContent = flying
                ? 'Drag to look · Slide two fingers to move sideways or vertically · Pinch to move in or out'
                : 'Drag to orbit · Pinch to zoom · Slide two fingers to pan';
        } else {
            hint.textContent = flying ? 'Drag to look · WASD to move · Q/E down/up'
                : 'Drag to orbit · Scroll to zoom · Right drag to pan';
        }
    }
    updateHint();
    function setFly(enabled) {
        if (flying === enabled) return;
        flying = enabled;
        controls.enabled = !enabled;
        keys.clear();
        pointers.clear();
        orbit.setAttribute('aria-pressed', String(!enabled));
        fly.setAttribute('aria-pressed', String(enabled));
        updateHint();
        if(!enabled) camera.getWorldDirection(controls.target).multiplyScalar(45).add(camera.position);
    }
    orbit.onclick = () => setFly(false);
    fly.onclick = () => {
        setFly(true);
        canvas.focus({preventScroll:true});
    };
    const moveKeys = ['KeyW','KeyA','KeyS','KeyD','KeyQ','KeyE'];
    canvas.addEventListener('keydown',e=>{
        if(flying && moveKeys.includes(e.code)){e.preventDefault();keys.add(e.code);}
    });
    canvas.addEventListener('keyup',e=>keys.delete(e.code));
    canvas.addEventListener('blur',()=>keys.clear());
    canvas.addEventListener('pointerdown',e=>{
        touch = e.pointerType === 'touch' || e.pointerType === 'pen';
        updateHint();
        if(!flying) return;
        pointers.set(e.pointerId, new T.Vector2(e.clientX,e.clientY));
        canvas.setPointerCapture(e.pointerId);
    });
    canvas.addEventListener('pointermove',e=>{
        const previous = pointers.get(e.pointerId);
        if(!flying || !previous) return;
        const dx = e.clientX-previous.x, dy = e.clientY-previous.y;
        if(pointers.size === 1) {
            camera.rotateOnWorldAxis(up,-dx*0.003);
            camera.rotateX(-dy*0.003);
        } else if(pointers.size === 2) {
            // Each event moves one finger, so the midpoint travels half its delta.
            const [first,second] = pointers.values();
            const other = first === previous ? second : first;
            const spread = Math.hypot(e.clientX-other.x,e.clientY-other.y)-previous.distanceTo(other);
            const unitsPerPixel = 90 / Math.max(1,canvas.clientHeight);
            camera.getWorldDirection(forward);
            right.set(1,0,0).applyQuaternion(camera.quaternion);
            camera.position.addScaledVector(right,-dx*0.5*unitsPerPixel)
                .addScaledVector(up,dy*0.5*unitsPerPixel)
                .addScaledVector(forward,spread*unitsPerPixel);
        }
        previous.set(e.clientX,e.clientY);
    });
    for(const event of ['pointerup','pointercancel','lostpointercapture']) {
        canvas.addEventListener(event,e=>pointers.delete(e.pointerId));
    }
    reset();
    document.querySelector('#reset').onclick=()=>{setFly(false);reset();};
    document.querySelector('#scenery').onchange=e=>{scenery.visible=e.target.checked};
    new ResizeObserver(()=>{
        renderer.setSize(canvas.clientWidth,canvas.clientHeight,false);
        camera.aspect=canvas.clientWidth/canvas.clientHeight;
        camera.updateProjectionMatrix();
    }).observe(canvas);
    const play=document.querySelector('#idle');
    const status = document.querySelector('#status');
    const screenshot = document.querySelector('#screenshot');
    const captureError = document.querySelector('#capture-error');
    screenshot.addEventListener('click', async () => {
        screenshot.disabled = true;
        captureError.hidden = true;
        try {
            // Capture in the same task as the draw, before WebGL clears its drawing buffer.
            renderer.render(scene, camera);
            const image = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
            if (!image) throw new Error('PNG encoding failed');
            const link = document.createElement('a');
            const imageUrl = URL.createObjectURL(image);
            setTimeout(() => URL.revokeObjectURL(imageUrl), 30000);
            const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
            link.download = `civ-v-${selected.id}-${timestamp}.png`;
            link.href = imageUrl;
            document.body.append(link);
            link.click();
            link.remove();
        } catch (error) {
            console.error(error);
            captureError.textContent = 'Could not save the screenshot. Please try again.';
            captureError.hidden = false;
        } finally {
            screenshot.disabled = false;
        }
    });
    let time=0,last=performance.now();
    renderer.setAnimationLoop(now=>{
        const dt=Math.min(0.1,Math.max(0,now-last)/1000);
        if(play.checked)time+=dt;
        if(flying && keys.size) {
            camera.getWorldDirection(forward);
            right.set(1,0,0).applyQuaternion(camera.quaternion);
            movement.set(0,0,0)
                .addScaledVector(forward,Number(keys.has('KeyW'))-Number(keys.has('KeyS')))
                .addScaledVector(right,Number(keys.has('KeyD'))-Number(keys.has('KeyA')))
                .addScaledVector(up,Number(keys.has('KeyE'))-Number(keys.has('KeyQ')));
            camera.position.addScaledVector(movement.normalize(),45*dt);
        }
        last=now;
        for(const sample of animations)sample(time);
        effectTime.value=time;
        renderer.render(scene,camera);
        if(!status.hidden){
            status.hidden=true;
            screenshot.disabled=false;
            performance.mark('scene-ready');
        }
    });
}
main().catch(error=>{document.querySelector('#status').textContent='Scene unavailable. '+error.message;console.error(error)});
