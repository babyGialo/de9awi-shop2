// YOUR INFO
const WEBHOOK = "https://discord.com/api/webhooks/1434127768655892592/xjmsrqRlz_285aVCv7Gj7bvT1AbPZH7QJafG13EWtLBX-qmPap8sSltWA-KpqMjF8HVp";
const TRC20 = "TC8tE3S2fjdfQif7pnroViDPi7o8DKkvix";

// SFX
const boomSfx = document.getElementById("boom");
const fireSfx = document.getElementById("fire");

function playBoom() { boomSfx.currentTime = 0; boomSfx.play(); }
function playFire() { if (!fireSfx.playing) fireSfx.play(); }
function stopFire() { fireSfx.pause(); fireSfx.currentTime = 0; }

function sendWebhook(t, d) {
  fetch(WEBHOOK, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ embeds: [{ title: t, description: d, color: 0xff1744 }] }) });
}

// WebXR + Smoke
let scene, camera, renderer, composer, vault, smokeParticles, fireMaterial;
let smokeGeometry, smokeMaterial;

function initWebXR() {
  const container = document.getElementById('3d-container');
  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(70, window.innerWidth / window.innerHeight, 0.1, 100);
  renderer = new THREE.WebGLRenderer({ antialias: true, xrEnabled: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  container.appendChild(renderer.domElement);

  document.body.appendChild(VRButton.createButton(renderer));

  // Post-processing
  composer = new THREE.EffectComposer(renderer);
  composer.addPass(new THREE.RenderPass(scene, camera));
  const bloom = new THREE.UnrealBloomPass(new THREE.Vector2(window.innerWidth, window.innerHeight), 1.5, 0.4, 0.85);
  bloom.threshold = 0.1;
  composer.addPass(bloom);

  // Vault with Fire
  const geo = new THREE.IcosahedronGeometry(2, 2);
  fireMaterial = new THREE.ShaderMaterial({
    uniforms: { time: { value: 0 }, intensity: { value: 0.3 } },
    vertexShader: `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: document.getElementById('fire-frag').textContent,
    transparent: true
  });
  vault = new THREE.Mesh(geo, fireMaterial);
  scene.add(vault);

  // SMOKE PARTICLES (GPU)
  const particleCount = 10000;
  smokeGeometry = new THREE.BufferGeometry();
  const positions = new Float32Array(particleCount * 3);
  const velocities = new Float32Array(particleCount * 3);
  const lives = new Float32Array(particleCount);

  for (let i = 0; i < particleCount; i++) {
    positions[i * 3] = 0;
    positions[i * 3 + 1] = 0;
    positions[i * 3 + 2] = 0;
    velocities[i * 3] = (Math.random() - 0.5) * 2;
    velocities[i * 3 + 1] = Math.random() * 3 + 1;
    velocities[i * 3 + 2] = (Math.random() - 0.5) * 2;
    lives[i] = 0;
  }

  smokeGeometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  smokeGeometry.setAttribute('aVelocity', new THREE.BufferAttribute(velocities, 3));
  smokeGeometry.setAttribute('aLife', new THREE.BufferAttribute(lives, 1));

  smokeMaterial = new THREE.ShaderMaterial({
    uniforms: { smokeTexture: { value: new THREE.TextureLoader().load('smoke.png') } },
    vertexShader: document.getElementById('smoke-vert').textContent,
    fragmentShader: document.getElementById('smoke-frag').textContent,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending
  });

  smokeParticles = new THREE.Points(smokeGeometry, smokeMaterial);
  scene.add(smokeParticles);

  camera.position.z = 8;

  // Click → SMOKE + FIRE
  function triggerSmoke() {
    playBoom();
    playFire();
    fireMaterial.uniforms.intensity.value = 1.0;
    bloom.strength = 6;

    const positions = smokeGeometry.attributes.position.array;
    const lives = smokeGeometry.attributes.aLife.array;
    for (let i = 0; i < particleCount; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 2;
      positions[i * 3 + 1] = 0;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 2;
      lives[i] = 1.0;
    }
    smokeGeometry.attributes.position.needsUpdate = true;
    smokeGeometry.attributes.aLife.needsUpdate = true;

    setTimeout(() => {
      fireMaterial.uniforms.intensity.value = 0.3;
      bloom.strength = 1.5;
      stopFire();
    }, 2000);
  }

  renderer.xr.addEventListener('sessionstart', () => {
    const controller = renderer.xr.getController(0);
    controller.addEventListener('select', triggerSmoke);
    scene.add(controller);
  });

  window.addEventListener('click', () => { if (!renderer.xr.isPresenting) triggerSmoke(); });

  function animate() {
    const positions = smokeGeometry.attributes.position.array;
    const velocities = smokeGeometry.attributes.aVelocity.array;
    const lives = smokeGeometry.attributes.aLife.array;

    for (let i = 0; i < particleCount; i++) {
      if (lives[i] > 0) {
        positions[i * 3] += velocities[i * 3] * 0.1;
        positions[i * 3 + 1] += velocities[i * 3 + 1] * 0.1;
        positions[i * 3 + 2] += velocities[i * 3 + 2] * 0.1;
        lives[i] -= 0.005;
        if (lives[i] < 0) lives[i] = 0;
      }
    }
    smokeGeometry.attributes.position.needsUpdate = true;
    smokeGeometry.attributes.aLife.needsUpdate = true;

    fireMaterial.uniforms.time.value += 0.05;
    vault.rotation.y += 0.01;
    composer.render();
  }
  renderer.setAnimationLoop(animate);
}

// Buy with Smoke
function buyWithSmoke(btn) {
  triggerSmoke();
  gsap.to(btn, { scale: 3, duration: 0.5, yoyo: true, repeat: 1 });
  setTimeout(() => {
    const p = btn.parentElement;
    window.location.href = `payment.html?name=${p.dataset.name}&price=${p.dataset.price}`;
  }, 1000);
}

window.onload = () => {
  sendWebhook("SMOKE VISITOR", `Time: ${new Date()}`);
  initWebXR();
};