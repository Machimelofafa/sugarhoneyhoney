// Empacota só o que o jogo usa do three.js (MIT) num arquivo clássico que expõe window.TRES → src3d/vendor/tres.min.js
import { build } from 'esbuild';
import { writeFileSync, readFileSync } from 'node:fs';
const entrada = `
export { Scene, PerspectiveCamera, OrthographicCamera, WebGLRenderer, WebGLRenderTarget, Mesh, SkinnedMesh, InstancedMesh, Group, Object3D, Bone, Skeleton, BufferGeometry,
  BufferAttribute, InterleavedBuffer, InterleavedBufferAttribute, Float32BufferAttribute, InstancedBufferAttribute, MeshStandardMaterial, MeshPhysicalMaterial, MeshBasicMaterial, ShaderMaterial,
  RawShaderMaterial, Color, Vector2, Vector3, Vector4, Quaternion, Euler, Matrix3, Matrix4, HemisphereLight, DirectionalLight, PointLight, SpotLight, AmbientLight, PMREMGenerator, DepthTexture,
  DataTexture, CanvasTexture, Points, PointsMaterial, BoxGeometry, SphereGeometry, IcosahedronGeometry, CylinderGeometry, TorusGeometry, ConeGeometry, PlaneGeometry, ExtrudeGeometry, LatheGeometry,
  TubeGeometry, TetrahedronGeometry, InstancedBufferGeometry, CatmullRomCurve3, Shape, Path, ShapeGeometry, Box3, Sphere, Raycaster,
  HalfFloatType, FloatType, UnsignedByteType, UnsignedIntType, UnsignedInt248Type, DepthFormat, RGBAFormat, RedFormat, LinearFilter, NearestFilter, LinearMipmapLinearFilter, RepeatWrapping,
  ClampToEdgeWrapping, BackSide, FrontSide, DoubleSide, AdditiveBlending, NormalBlending, NoToneMapping, ACESFilmicToneMapping, SRGBColorSpace, LinearSRGBColorSpace, NoColorSpace, PCFSoftShadowMap, PCFShadowMap,
  VSMShadowMap, DynamicDrawUsage, StaticDrawUsage, MathUtils, UniformsUtils, UniformsLib, ShaderChunk } from 'three';
export { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
export { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
export { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';`;
const r = await build({ stdin: { contents: entrada, resolveDir: import.meta.dirname }, bundle: true, minify: true, format: 'iife', globalName: 'TRES', write: false, target: 'es2020', legalComments: 'none' });
const lic = '/*! three.js r170 — https://threejs.org — licença MIT, © 2010-2024 three.js authors. meshoptimizer — MIT, © 2016-2024 Arseny Kapoulkine */\n';
const s = lic + r.outputFiles[0].text.replace(/<\/(script)/gi, '<\\/$1');
writeFileSync(new URL('../../src3d/vendor/tres.min.js', import.meta.url), s); console.log('tres.min.js', s.length);
