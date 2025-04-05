import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { Noise } from 'three/addons/math/SimplexNoise.js';

let scene, camera, renderer, controls;
let terrainMesh;
const terrainSize = 500; // Size of the terrain chunk
const terrainDetail = 64; // Number of vertices along each side

const noise = new Noise();
const waterLevel = 0.1; // Normalized height for water

function init() {
  // Scene
  scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x87CEEB, 0.0015); // Add fog for atmosphere

  // Camera
  camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);
  camera.position.set(0, 50, 100); // Elevated starting position

  // Renderer
  renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(window.devicePixelRatio);
  renderer.setClearColor(0x87CEEB); // Sky blue background
  document.body.appendChild(renderer.domElement);

  // Lights
  const ambientLight = new THREE.AmbientLight(0xffffff, 0.6);
  scene.add(ambientLight);

  const directionalLight = new THREE.DirectionalLight(0xffffff, 0.8);
  directionalLight.position.set(50, 100, 50);
  directionalLight.castShadow = true; // Enable shadows if needed later
  scene.add(directionalLight);

  // Controls
  controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.05;
  controls.screenSpacePanning = false;
  controls.minDistance = 10;
  controls.maxDistance = 500;
  controls.maxPolarAngle = Math.PI / 2 - 0.05; // Prevent looking straight down or below horizon

  // Generate Initial Terrain
  terrainMesh = createTerrainChunk(0, 0);
  scene.add(terrainMesh);

   // Add Water Plane
   const waterGeometry = new THREE.PlaneGeometry(terrainSize * 2, terrainSize * 2, 1, 1); // Large water plane
   const waterMaterial = new THREE.MeshPhongMaterial({
     color: 0x4682B4, // SteelBlue water color
     transparent: true,
     opacity: 0.8,
     shininess: 60,
     reflectivity: 0.5,
   });
   const waterMesh = new THREE.Mesh(waterGeometry, waterMaterial);
   waterMesh.rotation.x = -Math.PI / 2;
   waterMesh.position.y = waterLevel * 30 - 1; // Position water slightly below the normalized water level height
   scene.add(waterMesh);


  // Handle window resize
  window.addEventListener('resize', onWindowResize, false);

  // Start animation loop
  animate();
}

function createTerrainChunk(offsetX, offsetZ) {
  const geometry = new THREE.PlaneGeometry(terrainSize, terrainSize, terrainDetail, terrainDetail);
  const vertices = geometry.attributes.position.array;
  const colors = [];

  const colorGrass = new THREE.Color(0x556B2F); // DarkOliveGreen
  const colorRock = new THREE.Color(0x808080); // Gray
  const colorSnow = new THREE.Color(0xFFFAFA); // Snow
  const colorSand = new THREE.Color(0xF4A460); // SandyBrown

  for (let i = 0, j = 0; i < vertices.length; i += 3, j++) {
    const x = vertices[i];
    const z = vertices[i + 2];

    // Calculate noise - combine multiple layers for more detail
    const worldX = x + offsetX;
    const worldZ = z + offsetZ;

    let height = 0;
    let frequency = 0.01; // Base frequency for overall shape
    let amplitude = 30; // Base height variation
    let persistence = 0.5; // How much detail is added with each octave
    let lacunarity = 2.0; // How much frequency increases with each octave
    const octaves = 6; // Number of noise layers

    for (let o = 0; o < octaves; o++) {
        height += noise.noise(worldX * frequency, worldZ * frequency) * amplitude;
        frequency *= lacunarity;
        amplitude *= persistence;
    }

     // Introduce some sharper features (ravines/cliffs)
     const ridgeNoise = noise.noise(worldX * 0.05, worldZ * 0.05);
     if (ridgeNoise > 0.6) {
         height *= 1 + (ridgeNoise - 0.6) * 2; // Accentuate peaks
     } else if (ridgeNoise < -0.4) {
          height *= Math.max(0.1, 1 - (Math.abs(ridgeNoise) - 0.4) * 3); // Deepen valleys/ravines
     }


    vertices[i + 1] = height; // Update Y coordinate (height)

    // Color based on height
    const normalizedHeight = (height + 50) / 100; // Rough normalization (adjust based on expected height range)
    let color = new THREE.Color();

    if (normalizedHeight < waterLevel + 0.05) { // Slightly above water level
        color.copy(colorSand);
    } else if (normalizedHeight < 0.5) {
        color.lerpColors(colorSand, colorGrass, (normalizedHeight - (waterLevel + 0.05)) / (0.5 - (waterLevel + 0.05)));
    } else if (normalizedHeight < 0.8) {
        color.lerpColors(colorGrass, colorRock, (normalizedHeight - 0.5) / 0.3);
    } else {
        color.lerpColors(colorRock, colorSnow, (normalizedHeight - 0.8) / 0.2);
    }

    // Add slight random color variation within the biome
    color.offsetHSL( (Math.random() - 0.5) * 0.05, (Math.random() - 0.5) * 0.1, (Math.random() - 0.5) * 0.05);


    colors.push(color.r, color.g, color.b);
  }

  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.computeVertexNormals(); // Recalculate normals for correct lighting

   const material = new THREE.MeshPhongMaterial({
        vertexColors: true, // Use vertex colors
        // side: THREE.DoubleSide, // Render both sides if needed
        flatShading: false, // Use smooth shading
        shininess: 5,
    });


  const mesh = new THREE.Mesh(geometry, material);
  mesh.rotation.x = -Math.PI / 2; // Rotate plane to be horizontal
  mesh.position.set(offsetX, 0, offsetZ);
  return mesh;
}


