import * as T from 'three';

// Civ V stores four UV sets on effect meshes. Sky, dust and fog each move
// independently according to the material's animation registers.
const vertex = `
attribute vec2 effectUv1, effectUv2, effectUv3;
varying vec2 uv0, uv1, uv2, uv3;
void main() {
    uv0=uv; uv1=effectUv1; uv2=effectUv2; uv3=effectUv3;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);
}`;

const fragment = `
precision highp sampler3D;
uniform sampler2D layer0,layer1,layer2,layer3;
uniform sampler3D colorKey;
uniform vec4 params[5];
uniform float time;
varying vec2 uv0,uv1,uv2,uv3;

vec4 linearSample(sampler2D map,vec2 uv) {
    return pow(texture2D(map,uv),vec4(2.2));
}
vec2 skyUV(vec2 uv,float rate) {
    return vec2(uv.x + rate*time/max(0.001,params[4].x),clamp(uv.y,0.0,1.0));
}
void main() {
    vec3 color;
    float alpha=1.0;
    #ifdef SKY
        vec3 sky=linearSample(layer3,skyUV(uv3,params[3].x)).rgb;
        vec4 high=linearSample(layer2,skyUV(uv2,params[2].x));
        vec4 mid=linearSample(layer1,skyUV(uv1,params[1].x));
        vec4 low=linearSample(layer0,skyUV(uv0,params[0].x));
        color=mix(mix(mix(sky,high.rgb,high.a),mid.rgb,mid.a),low.rgb,low.a);
    #endif
    #ifdef SHAFT
        float a=texture2D(layer0,uv0+time*params[0].xy).r;
        float b=texture2D(layer1,uv1+time*params[1].xy).r;
        vec4 shaft=linearSample(layer2,uv2+time*params[2].xy);
        color=shaft.rgb;
        alpha=clamp(linearSample(layer2,uv2).a*(a+b*(1.0-a)+shaft.r),0.0,1.0);
    #endif
    #ifdef FOG
        float phase=time/max(0.001,params[2].x);
        vec4 farFog=linearSample(layer1,uv1+phase*params[1].xy);
        vec4 nearFog=linearSample(layer0,uv0+phase*params[0].xy);
        float mask=texture2D(layer2,uv2).r;
        float nearAlpha=nearFog.a*mask, farAlpha=farFog.a*mask;
        alpha=nearAlpha+(1.0-nearAlpha)*farAlpha;
        color=(nearAlpha*nearFog.rgb+(1.0-nearAlpha)*farAlpha*farFog.rgb)/max(alpha,0.0001);
    #endif
    #ifdef WAVE
        float elapsed=mod(time,max(0.001,params[1].x));
        float strength=smoothstep(params[2].x, max(params[2].x+0.001,params[2].y),elapsed)
                      *(1.0-smoothstep(params[3].x,max(params[3].x+0.001,params[3].y),elapsed));
        float travel=max(0.0,elapsed-params[4].x);
        vec4 water=linearSample(layer0,uv0);
        vec4 foam=linearSample(layer1,uv1+travel*params[0].xy);
        alpha=clamp(strength*(water.a+foam.a),0.0,1.0);
        color=mix(water.rgb,foam.rgb,foam.a);
    #endif
    gl_FragColor=vec4(texture(colorKey,pow(max(color,vec3(0.0)),vec3(1.0/2.2))).rgb,alpha);
}`;

const layers = {
    Leader_VFX_Sky:['SKY','cloud1','cloud2','cloud3','sky'],
    Leader_VFX_LightShaft:['SHAFT','dust0','dust1','shaft'],
    Leader_VFX_Fog:['FOG','fog1','fog2','fogMask'],
    Leader_VFX_Wave:['WAVE','crest','foam']
};

export function atmosphereMaterial(group,textures,colorKey,time) {
    const [kind,...channels]=layers[group.shader];
    const params=Array.from({length:5},(_,i)=>{
        const values=(group.parameters || []).slice(4*i,4*i+4);
        return new T.Vector4(...[0,1,2,3].map(j=>values[j] ?? 0));
    });
    const uniforms={time,colorKey,params:{value:params}};
    channels.forEach((name,i)=>{uniforms['layer'+i]={value:textures.get(group[name]) ?? null};});
    return new T.ShaderMaterial({
        uniforms,vertexShader:vertex,fragmentShader:fragment,defines:{[kind]:1},
        side:T.DoubleSide,transparent:kind!=='SKY',depthWrite:kind==='SKY',
        blending:kind==='SHAFT'?T.AdditiveBlending:T.NormalBlending
    });
}
