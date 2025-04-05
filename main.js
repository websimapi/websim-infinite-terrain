import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { SimplexNoise } from 'three/addons/math/SimplexNoise.js';

let scene, camera, renderer, controls;
const chunks = new Map();
const terrainSize = 500;
const terrainDetail = 64;
const chunkViewDistance = 1; 
let lastCameraChunkX = null;
let lastCameraChunkZ = null;

const noise = new SimplexNoise();
const waterLevel = 5;

const clock = new THREE.Clock();

function init() {
  scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0xadd8e6, 0.0015);

  camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 2000);
  camera.position.set(0, 50, 100);

  renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(window.devicePixelRatio);
  renderer.setClearColor(0x87CEEB);
  document.body.appendChild(renderer.domElement);

  const ambientLight = new THREE.AmbientLight(0xffffff, 0.7);
  scene.add(ambientLight);

  const directionalLight = new THREE.DirectionalLight(0xffffff, 0.9);
  directionalLight.position.set(100, 150, 100);
  directionalLight.castShadow = false;
  scene.add(directionalLight);
  scene.add(directionalLight.target);

  controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.05;
  controls.screenSpacePanning = false;
  controls.minDistance = 10;
  controls.maxDistance = 800;
  controls.maxPolarAngle = Math.PI / 2 - 0.05;

  const waterGeometry = new THREE.PlaneGeometry(terrainSize * (chunkViewDistance * 2 + 3), terrainSize * (chunkViewDistance * 2 + 3)); 
  const waterMaterial = new THREE.MeshPhongMaterial({
    color: 0x4682B4, 
    transparent: true,
    opacity: 0.85, 
    shininess: 80, 
  });
  const waterMesh = new THREE.Mesh(waterGeometry, waterMaterial);
  waterMesh.rotation.x = -Math.PI / 2;
  waterMesh.position.y = waterLevel - 0.1; 
  scene.add(waterMesh);

  window.addEventListener('resize', onWindowResize, false);

  updateTerrainChunks();

  animate();
}

function createTerrainChunk(offsetX, offsetZ) {
  const geometry = new THREE.PlaneGeometry(terrainSize, terrainSize, terrainDetail, terrainDetail);
  const vertices = geometry.attributes.position.array;
  const colors = [];

  const colorSand = new THREE.Color(0xF4A460); 
  const colorGrass = new THREE.Color(0x556B2F); 
  const colorRock = new THREE.Color(0x696969); 
  const colorSnow = new THREE.Color(0xFFFAFA); 
  const colorWaterDeep = new THREE.Color(0x1E90FF); 

  for (let i = 0, j = 0; i < vertices.length; i += 3, j++) {
    const worldX = vertices[i] + offsetX;
    const worldZ = vertices[i + 2] + offsetZ; 

    let height = 0;
    let frequency = 0.008; 
    let amplitude = 40;   
    const persistence = 0.5; 
    const lacunarity = 2.0;  
    const octaves = 8;    

    for (let o = 0; o < octaves; o++) {
        let noiseVal = noise.noise3d(worldX * frequency, worldZ * frequency, o * 0.1);
        height += noiseVal * amplitude;
        frequency *= lacunarity;
        amplitude *= persistence;
    }

    const ridgeNoise = noise.noise3d(worldX * 0.03, worldZ * 0.03, 10.5); 
    height += (1.0 - Math.abs(ridgeNoise)) * 15; 

    height += noise.noise3d(worldX * 0.1, worldZ * 0.1, 20.1) * 2;

    vertices[i + 1] = height; 

    let color = new THREE.Color();
    const snowLine = 45;
    const rockLine = 30;
    const grassLine = waterLevel + 5; 

    if (height > snowLine) {
        color.lerpColors(colorRock, colorSnow, Math.min(1, (height - snowLine) / 15)); 
    } else if (height > rockLine) {
        color.lerpColors(colorGrass, colorRock, Math.min(1, (height - rockLine) / (snowLine - rockLine))); 
    } else if (height > grassLine) {
         color.lerpColors(colorSand, colorGrass, Math.min(1, (height - grassLine) / (rockLine - grassLine))); 
    } else if (height > waterLevel) {
        color.copy(colorSand); 
    } else {
         color.copy(colorSand);
         color.lerp(colorWaterDeep, 0.1); 
    }

    color.offsetHSL( (Math.random() - 0.5) * 0.02, (Math.random() - 0.5) * 0.05, (Math.random() - 0.5) * 0.02);

    colors.push(color.r, color.g, color.b);
  }

  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.computeVertexNormals(); 

  const material = new THREE.MeshPhongMaterial({
        vertexColors: true,
        shininess: 2, 
    });

  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(offsetX, 0, offsetZ);
  mesh.rotation.x = -Math.PI / 2; 
  return mesh;
}

function updateTerrainChunks() {
    const currentChunkX = Math.round(camera.position.x / terrainSize);
    const currentChunkZ = Math.round(camera.position.z / terrainSize);

    if (currentChunkX === lastCameraChunkX && currentChunkZ === lastCameraChunkZ) {
        return;
    }

    lastCameraChunkX = currentChunkX;
    lastCameraChunkZ = currentChunkZ;

    const requiredChunks = new Set();
    const chunksToRemove = new Set(chunks.keys()); 

    for (let x = currentChunkX - chunkViewDistance; x <= currentChunkX + chunkViewDistance; x++) {
        for (let z = currentChunkZ - chunkViewDistance; z <= currentChunkZ + chunkViewDistance; z++) {
            const key = `${x}_${z}`;
            requiredChunks.add(key);
            chunksToRemove.delete(key); 

            if (!chunks.has(key)) {
                const offsetX = x * terrainSize;
                const offsetZ = z * terrainSize;
                const newChunk = createTerrainChunk(offsetX, offsetZ);
                chunks.set(key, newChunk);
                scene.add(newChunk);
            }
        }
    }

    for (const keyToRemove of chunksToRemove) {
        const chunkToRemove = chunks.get(keyToRemove);
        if (chunkToRemove) {
            scene.remove(chunkToRemove);
            if (chunkToRemove.geometry) {
                chunkToRemove.geometry.dispose();
            }
            if (chunkToRemove.material) {
                 if (Array.isArray(chunkToRemove.material)) {
                    chunkToRemove.material.forEach(material => material.dispose());
                 } else {
                    chunkToRemove.material.dispose();
                 }
            }
            chunks.delete(keyToRemove);
        }
    }
}

function onWindowResize() {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
}

function animate() {
  requestAnimationFrame(animate);

  updateTerrainChunks();

  controls.update(); 

  renderer.render(scene, camera);
}

init();