function onWindowResize() {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
}

function animate() {
  requestAnimationFrame(animate);

  controls.update(); // Required if enableDamping is true

  // Simple cutscene: slowly rotate the camera
  // camera.position.applyAxisAngle(new THREE.Vector3(0, 1, 0), 0.0005); // Rotate around Y-axis
  // camera.lookAt(scene.position); // Ensure camera keeps looking at the center


  // ** Placeholder for infinite terrain logic **
  // In a real implementation, you'd check the camera's position
  // and generate/remove terrain chunks as needed.
  // For this example, we just have one chunk.

  renderer.render(scene, camera);
}

init();

import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
// Note: Three.js examples use SimplexNoise, but it's often better to use a standalone noise library
// For simplicity here, we'll stick to the examples one, but keep in mind potential licensing issues
// depending on your Three.js version source. A good alternative is 'fast-simplex-noise'.
import { SimplexNoise } from 'three/addons/math/SimplexNoise.js'; // Correct path might differ slightly based on exact three version/source

let scene, camera, renderer, controls;
let terrainMesh;
const terrainSize = 500; // Size of the terrain chunk
const terrainDetail = 64; // Number of vertices along each side

const noise = new SimplexNoise();
const waterLevel = 5; // Absolute height for water level

function init() {
  // Scene
  scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0xadd8e6, 0.0015); // Light blue fog

  // Camera
  camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 2000); // Increased far plane
  camera.position.set(0, 50, 100); // Elevated starting position

  // Renderer
  renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(window.devicePixelRatio);
  renderer.setClearColor(0x87CEEB); // Sky blue background
  document.body.appendChild(renderer.domElement);

  // Lights
  const ambientLight = new THREE.AmbientLight(0xffffff, 0.7); // Slightly brighter ambient
  scene.add(ambientLight);

  const directionalLight = new THREE.DirectionalLight(0xffffff, 0.9);
  directionalLight.position.set(100, 150, 100); // Adjust light direction
  directionalLight.castShadow = false; // Shadows can be performance intensive on large terrains
  scene.add(directionalLight);
  scene.add(directionalLight.target); // Needed if you manipulate the target later

  // Controls
  controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.05;
  controls.screenSpacePanning = false;
  controls.minDistance = 10;
  controls.maxDistance = 800; // Allow zooming further out
  controls.maxPolarAngle = Math.PI / 2 - 0.05; // Prevent looking straight down or below horizon

  // Generate Initial Terrain
  terrainMesh = createTerrainChunk(0, 0);
  scene.add(terrainMesh);

   // Add Water Plane
   const waterGeometry = new THREE.PlaneGeometry(terrainSize * 3, terrainSize * 3); // Make water larger than terrain chunk
   const waterMaterial = new THREE.MeshPhongMaterial({
     color: 0x4682B4, // SteelBlue water color
     transparent: true,
     opacity: 0.85, // Slightly more opaque
     shininess: 80, // Shinier water
     // TBD: Add normal maps or refraction for better water effect later
   });
   const waterMesh = new THREE.Mesh(waterGeometry, waterMaterial);
   waterMesh.rotation.x = -Math.PI / 2;
   waterMesh.position.y = waterLevel - 0.1; // Position water slightly below water level
   scene.add(waterMesh);


  // Handle window resize
  window.addEventListener('resize', onWindowResize, false);

  // Start animation loop
  animate();
}

