/*
 * The wall of names in WebGL (three.js): the stone, light, shadows and garden
 * of the monument, drawn behind the HTML of the page. The names, dates and
 * title stay HTML on top (crisp, selectable, read by assistive technology);
 * this scene measures that HTML and builds the stone exactly under it, with a
 * camera that matches the CSS perspective of .m3-view (3200u away, eye 160u
 * above the top of the stage). One frame is drawn, then again on resize: no
 * animation loop, so scrolling costs nothing.
 *
 * World units are the page's u (see --u in globals.css); y is up from the
 * ground, z toward the visitor, x to the right of the monument's axis.
 * Light: a clear sky (HDRI, image-based lighting) with its sun turned to
 * stand in front of the monument, so both wings are lit alike; a directional
 * light along the same sun casts the shadows. Ambient occlusion (GTAO) and a
 * soft bloom on the lanterns run as renderer effects before tone mapping.
 *
 * Stone: Tunisian limestone generated for Athar (coursed ashlar with mortar,
 * pores and shell fragments; dressed trim; honed slabs for the names; glazed
 * zellige), baked once to images by scripts/wall-stone/bake.mjs, then aged
 * here by a small shader (rising damp, rain streaks, broad tone) so no tile
 * repeats visibly. The niche holds the flag of Tunisia, drawn to its official
 * construction; the crown is the crescent and star carved in relief.
 *
 * Other assets: the paving (Poly Haven CC0 sandstone_blocks_08, public/wall/tex),
 * the sky kloofendal_43d_clear_puresky and the model potted_plant_01
 * (public/wall/gl, see LICENSE.txt there).
 */
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { HDRLoader } from "three/addons/loaders/HDRLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { GTAOPass } from "three/addons/postprocessing/GTAOPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";

export type WallScene = { render(): void; resize(): void; dispose(): void };

/** Direction (world, y up) of the brightest texel of an equirectangular HDR: its sun. */
function brightest(hdr: THREE.DataTexture): THREE.Vector3 {
  const { data, width, height } = hdr.image as { data: ArrayLike<number>; width: number; height: number };
  const half = data instanceof Uint16Array;
  const at = (i: number) => (half ? THREE.DataUtils.fromHalfFloat(data[i]) : data[i]);
  let best = -1;
  let bx = 0;
  let by = 0;
  for (let y = 0; y < height / 2; y++) {
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      const l = 0.2126 * at(i) + 0.7152 * at(i + 1) + 0.0722 * at(i + 2);
      if (l > best) {
        best = l;
        bx = x;
        by = y;
      }
    }
  }
  // three.js equirect lookup: u = atan(dir.z, dir.x) / 2π + 0.5, v = asin(dir.y) / π + 0.5 (flipY)
  const phi = ((bx + 0.5) / width - 0.5) * 2 * Math.PI;
  const lat = (0.5 - (by + 0.5) / height) * Math.PI;
  return new THREE.Vector3(Math.cos(lat) * Math.cos(phi), Math.sin(lat), Math.cos(lat) * Math.sin(phi));
}

const STAGE_W = 1900; // the stage is 1900u wide
const PERSPECTIVE = 3200; // as .m3-view's perspective
const EYE_ABOVE = 160; // as .m3-view's perspective-origin, above the stage
const M = 115; // u per metre: the wall stands about 7.4 m, as the stelae of the design
const STONE_SU = 4 * M; // one tile of the generated stone: 4 m by 2 m, five courses of 0.40 m
const STONE_SV = 2 * M;
const HONED = 2.22 * M; // one tile of the honed slab
const PAVING = 150;

/* ------------------------------------------------------------ helpers */

function rng(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A box whose stone keeps its real scale on every face; `shift` moves the joints. */
function box(w: number, h: number, d: number, shift = 0) {
  const g = new THREE.BoxGeometry(w, h, d);
  const uv = g.attributes.uv as THREE.BufferAttribute;
  const faces = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let f = 0; f < 6; f++)
    for (let j = 0; j < 4; j++) {
      const i = f * 4 + j;
      uv.setXY(i, (uv.getX(i) * faces[f][0]) / STONE_SU + shift, (uv.getY(i) * faces[f][1]) / STONE_SV);
    }
  return g;
}

function plane(w: number, h: number, su = 0, sv = 0) {
  const g = new THREE.PlaneGeometry(w, h);
  if (su && sv) {
    const uv = g.attributes.uv as THREE.BufferAttribute;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) * w) / su, (uv.getY(i) * h) / sv);
  }
  return g;
}

