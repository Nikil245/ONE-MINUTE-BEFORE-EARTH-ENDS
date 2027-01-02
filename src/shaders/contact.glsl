uniform sampler2D tDiffuse;
uniform sampler2D zBuffer;
uniform vec2 scale;
uniform vec2 clipRange;
uniform float quality;
uniform float film;
uniform vec4 plume,pressure;
uniform float focalDistance;
uniform bool player;
uniform sampler2D playerDepth;
uniform mat4 viewToSun;
uniform mat4 viewToWorld;
uniform vec3 leftFoot;
uniform vec3 rightFoot;
varying vec2 vUv;

float contact(vec3 d){
  d.y*=2.1;
  return exp(-dot(d,d)*49.)*smoothstep(-.047,.014,-d.y);
}
float playerShadow(vec3 viewPos,vec3 normal){
  vec3 sunPos=(viewToSun*vec4(viewPos,1.)).xyz*.5+.5;
  if(any(lessThan(sunPos,vec3(0.))) || any(greaterThan(sunPos,vec3(1.)))) return 1.;
  vec3 world=(viewToWorld*vec4(viewPos,1.)).xyz;
  float occ=contact(world-leftFoot)+contact(world-rightFoot);
  float blocked=0.;
  for(int i=-1;i<=1;i++) for(int j=-1;j<=1;j++){
    float z=texture2D(playerDepth,sunPos.xy+vec2(float(i),float(j))/435.).r;
    blocked+=smoothstep(.0027,.009,sunPos.z-z);
  }
  float facing=dot(normal,-normalize(vec3(viewToSun[0].z,viewToSun[1].z,viewToSun[2].z)));
  return exp(-occ*.94-blocked*.105*smoothstep(-.07,.32,facing));
}
vec3 viewPosition(vec2 uv){
  float z=texture2D(zBuffer,uv).r;
  float linearDepth=clipRange.x*clipRange.y/(clipRange.y-z*(clipRange.y-clipRange.x));
  return vec3((uv*2.-1.)*scale,-1.)*linearDepth;
}
void main(){
  vec3 p=viewPosition(vUv);
  vec3 n=normalize(cross(dFdx(p),dFdy(p)));
  float noise=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))));
  vec2 sampleUV=vUv;
  if(plume.w>0.){
    vec2 diff=(vUv-plume.xy)*vec2(scale.x/scale.y,1.);
    float shimmer=exp(-dot(diff,diff)*67.)*smoothstep(-.035,.05,-diff.y);
    sampleUV.x+=.005*shimmer*sin(diff.y*157.+plume.z*67.+sin(diff.x*81.));
  }
  vec2 smear=vec2(0.);
  if(pressure.w>0.){
    vec2 d=vUv-pressure.xy;
    float r=length(d*vec2(scale.x/scale.y,1.));
    float front=exp(-abs(r-pressure.z*1.08)*21.)*pressure.w;
    sampleUV-=d*.055*front;
    smear=d*front*.036;
  }
  vec3 color=texture2D(tDiffuse,sampleUV).rgb;
  if(dot(smear,smear)>.0000004){
    color=(color*2.+texture2D(tDiffuse,sampleUV+smear).rgb+texture2D(tDiffuse,sampleUV-smear).rgb)*.25;
  }
  float shadow=0.;
  if(quality>.5 && p.z>-185.){
    float radius=clamp(-p.z*.039,.42,3.);
    float theta=noise*6.283;
    vec2 dir=vec2(cos(theta),sin(theta));
    vec2 footprint=radius/(-2.*p.z*scale);
    for(int i=0;i<16;i++){
      dir=mat2(-.73737,.67549,-.67549,-.73737)*dir;
      vec3 delta=viewPosition(vUv+dir*footprint*(float(i)+.5)/16.)-p;
      float d=length(delta);
      float facing=max(0.,(dot(n,delta)-radius*.006)/(d+.0001)-.066);
      shadow+=facing*(1.-smoothstep(.08,1.,d/radius));
    }
    shadow*=1.-smoothstep(105.,185.,-p.z);
  }
  if(film>.5){
    // Small depth-gated disc blur keeps the foreground silhouette in focus.
    float coc=smoothstep(.42,3.,abs(-p.z-focalDistance));
    if(focalDistance>0. && coc>.01 && quality>.5){
      vec2 dir=vec2(.003,0.);
      float weight=1.;
      for(int i=0;i<12;i++){
        dir=mat2(-.73737,.67549,-.67549,-.73737)*dir;
        vec2 at=vUv+coc*dir*vec2(scale.y/scale.x,1.)*sqrt(float(i+1)/6.);
        float w=smoothstep(.4,1.4,abs(-viewPosition(at).z-focalDistance));
        color+=texture2D(tDiffuse,at).rgb*w;
        weight+=w;
      }
      color/=weight;
    }
    float y=dot(color,vec3(.21,.72,.07));
    color=mix(vec3(y),color,1.055)*vec3(1.055,1.01,.97)+vec3(.001,.005,.011)*exp(-4.*y);
  }
  color*=exp(-shadow*.244);
  if(player) color*=playerShadow(p,n);
  vec2 uv=vUv-.5;
  color*=1.035-.49*dot(uv,uv);
  color+=min(.012,dot(color,vec3(.007)))*(noise-.5);
  gl_FragColor=vec4(color,1.);
}
