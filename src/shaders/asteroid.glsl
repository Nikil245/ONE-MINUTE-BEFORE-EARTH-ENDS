varying vec3 local;
varying vec3 face;
varying vec3 eye;
uniform float age;
vec3 hash(vec3 p) {
  p=fract(p*vec3(.1031,.11369,.13787));
  p+=dot(p,p.yxz+19.19);
  return fract((p.xxy+p.yxx)*p.zyx);
}
float grain(vec3 p) {
  vec3 i=floor(p), s=fract(p);
  s=s*s*(3.-2.*s);
  vec3 a=vec3(1,0,0),b=a.yxz,c=a.yzx;
  return mix(mix(mix(hash(i).x,hash(i+a).x,s.x),mix(hash(i+b).x,hash(i+a+b).x,s.x),s.y),
             mix(mix(hash(i+c).x,hash(i+c+a).x,s.x),mix(hash(i+c+b).x,hash(i+1.).x,s.x),s.y),s.z);
}
// Difference between the two closest cells, warped in rock coordinates.
float fracture(vec3 p) {
  vec3 base=floor(p);
  vec2 d=vec2(4.);
  for(int j=-1;j<=1;j++)for(int k=-1;k<=1;k++)for(int l=-1;l<=1;l++){
    vec3 offset=vec3(float(j),float(k),float(l));
    vec3 v=offset+.08+.84*hash(base+offset)-fract(p);
    float r=dot(v,v);
    d=vec2(min(d.x,r),min(d.y,max(d.x,r)));
  }
  return sqrt(d.y)-sqrt(d.x);
}
void main(){
  vec3 p=local;
  float grit=grain(p*51.)+.47*grain(p*112.);
  float strata=grain(p*3.8)+.35*grain(p*10.)+.08*grit;
  float seam=fracture(p*3.3+strata*.46+grit*.087);
  float width=.016+.075*smoothstep(.46,1.09,strata);
  float hot=1.-smoothstep(.0,width,seam);
  hot=hot*hot+smoothstep(.91,1.24,strata)*.96;
  hot*=.82+.18*sin(age*4.+p.y*11.);
  vec3 n=normalize(face);
  float rim=pow(max(0.,1.-abs(dot(n,normalize(eye)))),3.);
  float light=.48+.52*dot(n,normalize(vec3(.4,.9,.1)));
  vec3 rock=vec3(.112,.063,.055)*(.33+light*grit*1.54);
  vec3 lava=vec3(8.,1.01,.036)*hot+vec3(3.,3.,.65)*hot*hot*hot;
  vec3 fire=vec3(1.,.104,.011)*(rim*2.6+exp(-seam*14.)*.49)*grit;
  gl_FragColor=vec4(rock+lava+fire,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