function createTerrainChunk(offsetX, offsetZ) {
  const geometry = new THREE.PlaneGeometry(terrainSize, terrainSize, terrainDetail, terrainDetail);
  const vertices = geometry.attributes.position.array;
  const colors = [];

  const colorSand = new THREE.Color(0xF4A460); // SandyBrown
  const colorGrass = new THREE.Color(0x556B2F); // DarkOliveGreen
  const colorRock = new THREE.Color(0x696969); // DimGray
  const colorSnow = new THREE.Color(0xFFFAFA); // Snow
  const colorWaterDeep = new THREE.Color(0x1E90FF); // DodgerBlue (for underwater tinting, not used here yet)

  for (let i = 0, j = 0; i < vertices.length; i += 3, j++) {
    const x = vertices[i];
    const z = vertices[i + 2];

    // Calculate noise - combine multiple layers (octaves) for more detail
    const worldX = x + offsetX;
    const worldZ = z + offsetZ;

    let height = 0;
    let frequency = 0.008; // Base frequency for overall shape (lower = larger features)
    let amplitude = 40;   // Base height variation
    const persistence = 0.5; // How much detail amplitude reduces each octave
    const lacunarity = 2.0;  // How much frequency increases each octave
    const octaves = 8;    // Number of noise layers

    for (let o = 0; o < octaves; o++) {
        // Using 3D noise slightly perturbed can sometimes look more natural
        let noiseVal = noise.noise3d(worldX * frequency, worldZ * frequency, o * 0.1);
        height += noiseVal * amplitude;
        frequency *= lacunarity;
        amplitude *= persistence;
    }

     // Introduce sharper features (ravines/cliffs) using domain warping or ridged noise
     // Simple approach: amplify noise based on its own value
     const ridgeNoise = noise.noise3d(worldX * 0.03, worldZ * 0.03, 10.5); // Different frequency for ridges
     height += (1.0 - Math.abs(ridgeNoise)) * 15; // Create ridges/valleys

     // Another pass for smaller details / bumpiness
     height += noise.noise3d(worldX * 0.1, worldZ * 0.1, 20.1) * 2;


    vertices[i + 1] = height; // Update Y coordinate (height)

    // --- Color based on height ---
    let color = new THREE.Color();
    const snowLine = 45;
    const rockLine = 30;
    const grassLine = waterLevel + 5; // Start grass a bit above water

    if (height > snowLine) {
        color.lerpColors(colorRock, colorSnow, Math.min(1, (height - snowLine) / 15)); // Transition rock -> snow
    } else if (height > rockLine) {
        color.lerpColors(colorGrass, colorRock, Math.min(1, (height - rockLine) / (snowLine - rockLine))); // Transition grass -> rock
    } else if (height > grassLine) {
         color.lerpColors(colorSand, colorGrass, Math.min(1, (height - grassLine) / (rockLine - grassLine))); // Transition sand -> grass
    } else if (height > waterLevel) {
        color.copy(colorSand); // Sand just above water
    } else {
        // Below water level - could tint blue, but water plane covers it
        // For now, just use sand color as the base below water.
         color.copy(colorSand);
        // Could lerp to colorWaterDeep based on depth: color.lerp(colorWaterDeep, Math.min(1, (waterLevel - height) / 20));
    }

    // Add slight random color variation within the biome - subtle!
    color.offsetHSL( (Math.random() - 0.5) * 0.02, (Math.random() - 0.5) * 0.05, (Math.random() - 0.5) * 0.02);

    colors.push(color.r, color.g, color.b);
  }

  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.computeVertexNormals(); // Recalculate normals for correct lighting

   const material = new THREE.MeshPhongMaterial({
        vertexColors: true,
        shininess: 2, // Terrain shouldn't be too shiny
        // wireframe: true // Useful for debugging
    });


  const mesh = new THREE.Mesh(geometry, material);
  mesh.rotation.x = -Math.PI / 2; // Rotate plane to be horizontal
  mesh.position.set(offsetX, 0, offsetZ);
  return mesh;
}


function onWindowResize() {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
}

let time = 0;
const cutsceneDuration = 20; // seconds for one loop
const cutsceneRadius = 150;
const cutsceneHeight = 60;

function animate() {
  requestAnimationFrame(animate);

  const delta = clock.getDelta(); // Use Three.js clock for smooth animation
  time += delta;

  controls.update(); // Required if enableDamping is true

  // Simple Cutscene: Slow circular pan around the center + slight up/down motion
  const angle = (time / cutsceneDuration) * Math.PI * 2;
  const camX = Math.cos(angle) * cutsceneRadius;
  const camZ = Math.sin(angle) * cutsceneRadius;
  const camY = cutsceneHeight + Math.sin(angle * 2) * 10; // Gentle up/down bobbing

  // Uncomment below to enable automatic cutscene movement
  // camera.position.set(camX, camY, camZ);
  // camera.lookAt(scene.position); // Ensure camera keeps looking at the center

  // ** Placeholder for infinite terrain logic **
  // Check camera position relative to terrainMesh bounds.
  // If camera moves near an edge, generate a new chunk in that direction
  // and potentially remove chunks far behind the camera.

  renderer.render(scene, camera);
}

// Need a clock for delta time in animation
const clock = new THREE.Clock();

init();


