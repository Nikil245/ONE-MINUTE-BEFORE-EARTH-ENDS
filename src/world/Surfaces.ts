import * as T from 'three'
import { Kit, standard } from './Kit'

// World projections let pavement joints line up across many meshes/instances.
function tiled(m: T.MeshStandardMaterial, period: number, walls = false) {
  m.onBeforeCompile = (s) => {
    const maps = ['MAP', 'NORMALMAP', 'ROUGHNESSMAP']
      .map(
        (tag, i) =>
          '#ifdef USE_' + tag + '\n v' + ['Map', 'NormalMap', 'RoughnessMap'][i] + 'Uv = surfaceUv;\n#endif',
      )
      .join('\n')
    s.vertexShader = s.vertexShader.replace(
      '#include <uv_vertex>',
      `
      #include <uv_vertex>
      vec4 worldP = vec4(position,1.);
      vec3 faceN = normal;
      #ifdef USE_INSTANCING
        worldP=instanceMatrix*worldP;
        faceN=normalize(mat3(instanceMatrix)*faceN);
      #endif
      worldP=modelMatrix*worldP;
      vec2 surfaceUv=worldP.xz;
      ${walls ? 'if(abs(faceN.y)<.65)surfaceUv=vec2(worldP.x+worldP.z,worldP.y);' : ''}
      surfaceUv /= ${period.toFixed(2)};
      ${maps}
    `,
    )
  }
  m.customProgramCacheKey = () => period + '-' + walls
  return m
}
export function surfaces(k: Kit) {
  const t = k.assets.textures
  const road = tiled(
    standard({
      map: t.asphalt_02,
      normalMap: t.asphalt_02_nor_gl,
      normalScale: new T.Vector2(0.43, 0.43),
      roughnessMap: t.asphalt_02_rough,
      roughness: 0.76,
      envMapIntensity: 1.35,
    }),
    6.5,
  )
  // Break up the sunset glint with broad damp patches in world space.
  const prepare = road.onBeforeCompile
  road.onBeforeCompile = (shader, r) => {
    prepare.call(road, shader, r)
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <roughnessmap_fragment>',
      `
      #include <roughnessmap_fragment>
      vec2 street=vMapUv;
      float film=sin(dot(street,vec2(.81,1.62)))+.45*sin(street.x*4.7-street.y*2.4)+.2*sin(street.y*15.);
      float wet=smoothstep(.6,1.26,film+.28-diffuseColor.r);
      roughnessFactor=mix(roughnessFactor,max(.16,roughnessFactor*.39),wet);
      diffuseColor.rgb*=1.-wet*.19;
    `,
    )
  }
  const paving = tiled(
    standard({
      map: t.concrete_pavement,
      normalMap: t.concrete_pavement_nor_gl,
      normalScale: new T.Vector2(0.55, 0.55),
      roughness: 0.72,
    }),
    5,
  )
  const path = tiled(standard({ map: t.large_floor_tiles_02, roughness: 0.7 }), 4)
  const grass = tiled(
    standard({ map: t.grass_ground, roughness: 1, polygonOffset: true, polygonOffsetUnits: -1 }),
    6,
  )
  const stone = tiled(standard({ map: t.white_plaster_02, roughness: 0.78 }), 3.75, true)
  return { road, paving, path, grass, stone }
}
export type Surfaces = ReturnType<typeof surfaces>
