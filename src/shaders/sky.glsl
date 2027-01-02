varying vec3 ray;
uniform float clock;
uniform float alarm,burst;
uniform sampler2D field;
uniform vec3 sun;
float cloud(vec2 p) {
  mat2 turn=mat2(.82,.57,-.57,.82);
  float n=0.,weight=.56;
  for(int i=0;i<6;i++){
    n+=texture2D(field,p*(1./256.)).r*weight;
    p=turn*p*2.05+11.;
    weight*=.49;
  }
  return n;
}
void main(){
  vec3 d=normalize(ray);
  float h=max(d.y,0.);
  float light=max(0.,dot(d,sun));
  vec3 haze=mix(vec3(1.12,.72,.41),vec3(2.26,1.05,.42),pow(light,7.));
  vec3 sky=mix(haze, vec3(.052,.198,.453),pow(smoothstep(-.02,.61,h),.49));
  float falloff=length(d-sun);
  vec2 p=d.xz/(.14+h)*2.32;
  vec2 wind=clock*vec2(.011,.005);
  float cirrus=cloud(vec2(p.x*.43,p.y*1.6)+17.+wind*.59);
  sky+=smoothstep(.49,.86,cirrus)*.33;
  float density=cloud(p+wind);
  float mask=smoothstep(.56,.625,density)*smoothstep(.018,.165,h);
  vec3 cloudColor=mix(vec3(.48,.419,.46),vec3(.89,.67,.565),light);
  cloudColor+=vec3(1.,.75,.52)*(.5+light)*(1.-smoothstep(.554,.78,density));
  cloudColor+=vec3(1.,.58,.31)*pow(light,8.)*(1.-smoothstep(.557,.648,density));
  sky=mix(sky,cloudColor,mask*.94);
  sky+=vec3(1.,.431,.094)*(.091/(falloff+.03)+4.*exp(-falloff*26.));
  sky=mix(sky,sky*vec3(1.16,.245,.139)+vec3(.14,.012,.006),alarm);
  sky+=vec3(13.,10.,6.)*(1.-smoothstep(.024,.028,falloff));
  sky+=burst*vec3(1.7,.67,.24)*(.35+mask)*(1.-.5*h);
  gl_FragColor=vec4(sky,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
