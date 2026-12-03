import * as T from 'three';
import { atmosphereMaterial } from './atmosphere.js';

const vertexShader = `
#include <common>
#include <skinning_pars_vertex>
attribute vec3 leaderTangent;
attribute vec3 leaderBinormal;
varying vec2 texcoord;
varying vec3 worldPosition, worldNormal, worldTangent, worldBinormal;
void main() {
    texcoord = uv;
    #include <begin_vertex>
    #include <skinbase_vertex>
    #include <skinning_vertex>
    vec4 world = modelMatrix * vec4(transformed, 1.0);
    worldPosition = world.xyz;
    #ifndef MATTE
        mat4 basis = modelMatrix;
        #ifdef USE_SKINNING
        basis = modelMatrix * bindMatrixInverse
            * (skinWeight.x * boneMatX + skinWeight.y * boneMatY
             + skinWeight.z * boneMatZ + skinWeight.w * boneMatW) * bindMatrix;
        #endif
        worldNormal = mat3(basis) * normal;
        worldTangent = mat3(basis) * leaderTangent;
        worldBinormal = mat3(basis) * leaderBinormal;
    #endif
    gl_Position = projectionMatrix * viewMatrix * world;
}`;

const fragmentShader = `
precision highp sampler3D;
uniform sampler3D colorKey;
uniform samplerCube irradiance, reflections;
uniform sampler2D albedo, normals, sref, opacityMap, strandMap, skinBlur, sheenMap;
varying vec2 texcoord;
varying vec3 worldPosition, worldNormal, worldTangent, worldBinormal;

struct RigLight {
    vec3 position, direction, color, axisX, axisY;
    float innerRadius;
    bool spot, point;
    vec4 attenuation;
};
uniform RigLight rig[LIGHT_COUNT];

float beamWeight(RigLight light, vec3 offset) {
    float distanceFromLight = length(offset);
    float weight = 1.0;
    if((light.spot || light.point) && light.attenuation.y > light.attenuation.x)
        weight *= clamp((distanceFromLight-light.attenuation.x)/(light.attenuation.y-light.attenuation.x),0.0,1.0);
    if((light.spot || light.point) && light.attenuation.w > light.attenuation.z)
        weight *= clamp((light.attenuation.w-distanceFromLight)/(light.attenuation.w-light.attenuation.z),0.0,1.0);
    if(light.point) return weight;
    vec2 beam = vec2(dot(light.axisX, offset), dot(light.axisY, offset));
    if (light.spot) {
        float depth = dot(-offset, light.direction);
        if (depth <= 0.0) return 0.0;
        beam /= depth;
    }
    float radius = light.spot ? length(beam) : max(abs(beam.x), abs(beam.y));
    return weight*clamp((1.0-radius) / max(0.0001, 1.0-light.innerRadius), 0.0, 1.0);
}

// The leader shader uses the SREF RGB for reflected light and its alpha for gloss.
vec3 shadeLeader(vec3 diffuse) {
    vec4 spec = pow(texture2D(sref, texcoord), vec4(2.2));
    vec3 mapped = texture2D(normals, texcoord).rgb * 2.0 - 1.0;
    #ifdef VERTEX_NORMAL
        vec3 n = normalize(worldNormal);
    #else
    vec3 n = normalize(mat3(worldTangent,worldBinormal,worldNormal) * mapped);
    #endif
    vec3 eye = normalize(cameraPosition - worldPosition);
    float nv = max(dot(n,eye), 0.0);
    vec3 reflected = reflect(-eye, n);
    vec3 envSpec = mix(textureCube(irradiance, reflected).rgb,
                       textureCube(reflections, reflected, 2.0 * clamp(2.0-2.0*spec.a,0.0,1.0)).rgb,
                       min(1.0, 2.0*spec.a));
    vec3 ambient = textureCube(irradiance,n).rgb;
    vec3 direct = vec3(0.0), highlights = vec3(0.0);
    float exponent = 4.0*(1.0 + 199.0*spec.a);
    #ifdef CLOTH
        float sheen = pow(texture2D(sheenMap,texcoord).r,2.2);
        vec3 flatNormal = normalize(mat3(worldTangent,worldBinormal,worldNormal)
                          * vec3(mapped.xy,mapped.z*(1.0+1.5*sheen)));
        float rim = pow(1.0-nv,5.0*spec.a+0.01);
        envSpec = mix(envSpec,ambient*rim,sheen);
        ambient = textureCube(irradiance,flatNormal).rgb;
    #endif
    #ifdef STRANDS
        vec2 axis = texture2D(strandMap, texcoord).rg*2.0-1.0;
        vec3 strand = normalize(worldTangent)*axis.x + normalize(worldBinormal)*axis.y;
        strand = normalize(strand-n*dot(strand,n));
        vec3 across = cross(strand,n);
        float viewAlong = dot(eye,strand);
        float viewAcross = sqrt(max(0.0,1.0-viewAlong*viewAlong));
        float glossPower = 1.0+199.0*spec.a;
        ambient = vec3(0.0);
        envSpec = vec3(0.0);
        // Integrate the room light around the fibers. A few samples suffice for this soft cube.
        for(int j=0;j<8;++j) {
            float angle = (float(j)+0.5)*3.14159265/8.0;
            vec3 direction = n*sin(angle)+across*cos(angle);
            vec3 room = textureCube(irradiance,direction).rgb;
            ambient += room/8.0;
            envSpec += mix(room,textureCube(reflections,direction,2.0*(1.0-spec.a)).rgb,
                           min(1.0,2.0*spec.a))/8.0;
        }
        envSpec *= pow(viewAcross,glossPower)*(glossPower+1.0)/6.2831853;
    #endif
    #ifdef SKIN
        // Approximate subsurface diffusion at the light boundary using the authored blur mask.
        float blur = texture2D(skinBlur,texcoord).r;
        vec3 skinWrap = vec3(0.30,0.12,0.06)*blur;
    #endif
    for(int i=0; i<LIGHT_COUNT; ++i) {
        RigLight light = rig[i];
        vec3 offset = worldPosition-light.position;
        vec3 l = (light.spot || light.point) ? normalize(-offset) : light.direction;
        float nl = max(dot(n,l),0.0);
        vec3 energy = light.color * (beamWeight(light,offset) * nl);
        #ifdef VELVET
            vec3 h = normalize(l+eye);
            float nh = clamp(dot(n,h),0.0,1.0);
            float fresnel = 0.018+0.982*pow(1.0-max(dot(h,l),0.0),5.0);
            float distribution = 1.0+4.0*exp(-nh*nh/max(0.0001,1.0-nh*nh));
            float amount = clamp(3.14159*fresnel*distribution/max(0.0001,nv+nl-nv*nl),0.0,1.0);
            highlights += energy*amount*mix(diffuse,spec.rgb,pow(1.0-nl,3.0*spec.a+0.5));
        #elif defined(STRANDS)
            float along = dot(l,strand);
            float acrossLight = sqrt(max(0.0,1.0-along*along));
            direct += energy*acrossLight;
            float fiberHighlight = max(0.0,acrossLight*viewAcross-along*viewAlong);
            highlights += energy*pow(fiberHighlight,glossPower);
        #else
        vec3 h = normalize(l+eye);
        float lh = max(dot(l,h), 0.0);
        float fresnel = 0.034 + 0.966*pow(1.0-lh,5.0);
        vec3 diffuseEnergy = energy;
        #ifdef SKIN
            diffuseEnergy = light.color * beamWeight(light,offset)
                          * clamp((dot(n,l)+skinWrap)/(1.0+skinWrap),0.0,1.0);
        #endif
        float lobe = fresnel*pow(max(dot(n,h),0.0),exponent)/max(0.0001,lh*max(nl,nv));
        float diffuseTerm = 0.966*(1.0-pow(1.0-0.5*nl,5.0));
        #ifdef CLOTH
            vec3 flatLight = light.color * (beamWeight(light,offset)*max(0.0,dot(l,flatNormal)));
            float viewTerm = 1.21739125*(1.0-pow(1.0-0.5*nv,5.0));
            direct += flatLight*mix(flatLight*(diffuseTerm*viewTerm),vec3(1.0),sheen);
            highlights += energy*mix(energy*lobe*(exponent+1.0)/8.0,vec3(rim),sheen);
        #else
            direct += diffuseEnergy*diffuseTerm;
            highlights += energy*lobe;
        #endif
        #endif
    }
    #ifdef VELVET
        return diffuse*ambient+highlights;
    #endif
    #ifdef STRANDS
        return diffuse*(ambient+direct) + spec.rgb*(envSpec+highlights*(glossPower+2.0)/6.2831853);
    #endif
    #ifdef CLOTH
        return diffuse*(ambient+direct) + spec.rgb*(envSpec+highlights);
    #endif
    direct *= 1.21739125*(1.0-pow(1.0-0.5*nv,5.0));
    return diffuse*(ambient+direct) + spec.rgb*(envSpec + highlights*(exponent+1.0)/8.0);
}
void main() {
    float opacity=1.0;
    #ifdef BLENDED_MATTE
        opacity=texture2D(opacityMap,texcoord).r;
        if(opacity<0.004) discard;
        if(opacity>0.85) opacity=1.0;
    #elif defined(CUTOUT)
        if(texture2D(opacityMap,texcoord).r < 0.05) discard;
    #endif
    vec3 gamma = texture2D(albedo,texcoord).rgb;
    #ifndef MATTE
        gamma = pow(max(vec3(0.0),shadeLeader(pow(gamma,vec3(2.2)))),vec3(1.0/2.2));
    #endif
    vec3 graded = texture(colorKey,clamp(gamma,0.0,1.0)).rgb;
    #ifdef GLASS
        gl_FragColor = vec4(graded,0.13);
    #else
        gl_FragColor = vec4(graded,opacity);
    #endif
}`;

