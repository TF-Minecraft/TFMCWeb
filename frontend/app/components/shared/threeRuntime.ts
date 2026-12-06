// The parts of three.js the wiki's 3D previews draw with, loaded through
// loadThree(). Named re-exports keep three tree-shaken: a dynamic
// `import("three")` would keep the whole library (~100 KB gzipped more).
// Add a name here when a viewer starts using it; tsc flags a missing one.
export {
  AmbientLight,
  Box3,
  BoxGeometry,
  BufferGeometry,
  DirectionalLight,
  DoubleSide,
  Float32BufferAttribute,
  FrontSide,
  Group,
  Mesh,
  MeshLambertMaterial,
  NearestFilter,
  Object3D,
  PerspectiveCamera,
  SRGBColorSpace,
  Scene,
  TextureLoader,
  Vector2,
  Vector3,
  WebGLRenderer,
} from "three";
export { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
