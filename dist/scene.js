import {studioLights, cylinder, graphite, ring, beam} from './scene-craft.js';
import {scenePalette} from './scene-palette.js';
import * as T from "./vendor/three.module.js";
export function createScene(host) {
  const events = new AbortController();
  let disposed = false,
    paused = false;
  const scene = new T.Scene(),
    renderer = new T.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.setClearColor(0xffffff, 0);
  renderer.outputColorSpace = T.SRGBColorSpace;
  renderer.toneMapping = T.ACESFilmicToneMapping;
  host.prepend(renderer.domElement);
  const camera = new T.OrthographicCamera(-4, 4, 2.5, -2.5, 0.1, 100);
  studioLights(scene);
  const world = new T.Group();
  scene.add(world);
  const spheres = [],
    vectors = [],
    markers = [],
    places = [-2.15, 0, 2.15],
    colors = [scenePalette.signal, scenePalette.active, scenePalette.correlation];
  for (let n = 0; n < 3; n++) {
    const color = colors[n],
      g = new T.Group();
    g.position.set(places[n], 0.8, 0);
    world.add(g);
    const shell = new T.Mesh(
      new T.SphereGeometry(0.77, 48, 32),
      new T.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: 0.09,
        depthWrite: true,
        toneMapped: false,
      }),
    );
    g.add(shell);
    const lineMat = new T.LineBasicMaterial({
      color,
      transparent: true,
      opacity: .28,
      toneMapped: false,
    });
    for (let k = -1; k <= 1; k++) {
      const y = k * 0.36,
        r = Math.sqrt(0.775 ** 2 - y * y),
        pts = [];
      for (let j = 0; j <= 96; j++) {
        const a = (j / 96) * Math.PI * 2;
        pts.push(new T.Vector3(r * Math.cos(a), y, r * Math.sin(a)));
      }
      g.add(new T.Line(new T.BufferGeometry().setFromPoints(pts), lineMat));
    }
    for (let k = 0; k < 3; k++) {
      const pts = [];
      for (let j = 0; j <= 96; j++) {
        const a = (j / 96) * Math.PI * 2,
          b = (k * Math.PI) / 3;
        pts.push(
          new T.Vector3(
            0.775 * Math.sin(a) * Math.cos(b),
            0.775 * Math.cos(a),
            0.775 * Math.sin(a) * Math.sin(b),
          ),
        );
      }
      g.add(new T.Line(new T.BufferGeometry().setFromPoints(pts), lineMat));
    }
    const arrow = new T.ArrowHelper(
      new T.Vector3(0, 1, 0),
      new T.Vector3(),
      0.73,
      color,
      0.18,
      0.1,
    );
    arrow.line.material.toneMapped = false;
    arrow.cone.material.toneMapped = false;
    arrow.line.material.depthTest = false;
    arrow.cone.material.depthTest = false;
    arrow.line.renderOrder = 2;
    arrow.cone.renderOrder = 2;
    g.add(arrow);
    vectors.push(arrow);
    const marker = new T.Mesh(
      new T.SphereGeometry(0.045, 20, 20),
      new T.MeshBasicMaterial({ color, toneMapped: false, depthTest: false }),
    );
    g.add(marker);
    markers.push(marker);
    const pedestal = new T.Mesh(cylinder(.69, .74, .12), graphite());
    pedestal.position.y = -.94;
    g.add(pedestal, ring(.55, -.87, scenePalette.rim, .5));
    const lower = new T.Mesh(cylinder(.76, .78, .09), graphite(scenePalette.platform));
    lower.position.y = -1.04;
    g.add(lower);
    spheres.push(g);
  }
  const link = beam([
    new T.Vector3(0, 1.6, 0),
    new T.Vector3(.3, 1.9, 0),
    new T.Vector3(1.85, 1.9, 0),
    new T.Vector3(2.15, 1.6, 0),
  ], scenePalette.correlation, .008);
  world.add(link);
  const classical = new T.Line(
    new T.BufferGeometry().setFromPoints([
      new T.Vector3(-1.15, -0.35, 0),
      new T.Vector3(1.65, -0.35, 0),
    ]),
    new T.LineDashedMaterial({
      color: scenePalette.active,
      dashSize: 0.12,
      gapSize: 0.08,
      transparent: true,
      opacity: 0.5,
      toneMapped: false,
    }),
  );
  classical.computeLineDistances();
  classical.visible = false;
  world.add(classical);
  const packet = new T.Mesh(
    new T.SphereGeometry(0.06, 16, 16),
    new T.MeshBasicMaterial({ color: scenePalette.active, toneMapped: false }),
  );
  packet.visible = false;
  world.add(packet);
  let unprepared = false,
    packetProgress = null,
    dragging = false,
    lastX = 0,
    lastY = 0,
    yaw = 0,
    pitch = 0,
    raf,
    targetValues = [
      [0, 0, 1],
      [0, 0, 0],
      [0, 0, 0],
    ],
    values = targetValues.map((v) => [...v]);
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
  renderer.domElement.addEventListener(
    "pointerdown",
    (e) => {
      dragging = true;
      lastX = e.clientX;
      lastY = e.clientY;
      renderer.domElement.setPointerCapture(e.pointerId);
    },
    { signal: events.signal },
  );
  renderer.domElement.addEventListener(
    "pointermove",
    (e) => {
      if (!dragging) return;
      yaw = Math.max(-0.6, Math.min(0.6, yaw + (e.clientX - lastX) * 0.004));
      pitch = Math.max(
        -0.2,
        Math.min(0.35, pitch + (e.clientY - lastY) * 0.003),
      );
      lastX = e.clientX;
      lastY = e.clientY;
      world.rotation.set(pitch, yaw, 0);
    },
    { signal: events.signal },
  );
  renderer.domElement.addEventListener("pointerup", () => (dragging = false), {
    signal: events.signal,
  });
  renderer.domElement.addEventListener(
    "pointercancel",
    () => (dragging = false),
    { signal: events.signal },
  );
  const resize = () => {
    if (disposed || paused) return;
    const w = Math.max(1, host.clientWidth),
      h = Math.max(1, host.clientHeight);
    renderer.setSize(w, h);
    const aspect = w / h,
      viewWidth = Math.max(6.7, 3.45 * aspect),
      viewHeight = viewWidth / aspect;
    camera.left = -viewWidth / 2;
    camera.right = viewWidth / 2;
    camera.top = viewHeight / 2;
    camera.bottom = -viewHeight / 2;
    camera.position.set(0, 0.95, 12);
    camera.lookAt(0, 0.95, 0);
    camera.updateProjectionMatrix();
  };
  const observer = new ResizeObserver(resize);
  observer.observe(host);
  resize();
  function render(t) {
    if (disposed || paused) return;
    world.updateMatrixWorld();
    camera.updateMatrixWorld();
    const positions = spheres.map(
      (g) => (g.getWorldPosition(new T.Vector3()).project(camera).x + 1) * 50,
    );
    host.parentElement
      .querySelectorAll(".qubit-labels>div")
      .forEach((el, n) => (el.style.left = positions[n] + "%"));
    const alice = host.querySelector(".alice"),
      bob = host.querySelector(".bob");
    alice.style.left =
      (unprepared ? positions[0] : (positions[0] + positions[1]) / 2) + "%";
    bob.style.left = positions[2] + "%";
    for (let n = 0; n < 3; n++) {
      for (let i = 0; i < 3; i++)
        values[n][i] +=
          (targetValues[n][i] - values[n][i]) * (reducedMotion ? 1 : 0.13);
      const b = values[n],
        v = new T.Vector3(b[0], b[2], -b[1]),
        len = v.length();
      vectors[n].visible = len > 0.015;
      if (len > 0.015) {
        vectors[n].setDirection(v.normalize());
        vectors[n].setLength(
          Math.max(0.025, len * 0.73),
          Math.min(0.18, len * 0.25),
          Math.min(0.1, len * 0.13),
        );
      }
      markers[n].visible = len < 0.99;
      markers[n].position.set(b[0] * 0.73, b[2] * 0.73, -b[1] * 0.73);
    }
    if (packet.visible)
      packet.position.set(
        -1.15 + 2.8 * (packetProgress ?? (t % 1700) / 1700),
        -0.35,
        0,
      );
    renderer.render(scene, camera);
    raf = requestAnimationFrame(render);
  }
  raf = requestAnimationFrame(render);
  return {
    update(newValues, s, options = {}) {
      targetValues = newValues;
      unprepared = !!options.unprepared;
      for (let n = 0; n < 3; n++) {
        spheres[n].visible = !(options.unprepared && n > 0);
        spheres[n].children[0].material.opacity =
          n === 0 && s > 2 ? 0.045 : 0.09;
      }
      link.visible = s < 3 && !options.unprepared;
      classical.visible = s === 4;
      packet.visible = s === 4 && !reducedMotion;
      packetProgress = options.packetProgress ?? null;
    },
    reset() {
      yaw = 0;
      pitch = 0;
      world.rotation.set(0, 0, 0);
    },
    pause() {
      if (disposed) return;
      paused = true;
      dragging = false;
      cancelAnimationFrame(raf);
    },
    resume() {
      if (disposed || !paused) return;
      paused = false;
      resize();
      raf = requestAnimationFrame(render);
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      cancelAnimationFrame(raf);
      observer.disconnect();
      events.abort();
      const geometries = new Set(),
        materials = new Set();
      scene.traverse((node) => {
        if (node.geometry) geometries.add(node.geometry);
        if (node.material)
          for (const m of Array.isArray(node.material)
            ? node.material
            : [node.material])
            materials.add(m);
      });
      for (const g of geometries) g.dispose();
      for (const m of materials) m.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      renderer.domElement.remove();
    },
  };
}
