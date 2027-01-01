uniform highp sampler2D poses;
attribute vec4 joints, weights;
attribute float region;
attribute float citizen;
varying vec4 tailoring;

vec4 dataAt(int column) {
  return texelFetch(poses,ivec2(column,int(citizen)),0);
}

mat4 skin(float joint){
  int i=int(joint)*4;
  return mat4(dataAt(i),dataAt(i+1),dataAt(i+2),dataAt(i+3));
}

vec3 wardrobe(inout vec3 p) {
  if(citizen>41.5)p+=.17*smoothstep(1.46,1.57,p.y)*(p-vec3(0.,1.61,0.));
  int base=textureSize(poses,0).x-4;
  vec4 shirt=dataAt(base);
  vec3 denim=dataAt(base+1).rgb;
  vec3 complexion=dataAt(base+2).rgb;
  vec4 hair=dataAt(base+3);
  tailoring=vec4(p,region==1.?shirt.a:-1.);
  if(region==1.){
    vec3 dye=shirt.rgb;
    float sleeve=step(.217,abs(p.x));
    if(shirt.a==1.)dye=mix(dye,denim,sleeve);
    // Fold the high collar down for the lighter pullovers.
    if(shirt.a==2. || shirt.a==4.)p.y-=.065*smoothstep(1.39,1.53,p.y);
    if(shirt.a==4. && sleeve>.5 && p.y<1.21)dye=complexion*vec3(.72,.43,.29);
    return color*dye;
  }
  if(region==2.)return color*denim;
  if(region==3.)return color*complexion;
  if(region==4.){
    if(hair.a==1.)p.y=min(p.y,1.758);
    return color*.36+hair.rgb;
  }
  if(region==5.){
    if(hair.a!=1.)p=vec3(0.,1.67,0.);
    return denim;
  }
  if(region==6.){
    if(hair.a!=2.)p=vec3(0.,1.67,0.);
    return hair.rgb;
  }
  return color;
}