/** An arch-topped outline: straight sides up to `spring`, then a half ellipse of height `ry`. */
function archPath(path: THREE.Path, cx: number, bottom: number, w: number, top: number, ry: number) {
  path.moveTo(cx - w / 2, bottom);
  path.lineTo(cx + w / 2, bottom);
  path.lineTo(cx + w / 2, top - ry);
  path.absellipse(cx, top - ry, w / 2, ry, 0, Math.PI, false, 0);
  path.lineTo(cx - w / 2, bottom);
  return path;
}

function extrude(shape: THREE.Shape, depth: number) {
  const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 40 });
  const uv = g.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / STONE_SU, uv.getY(i) / STONE_SV);
  return g;
}

/*
 * Weathering, added to the standard material: rising damp at the foot of the
 * walls, faint rain-wash streaks, and a broad change of tone that hides the
 * repeat of the texture. Positions are taken in metres (world / M).
 */
const WEATHER_COMMON = /* glsl */ `
  varying vec3 vWPos;
  varying vec3 vWNrm;
  float wHash(vec3 p) { p = fract(p * 0.3183099 + vec3(0.71, 0.113, 0.419)); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
  float wNoise(vec3 x) {
    vec3 i = floor(x); vec3 f = fract(x); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(wHash(i), wHash(i + vec3(1.0, 0.0, 0.0)), f.x), mix(wHash(i + vec3(0.0, 1.0, 0.0)), wHash(i + vec3(1.0, 1.0, 0.0)), f.x), f.y),
               mix(mix(wHash(i + vec3(0.0, 0.0, 1.0)), wHash(i + vec3(1.0, 0.0, 1.0)), f.x), mix(wHash(i + vec3(0.0, 1.0, 1.0)), wHash(i + vec3(1.0, 1.0, 1.0)), f.x), f.y), f.z);
  }
  float wFbm(vec3 p) { return (0.5 * wNoise(p) + 0.25 * wNoise(p * 2.07 + 3.1) + 0.125 * wNoise(p * 4.28 + 9.5)) / 0.875; }
`;
const WEATHER_ALBEDO = /* glsl */ `
  vec3 wP = vWPos / W_UNIT;
  float wM = wFbm(wP * 0.32);
  float wM2 = wFbm(wP * 1.35 + 7.3);
  float wVert = 1.0 - abs(vWNrm.y);
  diffuseColor.rgb *= mix(1.0, mix(0.87, 1.07, wM) * mix(0.96, 1.035, wM2), W_MACRO);
  float wDamp = (1.0 - smoothstep(0.0, 0.32 + 0.6 * wM2, wP.y)) * W_DAMP * wVert;
  diffuseColor.rgb *= mix(vec3(1.0), vec3(0.72, 0.69, 0.64), wDamp);
  float wH = wP.x * 4.3 + wP.z * 4.3;
  float wS = smoothstep(0.58, 0.93, wNoise(vec3(wH, wP.y * 0.2, 1.7)));
  wS *= smoothstep(0.38, 0.78, wFbm(vec3(wH * 0.14, wP.y * 0.12, 4.0)));
  diffuseColor.rgb *= 1.0 - wS * W_STREAK * wVert;
  diffuseColor.rgb *= 1.0 - smoothstep(0.8, 1.0, vWNrm.y) * 0.08 * wM2 * W_MACRO;
  float wRough = (wM2 - 0.5) * 0.07 + wDamp * 0.05 - wS * W_STREAK * 0.2;
`;
function weathered<T extends THREE.MeshStandardMaterial>(mat: T, damp: number, streak: number, macro = 1): T {
  mat.defines = { ...mat.defines, W_UNIT: M.toFixed(1), W_DAMP: damp.toFixed(3), W_STREAK: streak.toFixed(3), W_MACRO: macro.toFixed(3) };
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vWPos;\nvarying vec3 vWNrm;")
      .replace("#include <project_vertex>", "#include <project_vertex>\nvWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;\nvWNrm = normalize(mat3(modelMatrix) * objectNormal);");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\n" + WEATHER_COMMON)
      .replace("#include <map_fragment>", "#include <map_fragment>\n" + WEATHER_ALBEDO)
      .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\nroughnessFactor = clamp(roughnessFactor + wRough, 0.04, 1.0);");
  };
  return mat;
}

/** Offset of el within root, in CSS px, from offsetLeft/Top (ignores transforms). */
function rel(el: HTMLElement, root: HTMLElement) {
  let x = 0;
  let y = 0;
  let e: HTMLElement | null = el;
  while (e && e !== root) {
    x += e.offsetLeft;
    y += e.offsetTop;
    e = e.offsetParent as HTMLElement | null;
  }
  return { x, y, w: el.offsetWidth, h: el.offsetHeight };
}

/* ------------------------------------------------------------ the scene */

