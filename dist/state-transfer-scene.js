import * as T from './vendor/three.module.js';

export function createStateTransferScene(host, {onToggle = () => {}} = {}) {
  const events = new AbortController();
  const scene = new T.Scene();
  scene.background = new T.Color('#101f2c');
  const renderer = new T.WebGLRenderer({antialias: true});
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.outputColorSpace = T.SRGBColorSpace;
  renderer.domElement.setAttribute('aria-label', 'Установка передачи квантового состояния');
  host.append(renderer.domElement);
  const camera = new T.PerspectiveCamera(38, 1, .1, 100);
  camera.position.set(0, 9.6, 10.8);
  camera.lookAt(0, 0, 0);
  scene.add(new T.HemisphereLight(0xd6f6ff, 0x314152, 2.8));
  const light = new T.DirectionalLight(0xffffff, 3);
  light.position.set(-4, 8, 4);
  scene.add(light);
  const platform = new T.Mesh(new T.BoxGeometry(13, .2, 7.6), new T.MeshStandardMaterial({color: 0x192f3f, roughness: .8}));
  platform.position.y = -.4;
  scene.add(platform);
  const grid = new T.GridHelper(12, 24, 0x335061, 0x243d4b);
  grid.position.y = -.28;
  scene.add(grid);
  const modules = {}, interactive = [], labels = [];
  const cyan = 0x61ddd3, orange = 0xffb978;

  function label(text, x, y, z) {
    const node = document.createElement('span');
    node.className = 'qst-3d-label';
    node.textContent = text;
    host.append(node);
    const caption = {node, position: new T.Vector3(x, y, z), visible: true};
    labels.push(caption);
    return caption;
  }

  function positionLabels() {
    for (const caption of labels) {
      const projected = caption.position.clone().project(camera);
      caption.node.hidden = !caption.visible;
      caption.node.style.left = `${(projected.x + 1) * 50}%`;
      caption.node.style.top = `${(1 - projected.y) * 50}%`;
    }
  }

  function module(key, title, x, z, width, color, equipment) {
    const group = new T.Group();
    group.position.set(x, 0, z);
    const body = new T.Mesh(new T.BoxGeometry(width, .65, 1), new T.MeshStandardMaterial({color, roughness: .45, metalness: .25}));
    body.position.y = .12;
    group.add(body);
    const lamp = new T.Mesh(new T.BoxGeometry(width * .78, .035, .07), new T.MeshBasicMaterial({color: cyan}));
    lamp.position.set(0, .46, .22);
    group.add(lamp);
    const caption = label(title, x, 1, z);
    scene.add(group);
    if (equipment) {
      body.userData.equipment = equipment;
      interactive.push(body);
    }
    modules[key] = {group, lamp, caption, body};
    return group;
  }

  module('alice', 'A · Алиса', -2.4, .8, 2.3, 0x365c74);
  module('bob', 'B · Боб', 3.6, .8, 2.3, 0x36685f);
  module('reference', 'C · Эталон', -4, -2, 1.8, 0x466b69);
  module('source', 'Источник пар', .2, -2, 1.7, 0x4b6675, 'source');
  module('input', 'Источник кубита', -4.8, .8, 1.2, 0x4a5d80);
  module('bell', 'Измерение Белла', -2.4, 2.45, 1.6, 0x576279, 'bellMeasurement');
  module('x', 'X', 2.75, 2.45, .7, 0x567768, 'correctionX');
  module('z', 'Z', 4.15, 2.45, .7, 0x567768, 'correctionZ');
  const inputLabel = label('Источник → A', -4.3, .05, 1.8);
  const classicalLabel = label('Обычный канал · 2 бита', .6, .3, 1.55);
  const measurementLabel = label('Измерение X/Y/Z', -2.4, 1, 2.45);
  const correlationLabel = label('Линии — схема корреляций', 0, 2.1, -3.1);
  const lossLabel = label('Передача / регистрация не удалась', 1.2, .1, 3.2);

  function path(points, color, dashed = false) {
    const curve = new T.CatmullRomCurve3(points.map(point => new T.Vector3(...point)));
    const geometry = new T.BufferGeometry().setFromPoints(curve.getPoints(64));
    const material = dashed ? new T.LineDashedMaterial({color, dashSize: .14, gapSize: .1})
      : new T.LineBasicMaterial({color});
    const line = new T.Line(geometry, material);
    line.computeLineDistances();
    scene.add(line);
    return {line, curve};
  }
  const classical = path([[-1.2, .02, .85], [.8, .02, .85], [2.4, .02, .85]], orange, true);
  const pairAB = path([[-2.4, .45, .5], [.2, .65, -2], [3.6, .45, .5]], cyan);
  const pairCA = path([[-4, .45, -2], [-4, .8, -.7], [-2.4, .45, .5]], cyan);
  const pairCB = path([[-4, .45, -2], [.3, 1.5, -2.7], [3.6, .45, .5]], cyan, true);
  const inputPath = path([[-4.2, .02, .8], [-3.8, .02, .8], [-3.5, .02, .8]], 0x8da6cd);
  const packet = new T.Mesh(new T.BoxGeometry(.18, .18, .18), new T.MeshBasicMaterial({color: orange}));
  packet.visible = false;
  scene.add(packet);
  const raycaster = new T.Raycaster(), pointer = new T.Vector2();
  let snapshot = null, frame = null, disposed = false, running = true, animationStart = 0;
  const motion = matchMedia('(prefers-reduced-motion: reduce)');

  function resize() {
    const width = Math.max(1, host.clientWidth), height = Math.max(1, host.clientHeight);
    renderer.setSize(width, height);
    camera.aspect = width / height;
    camera.position.set(0, width < 650 ? 14 : 9.6, width < 650 ? 17 : 10.8);
    camera.lookAt(0, 0, 0);
    camera.updateProjectionMatrix();
  }
  const observer = new ResizeObserver(resize);
  observer.observe(host);
  resize();

  renderer.domElement.addEventListener('pointerup', event => {
    if (disposed) return;
    const rect = renderer.domElement.getBoundingClientRect();
    pointer.set((event.clientX - rect.left) / rect.width * 2 - 1, -(event.clientY - rect.top) / rect.height * 2 + 1);
    raycaster.setFromCamera(pointer, camera);
    const hit = raycaster.intersectObjects(interactive).find(item => item.object.parent.visible);
    if (hit && !(snapshot?.mode === 'classical' && hit.object.userData.equipment === 'bellMeasurement')) {
      onToggle(hit.object.userData.equipment);
    }
  }, {signal: events.signal});

  function render(time) {
    if (disposed || !running) return;
    const trial = snapshot?.trial;
    const age = (time - animationStart) / 1400;
    packet.visible = Boolean(trial?.messageReceived && trial.success && age < 1 && !motion.matches);
    if (packet.visible) packet.position.copy(classical.curve.getPoint(Math.max(0, age)));
    positionLabels();
    renderer.render(scene, camera);
    frame = requestAnimationFrame(render);
  }
  frame = requestAnimationFrame(render);

  return {
    update(next) {
      if (disposed) return;
      if (next.trial?.messageReceived && !snapshot?.trial?.messageReceived) animationStart = performance.now();
      snapshot = next;
      const quantum = next.mode !== 'classical', swapping = next.mode === 'swapping';
      const trial = next.trial, measured = trial && trial.phase !== 'prepared';
      const result = trial?.result;
      modules.reference.group.visible = modules.reference.caption.visible = swapping;
      modules.input.group.visible = modules.input.caption.visible = !swapping;
      inputLabel.visible = inputPath.line.visible = !swapping;
      modules.alice.caption.node.textContent = `A · Алиса · ${quantum ? '2 кубита' : '1 кубит'}`;
      for (const key of ['source', 'x', 'z']) modules[key].group.visible = modules[key].caption.visible = quantum;
      modules.bell.caption.visible = quantum;
      measurementLabel.visible = !quantum;
      measurementLabel.node.textContent = `Измерение ${next.config.basis}`;
      classicalLabel.node.textContent = `Обычный канал · ${quantum ? '2 бита' : '1 бит'}`;
      classicalLabel.visible = true;
      correlationLabel.visible = quantum;
      modules.alice.lamp.material.color.setHex(measured ? orange : cyan);
      modules.bell.lamp.material.color.setHex(measured ? orange : cyan);
      modules.bob.lamp.material.color.setHex(trial?.success === false ? 0xff7373 : result ? cyan : 0x69818c);
      for (const [key, equipment] of [['source', 'source'], ['bell', 'bellMeasurement'], ['x', 'correctionX'], ['z', 'correctionZ']]) {
        const enabled = !quantum && key === 'bell' || next.config.equipment[equipment];
        modules[key].body.material.emissive.setHex(enabled ? 0x000000 : 0x220909);
        modules[key].lamp.material.color.setHex(enabled ? cyan : 0x65535a);
      }
      for (const [key, bit] of [['x', 1], ['z', 2]]) {
        if (result?.correction & bit) modules[key].lamp.material.color.setHex(orange);
      }
      classical.line.material.color.setHex(next.config.equipment.classicalChannel ? orange : 0x635a58);
      pairAB.line.visible = quantum && !measured && next.config.equipment.source && (swapping ? next.config.qualityAB : next.config.quality) > 0;
      pairCA.line.visible = swapping && !measured && next.config.equipment.source && next.config.qualityCA > 0;
      pairCB.line.visible = swapping && Boolean(result?.success && result.fidelity > .5);
      correlationLabel.node.textContent = pairCB.line.visible ? 'C–B · свидетель запутанности F(Φ+) > 1/2' : 'Линии — схема корреляций ресурса';
      lossLabel.visible = trial?.failureReason === 'loss-or-detection-failure';
      if (trial?.failureReason === 'loss-or-detection-failure') modules.source.lamp.material.color.setHex(0xff7373);
      positionLabels();
      renderer.render(scene, camera);
    },
    pause() {
      running = false;
      cancelAnimationFrame(frame);
    },
    resume() {
      if (!disposed && !running) {
        running = true;
        frame = requestAnimationFrame(render);
      }
    },
    destroy() {
      if (disposed) return;
      disposed = true;
      cancelAnimationFrame(frame);
      observer.disconnect();
      events.abort();
      const geometries = new Set(), materials = new Set(), textures = new Set();
      scene.traverse(object => {
        if (object.geometry) geometries.add(object.geometry);
        for (const material of Array.isArray(object.material) ? object.material : [object.material]) {
          if (!material) continue;
          materials.add(material);
          if (material.map) textures.add(material.map);
        }
      });
      textures.forEach(texture => texture.dispose());
      materials.forEach(material => material.dispose());
      geometries.forEach(geometry => geometry.dispose());
      scene.clear();
      renderer.dispose();
      renderer.forceContextLoss();
      renderer.domElement.remove();
      labels.forEach(caption => caption.node.remove());
    }
  };
}
