/* ===== Shared soft-light shading, patched onto MeshStandardMaterial =====
   wrap = light bleeding past the terminator (skin, leaves), rim = sky-lit edge,
   plus drifting cloud shadows and baked vertex AO. */
function softLight(mat, { wrap = [0, 0, 0], rim = 0, rimColor = '#bfe2ff', vertAO = false, spec = 1, frag = '', nfrag = '', rfrag = '', pars = '', nvert = '', vert = '', vpars = '', uniforms = {}, key = '' }) {
  mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, U, uniforms, { uWrap: { value: new THREE.Vector3(...wrap) }, uRim: { value: rim }, uRimC: { value: new THREE.Color(rimColor) } });
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vWP; ${GLSL_WORLD}\n${vertAO ? 'attribute float aAO; varying float vAO;' : ''}\n${vpars}`)
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>\n${nvert}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${vertAO ? 'vAO=aAO;' : ''}\n${vert}`)
      .replace('#include <project_vertex>', `#include <project_vertex>
        { vec4 w_=vec4(transformed,1.);
        #ifdef USE_INSTANCING
          w_=instanceMatrix*w_;
        #endif
        vWP=(modelMatrix*w_).xyz; }`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vWP; float gCloud=1.; uniform vec3 uWrap,uRimC; uniform float uRim; ${GLSL_WORLD} ${vertAO ? 'varying float vAO;' : ''}\n${pars}`)
      .replace('#include <lights_physical_pars_fragment>', THREE.ShaderChunk.lights_physical_pars_fragment.replace(
        'vec3 irradiance = dotNL * directLight.color;',
        `vec3 wrapNL = clamp( ( dot( geometryNormal, directLight.direction ) + uWrap ) / ( 1. + uWrap ), 0., 1. );
         vec3 irradiance = ( uWrap.x > .0001 ? wrapNL * wrapNL : vec3( dotNL ) ) * directLight.color * gCloud;`))
      .replace('#include <color_fragment>', `#include <color_fragment>\ngCloud=cloudShade(vWP.xz);\n${frag}`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\n${rfrag}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${nfrag}\n{ vec3 vd_=normalize(vViewPosition); normal=normalize(normal+vd_*max(0.,.06-dot(normal,vd_))); }`)
      .replace('#include <aomap_fragment>', `reflectedLight.directSpecular=min(reflectedLight.directSpecular*${spec.toFixed(2)},vec3(1.6)); reflectedLight.indirectSpecular*=${spec.toFixed(2)};
        ${vertAO ? 'reflectedLight.indirectDiffuse*=mix(vec3(vAO),vec3(1.),vec3(.18,.08,.05)); reflectedLight.indirectSpecular*=vAO*vAO; reflectedLight.directSpecular*=smoothstep(.1,.7,vAO); reflectedLight.directDiffuse*=mix(.72,1.,vAO);' : ''}
        { float fr=pow(1.-clamp(dot(normalize(vViewPosition),normal),0.,1.),3.); vec3 wn=inverseTransformDirection(normal,viewMatrix); reflectedLight.indirectDiffuse+=(diffuseColor.rgb+.012)*glowAt(vWP)*(.72+.28*wn.y);
          reflectedLight.indirectDiffuse+=uRimC*uAmb*uRim*fr*smoothstep(-.4,.7,wn.y)*${vertAO ? 'vAO' : '1.'}; }`);
  };
  mat.customProgramCacheKey = () => 'soft' + key;
  return mat;
}
/* shadow pass that follows the same vertex animation */
function softDepth(vpars, vert) {
  const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${GLSL_WORLD}\n${vpars}`).replace('#include <begin_vertex>', `#include <begin_vertex>\n${vert}`);
  };
  m.customProgramCacheKey = () => 'sd' + vert.length; return m;
}
