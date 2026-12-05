import * as T from './vendor/three.module.js';

export const SCENE_VIEWS = [
  {id: 'overview', label: 'Обзор', position: [0, 9.5, 11.5], target: [0, 0, -.5], width: 13.4},
  {id: 'alice', label: 'Алиса', position: [-5, 7, 9], target: [-3, .2, .5], width: 7.8},
  {id: 'bob', label: 'Боб', position: [6, 7, 9], target: [3.1, .2, .4], width: 7.8},
  {id: 'reference', label: 'Модуль C', position: [-5, 8, 7], target: [-3.4, .3, -2.8], width: 8, swapping: true}
];

export function createStateTransferScene(host, {onToggle = () => {}} = {}) {
  const events = new AbortController();
  const scene = new T.Scene();
  scene.background = new T.Color('#141819');
  const renderer = new T.WebGLRenderer({antialias: true});
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.outputColorSpace = T.SRGBColorSpace;
  renderer.domElement.setAttribute('role', 'img');
  renderer.domElement.setAttribute('aria-label', 'Установка из модулей Алисы, Боба, источника и измерительных устройств. Переключатели оборудования доступны в разделе «Изменить установку».');
  host.append(renderer.domElement);
  const camera = new T.OrthographicCamera(-7, 7, 4, -4, .1, 100);
  scene.add(new T.HemisphereLight(0xe9efec, 0x272d2d, 2.4));
  const light = new T.DirectionalLight(0xffffff, 2);
  light.position.set(-4, 9, 6);
  scene.add(light);
  const base = new T.Mesh(new T.BoxGeometry(11.4, .08, 7), new T.MeshStandardMaterial({color: 0x1b2122, roughness: 1}));
  base.position.y = -.22;
  scene.add(base);
  const grid = new T.GridHelper(11.2, 28, 0x3b4343, 0x252d2e);
  grid.position.y = -.17;
  scene.add(grid);
  const modules = {}, labels = [], interactive = [];
  const reusablePoint = new T.Vector3();
  const raycaster = new T.Raycaster(), pointer = new T.Vector2();
  let snapshot = null, frame = null, disposed = false, paused = false, viewId = 'overview';
  let width = 1, height = 1, packetStart = -Infinity, transitionStart = -Infinity;
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const position = new T.Vector3(...SCENE_VIEWS[0].position), target = new T.Vector3(...SCENE_VIEWS[0].target);
  const fromPosition = position.clone(), fromTarget = target.clone();
  let viewWidth = SCENE_VIEWS[0].width, fromWidth = viewWidth;

  function caption(key, text, x, y, z, priority = 2) {
    const node = document.createElement('span'), leader = document.createElement('span');
    node.className = 'qst-3d-label';
    leader.className = 'qst-3d-leader';
    node.textContent = text;
    host.append(leader, node);
    const value = {key, node, leader, anchor: new T.Vector3(x, y, z), priority, visible: true};
    labels.push(value);
    return value;
  }

  function edged(geometry, material) {
    const mesh = new T.Mesh(geometry, material);
    mesh.add(new T.LineSegments(new T.EdgesGeometry(geometry, 25), new T.LineBasicMaterial({color: 0x778280, transparent: true, opacity: .65})));
    return mesh;
  }

  function module(key, title, x, z, radius, equipment, qubits = 0) {
    const group = new T.Group();
    group.position.set(x, 0, z);
    const material = new T.MeshStandardMaterial({color: 0x30393a, roughness: .75, metalness: .25});
    const body = edged(new T.CylinderGeometry(radius, radius * 1.08, .42, 48), material);
    body.position.y = .12;
    group.add(body);
    for (const y of [.4, .53]) {
      const ring = new T.Mesh(new T.TorusGeometry(radius * .78, .012, 8, 64), new T.MeshBasicMaterial({color: 0xbac7c2}));
      ring.rotation.x = Math.PI / 2;
      ring.position.y = y;
      group.add(ring);
    }
    const lamp = new T.Mesh(new T.BoxGeometry(radius, .035, .06), new T.MeshBasicMaterial({color: 0xd3e3d9}));
    lamp.position.set(0, .36, radius * .75);
    group.add(lamp);
    const dots = [];
    for (let i = 0; i < qubits; i++) {
      const qubit = new T.Mesh(new T.IcosahedronGeometry(.14, 1), new T.MeshStandardMaterial({color: 0xd7e3df, emissive: 0x26352f, roughness: .4}));
      qubit.position.set((i - (qubits - 1) / 2) * .5, .8, 0);
      group.add(qubit);
      dots.push(qubit);
    }
    if (equipment) {
      body.userData.equipment = equipment;
      interactive.push(body);
    }
    const label = caption(key, title, x, 1, z, ['alice', 'bob', 'reference'].includes(key) ? 0 : 2);
    scene.add(group);
    modules[key] = {group, material, label, lamp, dots};
  }
  module('alice', 'Алиса · A', -3.2, .3, 1, null, 2);
  module('bob', 'Боб · B', 3.2, .3, 1, null, 1);
  module('reference', 'Эталон · C', -3.5, -2.9, .8, null, 1);
  module('source', 'Источник пар', 0, -2.5, .65, 'source');
  module('bell', 'Измеритель Белла', -3.2, 2.1, .55, 'bellMeasurement');
  module('x', 'X', 2.45, 2, .38, 'correctionX');
  module('z', 'Z', 3.95, 2, .38, 'correctionZ');
  for (let i = 0; i < 3; i++) {
    const orbit = new T.Mesh(new T.TorusGeometry(.34, .008, 6, 48), new T.MeshBasicMaterial({color: 0x899c93}));
    orbit.position.y = .85;
    orbit.rotation.set(i * Math.PI / 3, i * Math.PI / 3, 0);
    modules.source.group.add(orbit);
  }

  function path(points, dashed = false) {
    const curve = new T.CatmullRomCurve3(points.map(point => new T.Vector3(...point)));
    const geometry = new T.BufferGeometry().setFromPoints(curve.getPoints(48));
    const material = dashed ? new T.LineDashedMaterial({color: 0xa0aaa6, dashSize: .09, gapSize: .1})
      : new T.LineBasicMaterial({color: 0x7f9b91});
    const line = new T.Line(geometry, material);
    line.computeLineDistances();
    scene.add(line);
    return {line, curve};
  }
  const classical = path([[-2.2, .02, .5], [0, .02, .5], [2.2, .02, .5]], true);
  const pairAB = path([[-3.2, .55, .1], [0, .75, -2.5], [3.2, .55, .1]]);
  const pairCA = path([[-3.5, .6, -2.9], [-4.5, .8, -1.2], [-3.2, .6, .1]]);
  const pairCB = path([[-3.5, .6, -2.9], [.1, 1.3, -3.2], [3.2, .6, .1]]);
  const packet = new T.Mesh(new T.BoxGeometry(.13, .13, .13), new T.MeshBasicMaterial({color: 0xffffff}));
  packet.visible = false;
  scene.add(packet);
  const legend = document.createElement('div');
  legend.className = 'qst-scene-legend';
  legend.innerHTML = '<span><i></i>Корреляции</span><span><i class="dashed"></i>Классическая связь</span>';
  host.append(legend);
  const orderedLabels = [...labels].sort((a, b) => a.priority - b.priority);

  function positionLabels() {
    const occupied = [];
    for (const label of orderedLabels) {
      reusablePoint.copy(label.anchor).project(camera);
      const x = (reusablePoint.x + 1) * width / 2, y = (1 - reusablePoint.y) * height / 2;
      const important = label.priority === 0 || viewId === label.key;
      const allowed = label.visible && (width >= 600 || important) && x > 10 && x < width - 10 && y > 25 && y < height - 30;
      label.node.hidden = label.leader.hidden = !allowed;
      if (!allowed) continue;
      const labelWidth = Math.min(150, label.node.textContent.length * 7 + 22);
      const left = Math.max(12, Math.min(width - labelWidth - 12, x - labelWidth / 2));
      let top = y - 44;
      const overlaps = candidate => occupied.some(rect => candidate.left < rect.right + 8 && candidate.right > rect.left - 8 && candidate.top < rect.bottom + 8 && candidate.bottom > rect.top - 8);
      let rect = {left, right: left + labelWidth, top, bottom: top + 25};
      for (let attempt = 0; attempt < 8 && (overlaps(rect) || top < 12); attempt++) {
        top = attempt < 4 ? y - 44 - (attempt + 1) * 34 : y + (attempt - 3) * 34;
        rect = {left, right: left + labelWidth, top, bottom: top + 25};
      }
      if (top < 12 || top > height - 60 || overlaps(rect)) {
        label.node.hidden = label.leader.hidden = true;
        continue;
      }
      occupied.push(rect);
      label.node.style.left = `${left}px`;
      label.node.style.top = `${top}px`;
      const endX = left + labelWidth / 2, endY = top + 25;
      label.leader.style.left = `${x}px`;
      label.leader.style.top = `${y}px`;
      label.leader.style.width = `${Math.hypot(endX - x, endY - y)}px`;
      label.leader.style.transform = `rotate(${Math.atan2(endY - y, endX - x)}rad)`;
    }
  }

  function paint(time = performance.now()) {
    frame = null;
    if (disposed) return;
    const view = SCENE_VIEWS.find(item => item.id === viewId);
    const progress = motion.matches || paused ? 1 : Math.min(1, (time - transitionStart) / 280);
    const eased = 1 - (1 - progress) ** 3;
    reusablePoint.fromArray(view.position);
    position.lerpVectors(fromPosition, reusablePoint, eased);
    reusablePoint.fromArray(view.target);
    target.lerpVectors(fromTarget, reusablePoint, eased);
    viewWidth = T.MathUtils.lerp(fromWidth, view.width, eased);
    const aspect = width / height, actualWidth = Math.max(viewWidth, (viewId === 'overview' ? 6.4 : 4) * aspect);
    camera.left = -actualWidth / 2;
    camera.right = actualWidth / 2;
    camera.top = actualWidth / aspect / 2;
    camera.bottom = -camera.top;
    camera.position.copy(position);
    camera.lookAt(target);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    const packetAge = (time - packetStart) / 1100;
    packet.visible = Boolean(snapshot?.trial?.messageReceived && !motion.matches && packetAge >= 0 && packetAge < 1);
    if (packet.visible) packet.position.copy(classical.curve.getPoint(packetAge));
    positionLabels();
    renderer.render(scene, camera);
    if (!paused && !motion.matches && (progress < 1 || packet.visible)) frame = requestAnimationFrame(paint);
  }

  function requestPaint() {
    if (disposed) return;
    cancelAnimationFrame(frame);
    paint();
  }
  const observer = new ResizeObserver(() => {
    width = Math.max(1, host.clientWidth);
    height = Math.max(1, host.clientHeight);
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    renderer.setSize(width, height);
    requestPaint();
  });
  observer.observe(host);
  motion.addEventListener('change', requestPaint, {signal: events.signal});
  renderer.domElement.addEventListener('pointerup', event => {
    if (disposed || !snapshot) return;
    const rect = renderer.domElement.getBoundingClientRect();
    pointer.set((event.clientX - rect.left) / rect.width * 2 - 1, -(event.clientY - rect.top) / rect.height * 2 + 1);
    raycaster.setFromCamera(pointer, camera);
    const hit = raycaster.intersectObjects(interactive, false).find(item => item.object.parent.visible);
    if (hit && !(snapshot.mode === 'classical' && hit.object.userData.equipment === 'bellMeasurement')) onToggle(hit.object.userData.equipment);
  }, {signal: events.signal});

  return {
    setView(id, {immediate = false} = {}) {
      const view = SCENE_VIEWS.find(item => item.id === id);
      if (!view || view.swapping && snapshot?.mode !== 'swapping') return;
      viewId = id;
      fromPosition.copy(position);
      fromTarget.copy(target);
      fromWidth = viewWidth;
      transitionStart = immediate ? -Infinity : performance.now();
      requestPaint();
    },
    update(next) {
      if (disposed) return;
      if (next.trial?.messageReceived && !snapshot?.trial?.messageReceived) packetStart = performance.now();
      snapshot = next;
      const quantum = next.mode !== 'classical', swapping = next.mode === 'swapping';
      const trial = next.trial, measured = trial && trial.phase !== 'prepared', result = trial?.result;
      modules.reference.group.visible = modules.reference.label.visible = swapping;
      for (const key of ['source', 'x', 'z']) modules[key].group.visible = modules[key].label.visible = quantum;
      modules.alice.dots[1].visible = quantum;
      modules.alice.label.node.textContent = `Алиса · A${quantum ? '₁ A₂' : ''}`;
      modules.bell.label.node.textContent = quantum ? 'Измерение Белла' : `Измерение ${next.config.basis}`;
      legend.firstElementChild.hidden = !quantum;
      for (const [key, equipment] of [['source', 'source'], ['bell', 'bellMeasurement'], ['x', 'correctionX'], ['z', 'correctionZ']]) {
        const enabled = !quantum && key === 'bell' || next.config.equipment[equipment];
        modules[key].lamp.material.color.setHex(enabled ? 0xc4d7cc : 0x5c6261);
        modules[key].material.color.setHex(enabled ? 0x30393a : 0x222728);
      }
      modules.alice.lamp.material.color.setHex(measured ? 0xffffff : 0x7a8c84);
      modules.bob.lamp.material.color.setHex(trial?.success === false ? 0x987b70 : result ? 0xffffff : 0x7a8c84);
      for (const [key, bit] of [['x', 1], ['z', 2]]) if (result?.correction & bit) modules[key].lamp.material.color.setHex(0xffffff);
      classical.line.material.color.setHex(next.config.equipment.classicalChannel ? 0xa0aaa6 : 0x424a48);
      pairAB.line.visible = quantum && !measured && next.config.equipment.source && (swapping ? next.config.qualityAB : next.config.quality) > 0;
      pairCA.line.visible = swapping && !measured && next.config.equipment.source && next.config.qualityCA > 0;
      pairCB.line.visible = swapping && Boolean(result?.success && result.fidelity > .5);
      requestPaint();
    },
    pause() {
      paused = true;
      cancelAnimationFrame(frame);
      frame = null;
    },
    resume() {
      paused = false;
      requestPaint();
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
      legend.remove();
      labels.forEach(label => { label.node.remove(); label.leader.remove(); });
    }
  };
}