export async function buildWall(view: HTMLElement, canvas: HTMLCanvasElement): Promise<WallScene> {
  const stage = view.querySelector<HTMLElement>(".m3-stage")!;
  const num = (name: string) => parseFloat(getComputedStyle(view).getPropertyValue(name));
  const wallH = num("--wall-h");
  const rise = num("--rise");
  const fw = num("--fw");
  const pav = num("--pav");
  const top = num("--top");
  const groundStageY = top + rise + wallH; // the ground line, from the top of the stage

  /* renderer and camera */
  // a half-float output buffer lets the effects (AO, bloom) work in linear HDR before tone mapping
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance", outputBufferType: THREE.HalfFloatType });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 0.9;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  // reading back every shader's compile log forces the GPU to finish compiling at once; keep
  // that check while developing, skip it in production
  renderer.debug.checkShaderErrors = process.env.NODE_ENV !== "production";

  const camera = new THREE.PerspectiveCamera();
  camera.position.set(0, groundStageY + EYE_ABOVE, PERSPECTIVE);
  camera.near = 50;
  camera.far = 12000;

  const scene = new THREE.Scene();
  const sky = document.createElement("canvas");
  sky.width = 4;
  sky.height = 512;
  const sg = sky.getContext("2d")!;
  const grad = sg.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0, "#5a8fc4");
  grad.addColorStop(0.25, "#8ab4db");
  grad.addColorStop(0.5, "#bcd4e7");
  grad.addColorStop(0.68, "#dfe4df");
  grad.addColorStop(1, "#ebe3d2");
  sg.fillStyle = grad;
  sg.fillRect(0, 0, 4, 512);
  const skyTex = new THREE.CanvasTexture(sky);
  skyTex.colorSpace = THREE.SRGBColorSpace;
  scene.background = skyTex;
  scene.fog = new THREE.Fog("#e2e2da", 4200, 9000);

  /* assets: textures, the sky for lighting, the potted plant */
  const loader = new THREE.TextureLoader();
  const aniso = renderer.capabilities.getMaxAnisotropy();
  const image = async (url: string, repeat: boolean) => {
    const t = await loader.loadAsync(url);
    await (t.image as HTMLImageElement).decode(); // decode now, not during the upload
    t.anisotropy = aniso;
    if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
    return t;
  };
  const tex = async (url: string, repeat = true) => {
    const t = await image(url, repeat);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  };
  // scalar maps (normal, roughness, occlusion) are data: they keep NoColorSpace
  const data = (url: string) => image(url, true);
  const gltfLoader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  // a baked stone set: colour, relief, and occlusion (red) with roughness (green)
  const stoneSet = async (name: string) => {
    const [map, normalMap, orm] = await Promise.all([
      tex(`/wall/gl/stone/${name}_albedo.webp`),
      data(`/wall/gl/stone/${name}_normal.webp`),
      data(`/wall/gl/stone/${name}_orm.webp`),
    ]);
    return { map, normalMap, aoMap: orm, roughnessMap: orm, roughness: 1, metalness: 0 };
  };
  const [wallSet, trimSet, honedSet, zelligeSet, flagTex, ashlarNor, ashlarArm, paving, stucco, wreath, skyHdr, potModel] = await Promise.all([
    stoneSet("wall"),
    stoneSet("trim"),
    stoneSet("honed"),
    stoneSet("zellige"),
    tex("/wall/gl/stone/flag.webp", false),
    data("/wall/tex/ashlar_nor.webp"),
    data("/wall/tex/ashlar_arm.webp"),
    tex("/wall/tex/paving.webp"),
    tex("/wall/gl/stucco.png"),
    tex("/wall/wreath.webp", false),
    new HDRLoader().loadAsync("/wall/gl/sky.hdr"),
    gltfLoader.loadAsync("/wall/gl/pot/potted_plant_01.gltf"),
  ]);

  /* light: the sky lights everything; its sun is turned to stand in front of the axis */
  skyHdr.mapping = THREE.EquirectangularReflectionMapping;
  const sunDir = brightest(skyHdr);
  scene.environment = skyHdr;
  scene.environmentIntensity = 0.45;
  // rotate the sky about y so its sun comes from straight in front (+z): both wings equal
  scene.environmentRotation.set(0, Math.atan2(sunDir.z, sunDir.x) - Math.PI / 2, 0);
  const elevation = Math.asin(sunDir.y);
  scene.add(new THREE.HemisphereLight("#dfe8f2", "#c8b48c", 0.35)); // warm bounce from the paving
  const sun = new THREE.DirectionalLight("#fff3e2", 2.2);
  const SUN_DIST = 4200;
  sun.position.set(0, 300 + SUN_DIST * Math.sin(elevation), SUN_DIST * Math.cos(elevation));
  sun.target.position.set(0, 300, 0);
  sun.castShadow = true;
  sun.shadow.mapSize.set(4096, 4096);
  const sc = sun.shadow.camera;
  sc.left = -1250;
  sc.right = 1250;
  sc.top = 1500;
  sc.bottom = -1000;
  sc.near = 1500;
  sc.far = 7500;
  sun.shadow.bias = -0.0003;
  sun.shadow.normalBias = 1.5;
  sun.shadow.radius = 4;
  scene.add(sun, sun.target);

  /* materials: the generated limestone, aged in the shader */
  const stone = weathered(new THREE.MeshStandardMaterial(wallSet), 0.55, 0.14);
  const moulding = weathered(new THREE.MeshStandardMaterial(trimSet), 0.45, 0.09);
  // the honed slabs that carry the names: smooth, even, never streaked, so every name has the same ground
  const panelStone = new THREE.MeshStandardMaterial({ ...honedSet, color: "#fffaf0" });
  const tileMat = new THREE.MeshStandardMaterial(zelligeSet);
  const stuccoMat = new THREE.MeshStandardMaterial({ map: stucco, color: "#efe2c6", roughness: 0.9 });
  const nicheMat = new THREE.MeshStandardMaterial({ ...trimSet, color: "#d8cdb8" });
  const relief = new THREE.MeshStandardMaterial({ color: "#f4ead8", roughness: 0.62, metalness: 0.06 });
  const brass = new THREE.MeshStandardMaterial({ color: "#d8b46a", metalness: 1, roughness: 0.28 });
  const flagMat = new THREE.MeshStandardMaterial({ map: flagTex, roughness: 0.8 });
  const wreathMat = new THREE.MeshStandardMaterial({ map: wreath, transparent: true, alphaTest: 0.25, roughness: 0.9, side: THREE.DoubleSide });
  const bronze = new THREE.MeshStandardMaterial({ color: "#5a4426", roughness: 0.38, metalness: 0.85 });
  // the lantern glass glows above the bloom threshold; nothing else does
  const glass = new THREE.MeshStandardMaterial({ color: "#ffe2a8", emissive: "#ffb24a", emissiveIntensity: 5, roughness: 0.15, transparent: true, opacity: 0.95 });
  const leaf = new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 0.75 });
  const bract = new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 0.6 });
  const farTrees = new THREE.MeshStandardMaterial({ color: "#5f6f48", roughness: 1, flatShading: true });
  const bark = new THREE.MeshStandardMaterial({ color: "#5b4632", roughness: 1 });
  const leafCore = new THREE.MeshStandardMaterial({ color: "#1f3a1c", roughness: 1 });

  const add = (parent: THREE.Object3D, geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number, shadow = true) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.castShadow = shadow;
    m.receiveShadow = true;
    parent.add(m);
    return m;
  };

  /*
   * Foliage as many small leaf clusters, each with its own shade of green
   * (instanced, one draw call per kind), packed round a dark core so no sky
   * shows through.
   */
  const clusters = (
    seed: number,
    n: number,
    mat: THREE.Material,
    shades: [number, number, number][],
    place: (r: () => number) => [number, number, number, number],
  ) => {
    const r = rng(seed);
    const inst = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), mat, n);
    const d = new THREE.Object3D();
    const c = new THREE.Color();
    for (let i = 0; i < n; i++) {
      const [x, y, z, size] = place(r);
      d.position.set(x, y, z);
      d.rotation.set(r() * 6, r() * 6, r() * 6);
      d.scale.set(size * (0.8 + r() * 0.4), size * (0.22 + r() * 0.18), size * (0.6 + r() * 0.3));
      d.updateMatrix();
      inst.setMatrixAt(i, d.matrix);
      const [h, sat, l] = shades[Math.floor(r() * shades.length)];
      inst.setColorAt(i, c.setHSL(h + (r() - 0.5) * 0.02, sat, l * (0.85 + r() * 0.3), THREE.SRGBColorSpace));
    }
    inst.castShadow = true;
    inst.receiveShadow = true;
    return inst;
  };

  const lantern = () => {
    const g = new THREE.Group();
    add(g, new THREE.BoxGeometry(18, 5, 18), bronze, 0, 2.5, 0);
    add(g, new THREE.BoxGeometry(12, 34, 12), glass, 0, 22, 0, false);
    for (const [px, pz] of [[-7, -7], [7, -7], [-7, 7], [7, 7]]) add(g, new THREE.BoxGeometry(2, 36, 2), bronze, px, 22, pz);
    add(g, new THREE.BoxGeometry(18, 3, 18), bronze, 0, 41, 0);
    const roof = add(g, new THREE.ConeGeometry(14, 16, 4), bronze, 0, 50.5, 0);
    roof.rotation.y = Math.PI / 4;
    add(g, new THREE.SphereGeometry(2.6, 10, 8), bronze, 0, 60, 0);
    add(g, new THREE.TorusGeometry(4, 1, 6, 16), bronze, 0, 65, 0);
    return g;
  };

  /* the potted plant (Poly Haven), scaled to 120u */
  const potScene = potModel.scene;
  potScene.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh) {
      m.castShadow = true;
      m.receiveShadow = true;
    }
  });
  const potBox = new THREE.Box3().setFromObject(potScene);
  const potScale = 120 / (potBox.max.y - potBox.min.y);
  const pot = (turn: number) => {
    const g = potScene.clone();
    g.scale.setScalar(potScale);
    g.rotation.y = turn;
    return g;
  };

  /* an Italian cypress: a narrow flame of dense foliage on a short trunk */
  const cypress = (seed: number, height: number, radius: number) => {
    const g = new THREE.Group();
    const width = (t: number) => radius * Math.pow(Math.sin(Math.PI * (0.05 + 0.95 * t)), 0.6) * (1 - 0.45 * t);
    const core: THREE.Vector2[] = [];
    for (let i = 0; i <= 24; i++) {
      const t = i / 24;
      core.push(new THREE.Vector2(i === 24 ? 0 : width(t) * 0.78, 40 + t * (height - 40)));
    }
    add(g, new THREE.CylinderGeometry(7, 10, 46, 10), bark, 0, 23, 0);
    add(g, new THREE.LatheGeometry(core, 20), leafCore, 0, 0, 0);
    g.add(
      clusters(seed, 1400, leaf, [[0.29, 0.42, 0.2], [0.27, 0.38, 0.25], [0.31, 0.35, 0.16]], (r) => {
        const t = Math.pow(r(), 0.9);
        const a = r() * Math.PI * 2;
        const w = width(t) * (0.82 + r() * 0.22);
        return [Math.cos(a) * w, 40 + t * (height - 40), Math.sin(a) * w, (17 + r() * 9) * (1 - 0.55 * t)];
      }),
    );
    return g;
  };

  /* bougainvillea: a mound of green leaves and magenta bracts */
  const bougainvillea = (seed: number) => {
    const g = new THREE.Group();
    add(g, new THREE.SphereGeometry(1, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.62).scale(70, 92, 70), leafCore, 0, 8, 0);
    const dome = (r: () => number, rx: number, ry: number): [number, number, number, number] => {
      const th = r() * Math.PI * 2;
      const ph = Math.acos(1 - 1.15 * r());
      const k = 0.78 + 0.22 * r();
      return [Math.sin(ph) * Math.cos(th) * rx * k, Math.cos(ph) * ry * k + 8, Math.sin(ph) * Math.sin(th) * rx * k, 0];
    };
    g.add(
      clusters(seed, 1500, leaf, [[0.28, 0.45, 0.22], [0.3, 0.4, 0.28], [0.26, 0.38, 0.18]], (r) => {
        const p = dome(r, 76, 102);
        p[3] = 6 + r() * 4;
        return p;
      }),
    );
    g.add(
      clusters(seed + 1, 1300, bract, [[0.9, 0.6, 0.46], [0.93, 0.62, 0.52], [0.88, 0.52, 0.4]], (r) => {
        const p = dome(r, 82, 108);
        p[3] = 4 + r() * 3;
        return p;
      }),
    );
    return g;
  };

  /* the ground: paving from the far hedge to the visitor */
  const groundGeo = plane(6400, 4300, PAVING, PAVING);
  const groundMat = new THREE.MeshStandardMaterial({ map: paving, color: "#efe3cc", roughness: 1, normalMap: ashlarNor, roughnessMap: ashlarArm, aoMap: ashlarArm, aoMapIntensity: 0.7 });
  const ground = add(scene, groundGeo, groundMat, 0, 0, 1050, false);
  ground.rotation.x = -Math.PI / 2;

  /* a far line of trees closes the garden */
  {
    const r = rng(7);
    const n = 70;
    const inst = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), farTrees, n);
    const d = new THREE.Object3D();
    for (let i = 0; i < n; i++) {
      const sx = 70 + r() * 70;
      const sy = 110 + r() * 170;
      d.position.set(-3000 + (6000 * i) / n + r() * 40, sy * 0.8, -1120 - r() * 160);
      d.scale.set(sx, sy, sx);
      d.rotation.y = r() * 6;
      d.updateMatrix();
      inst.setMatrixAt(i, d.matrix);
    }
    inst.receiveShadow = true;
    scene.add(inst);
  }

  /* ---------- the facets of the wings, built under their HTML */
  const u = stage.offsetWidth / STAGE_W;
  const facets = [...view.querySelectorAll<HTMLElement>(".m3-facet")];
  facets.forEach((li, idx) => {
    const x = parseFloat(li.style.getPropertyValue("--x"));
    const z = parseFloat(li.style.getPropertyValue("--z"));
    const deg = parseFloat(li.style.getPropertyValue("--r"));
    const onRight = li.classList.contains("m3-right");
    const k = li.classList.contains("m3-k0") ? 0 : 1;
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = (deg * Math.PI) / 180;
    scene.add(g);

    // a rectangle of the facet's HTML, in the facet's local coordinates
    const at = (sel: string) => {
      const el = li.querySelector<HTMLElement>(sel)!;
      const r = rel(el, li);
      const w = r.w / u;
      const h = r.h / u;
      return { w, h, cx: r.x / u + w / 2 - fw / 2, cy: wallH - r.y / u - h / 2, top: wallH - r.y / u, bottom: wallH - r.y / u - h };
    };

    const D = 44; // the wall's thickness
    add(g, box(fw, wallH, D, idx * 0.31), stone, 0, wallH / 2, -D / 2);

    const cor = at(".m3-cornice");
    add(g, box(cor.w, cor.h - 8, D + 20), moulding, cor.cx, cor.cy - 4, -D / 2 + 10);
    add(g, box(cor.w + 10, 8, D + 30), moulding, cor.cx, cor.top - 4, -D / 2 + 15);

    const ti = at(".m3-tiles");
    // the glazed zellige: its pattern is eight times as long as it is high
    add(g, plane(ti.w, ti.h, ti.h * 8, ti.h), tileMat, ti.cx, ti.cy, 0.6, false);
    add(g, box(ti.w + 4, 5, 6), moulding, ti.cx, ti.top + 2.5, 1);
    add(g, box(ti.w + 4, 5, 6), moulding, ti.cx, ti.bottom - 2.5, 1);

    const fr = at(".m3-frieze");
    add(g, plane(fr.w, fr.h, fr.h, fr.h), stuccoMat, fr.cx, fr.cy, 0.6, false);
    add(g, box(fr.w + 6, 4, 5), moulding, fr.cx, fr.bottom - 2, 1);

    // the engraved panel, framed by a moulding standing proud
    const pa = at(".m3-panel");
    add(g, plane(pa.w, pa.h, HONED, HONED), panelStone, pa.cx, pa.cy, 0.5, false);
    const f = 6;
    add(g, box(pa.w + 2 * f, f, 5), moulding, pa.cx, pa.top + f / 2, 2.5);
    add(g, box(pa.w + 2 * f, f, 5), moulding, pa.cx, pa.bottom - f / 2, 2.5);
    add(g, box(f, pa.h, 5), moulding, pa.cx - pa.w / 2 - f / 2, pa.cy, 2.5);
    add(g, box(f, pa.h, 5), moulding, pa.cx + pa.w / 2 + f / 2, pa.cy, 2.5);

    // a pilaster at the facet's outer joint, with base and capital
    const px = onRight ? fw / 2 : -fw / 2;
    const ph = wallH - cor.h;
    add(g, box(18, ph, D + 8), moulding, px, ph / 2, -D / 2 + 4);
    add(g, box(26, 12, D + 16), moulding, px, ph - 6, -D / 2 + 8);
    add(g, box(26, 16, D + 16), moulding, px, 8, -D / 2 + 8);

    // the bench, a block of stone with a lit top slab
    const bw = fw - 44;
    add(g, box(bw, 40, 58, idx * 0.17), moulding, 0, 20, 29);
    add(g, box(bw + 8, 7, 64), moulding, 0, 43.5, 31);
    if (k === 0) {
      const w = add(g, plane(82, 82), wreathMat, 0, 45, 62);
      w.castShadow = true;
    } else {
      const l = lantern();
      l.position.set(0, 47, 30);
      g.add(l);
    }
  });

  /* ---------- the pavilion */
  const pavEl = view.querySelector<HTMLElement>(".m3-pav-front")!;
  const PH = rise + wallH;
  const pg = new THREE.Group();
  pg.position.set(0, 0, 40);
  scene.add(pg);
  const pat = (sel: string) => {
    const r = rel(view.querySelector<HTMLElement>(sel)!, pavEl);
    const w = r.w / u;
    const h = r.h / u;
    return { w, h, cx: r.x / u + w / 2 - pav / 2, cy: PH - r.y / u - h / 2, top: PH - r.y / u, bottom: PH - r.y / u - h };
  };
  const ARCH = 130;
  const niche = pat(".m3-niche");
  const nb = 10; // the niche's moulded border
  const nicheRy = niche.h * 0.3;

  const outline = archPath(new THREE.Shape(), 0, 0, pav, PH, ARCH) as THREE.Shape;
  const front = archPath(new THREE.Shape(), 0, 0, pav, PH, ARCH) as THREE.Shape;
  front.holes.push(archPath(new THREE.Path(), niche.cx, niche.bottom, niche.w - 2 * nb, niche.top - nb, nicheRy - nb));
  const frontMesh = add(pg, extrude(front, 28), stone, 0, 0, -28);
  frontMesh.castShadow = true;
  add(pg, extrude(outline, 46), stone, 0, 0, -74);

  // the moulding round the pavilion's face and round the niche
  const ring = archPath(new THREE.Shape(), 0, 0, pav, PH, ARCH) as THREE.Shape;
  ring.holes.push(archPath(new THREE.Path(), 0, 8, pav - 16, PH - 8, ARCH - 8));
  add(pg, extrude(ring, 3), moulding, 0, 0, 0);
  const nicheRing = archPath(new THREE.Shape(), niche.cx, niche.bottom, niche.w, niche.top, nicheRy) as THREE.Shape;
  nicheRing.holes.push(archPath(new THREE.Path(), niche.cx, niche.bottom + 3, niche.w - 2 * nb, niche.top - nb, nicheRy - nb));
  add(pg, extrude(nicheRing, 5), moulding, 0, 0, 0);

  // inside the niche: its back, two small columns, and the flag hanging from a brass rod
  const innerW = niche.w - 2 * nb;
  add(pg, plane(innerW, niche.h, STONE_SU, STONE_SV), nicheMat, niche.cx, niche.cy, -27.5, false);
  const spring = niche.top - nicheRy; // where the niche's arch begins
  const colH = spring - niche.bottom - 8;
  for (const side of [-1, 1]) {
    const cx = niche.cx + side * (innerW / 2 - 12);
    add(pg, new THREE.CylinderGeometry(6.5, 7.5, colH, 18), moulding, cx, niche.bottom + colH / 2, -12);
    add(pg, box(20, 8, 20), moulding, cx, niche.bottom + colH + 4, -12);
  }
  {
    // the flag of Tunisia in its vertical form, always 2:3: never stretched to fit
    const rodY = spring - 6;
    const maxW = innerW - 46;
    const fh = Math.min(maxW * 1.5, rodY - niche.bottom - 8);
    const fwf = fh / 1.5;
    const geo = new THREE.PlaneGeometry(fwf, fh, 48, 72);
    geo.translate(0, -fh / 2, 0);
    const pos = geo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      // the cloth's soft vertical folds, deeper toward the hem (from the design, in metres)
      const x = pos.getX(i) / M;
      const v = -pos.getY(i) / fh;
      const hang = 0.25 + 0.75 * v;
      const folds = Math.sin(x * 6.2 + 0.7) * 0.035 + Math.sin(x * 11.3 + 2.1) * 0.012;
      pos.setXYZ(i, pos.getX(i) * (1 - 0.012 * hang * (1 + Math.sin(x * 6.2 + 0.7))), pos.getY(i), folds * hang * M);
    }
    geo.computeVertexNormals();
    add(pg, geo, flagMat, niche.cx, rodY, -20);
    const rod = add(pg, new THREE.CylinderGeometry(2.2, 2.2, fwf + 30, 16), brass, niche.cx, rodY + 2, -20);
    rod.rotation.z = Math.PI / 2;
    for (const side of [-1, 1]) add(pg, new THREE.SphereGeometry(4, 16, 12), brass, niche.cx + side * (fwf / 2 + 17), rodY + 2, -20);
  }

  /* the crown: a stone medallion with the crescent and star carved in relief (the design's, in metres) */
  {
    const cr = pat(".m3-crown");
    const em = new THREE.Group();
    const s = (Math.min(cr.w, cr.h) * 0.5) / 0.9;
    em.scale.setScalar(s);
    em.position.set(cr.cx, cr.cy, 0.07 * s);
    pg.add(em);
    const disk = add(em, new THREE.CylinderGeometry(0.86, 0.86, 0.14, 48), moulding, 0, 0, 0);
    disk.rotation.x = Math.PI / 2;
    add(em, new THREE.TorusGeometry(0.84, 0.05, 12, 48), moulding, 0, 0, 0.07);
    const crescent = new THREE.Shape();
    crescent.absarc(0, 0, 0.48, 0.55, Math.PI * 2 - 0.55, false);
    crescent.absarc(0.14, 0, 0.37, Math.PI * 2 - 0.68, 0.68, true);
    const carve = { depth: 0.08, bevelEnabled: true, bevelSize: 0.015, bevelThickness: 0.015, curveSegments: 32 };
    add(em, new THREE.ExtrudeGeometry(crescent, carve), relief, -0.04, 0, 0.07);
    const star = new THREE.Shape();
    for (let i = 0; i < 10; i++) {
      const r = i % 2 === 0 ? 0.19 : 0.08;
      const a = (i * Math.PI) / 5 - Math.PI / 2 + Math.PI / 10;
      if (i === 0) star.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      else star.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    star.closePath();
    add(em, new THREE.ExtrudeGeometry(star, { ...carve, bevelSize: 0.01, bevelThickness: 0.01 }), relief, 0.21, 0, 0.07);
  }

  const da = pat(".m3-dado");
  add(pg, plane(da.w - 20, da.h - 12, 80, 80), stuccoMat, da.cx, da.cy - 6, 0.8, false);
  add(pg, box(da.w, 12, 8), moulding, da.cx, da.top - 6, 3);

  // two steps, and a potted plant on either side
  add(pg, box(pav + 80, 22, 76), moulding, 0, 11, 38);
  add(pg, box(pav + 28, 22, 38, 0.4), moulding, 0, 33, 19);
  for (const side of [-1, 1]) {
    const p = pot(side > 0 ? 0.6 : -2.2);
    p.position.set(side * (pav / 2 + 40), 0, 95);
    pg.add(p);
  }

  /* ---------- the garden: cypresses behind the ends, bougainvillea before them */
  for (const side of [-1, 1]) {
    const c = cypress(side > 0 ? 3 : 4, 920, 92);
    c.position.set(side * 905, 0, 40);
    scene.add(c);
    const b = bougainvillea(side > 0 ? 21 : 23);
    b.position.set(side * 850, 0, 330);
    scene.add(b);
  }

  /* ---------- framing: the CSS perspective, with the eye above the stage */
  const frame = () => {
    const W = view.clientWidth;
    const H = view.clientHeight;
    const s = stage.offsetWidth / STAGE_W; // px per u
    const f = PERSPECTIVE * s;
    const fullH = 2 * (H + EYE_ABOVE * s);
    camera.fov = (2 * Math.atan(fullH / 2 / f) * 180) / Math.PI;
    camera.aspect = W / fullH;
    camera.setViewOffset(W, fullH, 0, fullH / 2 + EYE_ABOVE * s, W, H);
    camera.updateProjectionMatrix();
    renderer.setSize(W, H, false);
  };
  frame();

  /* effects, in linear HDR before tone mapping: contact shadows, then the lanterns' glow */
  const W0 = view.clientWidth;
  const H0 = view.clientHeight;
  const gtao = new GTAOPass(scene, camera, W0, H0);
  gtao.updateGtaoMaterial({ radius: 26, thickness: 10, scale: 1, samples: 16 });
  gtao.blendIntensity = 0.85;
  const bloom = new UnrealBloomPass(new THREE.Vector2(W0, H0), 0.45, 0.25, 4);
  renderer.setEffects([gtao, bloom]);

  /* warm up without freezing the page: shaders compile in parallel, then one texture goes to the GPU per frame */
  // the scene is drawn into the renderer's linear half-float buffer (tone mapping comes after the
  // effects), so compile for such a target too, or every shader is built a second time, blocking
  const linear = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, colorSpace: THREE.LinearSRGBColorSpace });
  renderer.setRenderTarget(linear);
  await renderer.compileAsync(scene, camera);
  renderer.setRenderTarget(null);
  linear.dispose();
  const uploads = new Set<THREE.Texture>();
  scene.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    for (const mat of Array.isArray(m.material) ? m.material : [m.material])
      for (const v of Object.values(mat)) if (v instanceof THREE.Texture) uploads.add(v);
  });
  for (const t of uploads) {
    renderer.initTexture(t);
    await new Promise((r) => requestAnimationFrame(r));
  }

  const render = () => { renderer.render(scene, camera); };
  return {
    render,
    resize() {
      frame();
      render();
    },
    dispose() {
      renderer.setEffects(null);
      gtao.dispose();
      bloom.dispose();
      const textures = new Set<THREE.Texture>([skyTex, skyHdr]);
      const materials = new Set<THREE.Material>();
      // the pot template is cloned, so its own meshes hold the shared geometry and materials
      for (const root of [scene, potScene]) {
        root.traverse((o) => {
          const m = o as THREE.Mesh;
          if (!m.isMesh) return;
          m.geometry.dispose();
          if (m instanceof THREE.InstancedMesh) m.dispose();
          for (const mat of Array.isArray(m.material) ? m.material : [m.material]) materials.add(mat);
        });
      }
      for (const mat of materials) {
        for (const v of Object.values(mat)) if (v instanceof THREE.Texture) textures.add(v);
        mat.dispose();
      }
      for (const t of textures) t.dispose();
      scene.environment = null;
      renderer.dispose();
    },
  };
}
