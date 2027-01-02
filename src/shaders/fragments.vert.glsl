attribute vec4 motion;
attribute float cut;
varying float core;
varying vec3 local,face,eye;
uniform float elapsed;
vec3 spin(vec3 v,vec3 a,float r){
  return v*cos(r)+cross(a,v)*sin(r)+a*dot(a,v)*(1.-cos(r));
}
void main(){
  local=position;
  core=cut;
  vec3 dir=motion.xyz;
  float f=motion.w;
  vec3 axis=normalize(dir.yzx+vec3(.19,-.21,.4));
  float t=max(0.,elapsed-.11*f);
  float angle=(f-.49)*4.2*t;
  vec3 pivot=dir*.81;
  float scale=1.-smoothstep(1.16+.58*f,2.27+1.36*f,t);
  vec3 center=pivot+(dir*(.85+1.38*f)+.18*axis)*t*(1.-.066*t);
  // Shrink each piece as a whole before it descends into the skyline.
  float altitude=(modelMatrix*vec4(center,1.)).y-4.9*t*t;
  scale*=smoothstep(52.,90.,altitude);
  vec3 v=center+scale*spin(position-pivot,axis,angle);
  face=normalMatrix*spin(normal,axis,angle);
  vec4 p=modelViewMatrix*vec4(v,1.);
  p.xyz+=mat3(viewMatrix)*vec3(0.,-4.9*t*t,0.);
  eye=-p.xyz;
  gl_Position=projectionMatrix*p;
}
