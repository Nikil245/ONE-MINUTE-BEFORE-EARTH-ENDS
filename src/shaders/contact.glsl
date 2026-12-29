uniform sampler2D tDiffuse;
uniform sampler2D zBuffer;
uniform vec2 scale;
uniform vec2 clipRange;
uniform float quality;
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
  vec3 color=texture2D(tDiffuse,vUv).rgb;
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
  color*=exp(-shadow*.244);
  if(player) color*=playerShadow(p,n);
  vec2 uv=vUv-.5;
  color*=1.035-.49*dot(uv,uv);
  color+=min(.012,dot(color,vec3(.007)))*(noise-.5);
  gl_FragColor=vec4(color,1.);
}
