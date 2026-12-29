uniform sampler2D tDiffuse;
uniform sampler2D zBuffer;
uniform vec2 scale;
uniform vec2 clipRange;
uniform float quality;
varying vec2 vUv;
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
  vec2 uv=vUv-.5;
  color*=1.035-.49*dot(uv,uv);
  color+=min(.012,dot(color,vec3(.007)))*(noise-.5);
  gl_FragColor=vec4(color,1.);
}