function rigLight([type,intensity,falloff,hotspot,aspect,r,g,b,nearStart,nearEnd,farStart,farEnd,...frame]) {
    const spot = type === 1;
    const radius = spot ? Math.tan(T.MathUtils.degToRad(falloff/2)) : falloff;
    const axis = (offset,extent) => {
        const v = new T.Vector3().fromArray(frame,offset);
        return v.multiplyScalar(1/(extent*v.lengthSq()));
    };
    // Spot projection divides by depth in world units. Cancel the frame's Z scale.
    const z = new T.Vector3().fromArray(frame,8);
    const width = spot ? radius/z.length() : radius;
    return {
        spot, point:type === 0, attenuation:new T.Vector4(nearStart,nearEnd,farStart,farEnd),
        position:new T.Vector3().fromArray(frame,12), direction:z.normalize(),
        axisX:axis(0,width), axisY:axis(4,width/aspect),
        innerRadius:spot ? Math.tan(T.MathUtils.degToRad(hotspot/2))/radius : hotspot/falloff,
        color:new T.Color(r,g,b).multiplyScalar(intensity)
    };
}

export async function loadLeaderLighting(lights,directory,time) {
    const loadCube = kind => new T.CubeTextureLoader().loadAsync(
        Array.from({length:6},(_,face)=>directory+kind+'-'+face+'.png'));
    const [irradiance,reflections,bytes] = await Promise.all([
        loadCube('diffuse'), loadCube('reflection'),
        new T.FileLoader().setResponseType('arraybuffer').loadAsync(directory+'color-key.rgba')
    ]);
    irradiance.colorSpace = reflections.colorSpace = T.SRGBColorSpace;
    const colorKey = new T.Data3DTexture(new Uint8Array(bytes),32,32,32);
    colorKey.minFilter = colorKey.magFilter = T.LinearFilter;
    colorKey.needsUpdate = true;
    const shared = {irradiance:{value:irradiance}, reflections:{value:reflections},
                    colorKey:{value:colorKey}, rig:{value:lights.map(rigLight)}};
    return (group,textures) => {
        if(group.shader.startsWith('Leader_VFX_'))
            return atmosphereMaterial(group,textures,shared.colorKey,time);
        const defines = {LIGHT_COUNT:lights.length};
        if(group.shader.includes('Matte') || group.shader.startsWith('Leader_BG_')) defines.MATTE = 1;
        if(!group.norm) defines.VERTEX_NORMAL = 1;
        if(group.shader.includes('Cloth')) defines.CLOTH = 1;
        if(group.shader==='Leader_Velvet') defines.VELVET=1;
        const blendedMatte = group.shader==='Leader_Transparent_Matte';
        if(blendedMatte) defines.BLENDED_MATTE=1;
        if(group.tang) defines.STRANDS = 1;
        if(group.blur) defines.SKIN = 1;
        if(group.opac) defines.CUTOUT = 1;
        const glass = group.shader === 'Leader_Glass';
        if(glass) defines.GLASS = 1;
        return new T.ShaderMaterial({
            defines, vertexShader, fragmentShader, side:T.DoubleSide, transparent:glass || blendedMatte, depthWrite:!glass,
            uniforms:{...shared, albedo:{value:textures.get(group.diff)}, sheenMap:{value:textures.get(group.sheen)}, normals:{value:textures.get(group.norm)},
                strandMap:{value:textures.get(group.tang)}, skinBlur:{value:textures.get(group.blur)},
                sref:{value:textures.get(group.sref)}, opacityMap:{value:textures.get(group.opac)}}
        });
    };
}
