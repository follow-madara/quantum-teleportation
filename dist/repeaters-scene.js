import {studioLights, studioFloor, graphite, cylinder, ring, beam} from './scene-craft.js';
import {scenePalette} from './scene-palette.js';
import * as T from './vendor/three.module.js';
import {memoryCells, routeEdges, segmentEdges, siteTitle} from './repeaters-view.js';

export const REPEATER_VIEWS = Object.freeze([
  {id: 'overview', label: 'Обзор'}, {id: 'cityA', label: 'Город A'}, {id: 'cityB', label: 'Город B'}
]);

export function createRepeatersScene(host, {onSelect = () => {}} = {}) {
  const lifecycle = new AbortController(), scene = new T.Scene();
  scene.background = new T.Color(scenePalette.background);
  const renderer = new T.WebGLRenderer({antialias: true});
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.outputColorSpace = T.SRGBColorSpace;
  renderer.domElement.setAttribute('role', 'img');
  renderer.domElement.setAttribute('aria-label', 'Изометрическая карта квантовой сети. Выбор площадок и линий доступен также в разделах трассы и оборудования.');
  host.append(renderer.domElement);
  const camera = new T.OrthographicCamera(-8, 8, 5, -5, .1, 100);
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const raycaster = new T.Raycaster(), pointer = new T.Vector2();
  const nodes = new Map(), edges = new Map(), labels = [], interactive = [], pulses = new Map();
  let root = new T.Group(), snapshot = null, presentation = {}, levelId = '', viewId = 'overview';
  let frame = null, disposed = false, paused = false, width = 1, height = 1, span = 14, overviewHeight = 7.8;
  let packet = null, classical = null, finalLink = null, curve = null, packetStart = -Infinity;
  let transitionStart = -Infinity, currentSpan = span, fromSpan = span;
  const position = new T.Vector3(10, 12, 14), target = new T.Vector3();
  const fromPosition = position.clone(), fromTarget = target.clone();
  scene.add(root);
  studioLights(scene);

  function disposeGroup(group) {
    const geometries = new Set(), materials = new Set(), textures = new Set();
    group.traverse(object => {
      if (object.geometry) geometries.add(object.geometry);
      for (const material of Array.isArray(object.material) ? object.material : [object.material]) {
        if (!material) continue;
        materials.add(material);
        for (const value of Object.values(material)) if (value?.isTexture) textures.add(value);
      }
    });
    textures.forEach(value => value.dispose());
    materials.forEach(value => value.dispose());
    geometries.forEach(value => value.dispose());
    group.clear();
  }
  function material(color = scenePalette.body) {
    return graphite(color);
  }
  function edged(geometry, color = scenePalette.body) {
    const mesh = new T.Mesh(geometry, material(color));
    mesh.add(new T.LineSegments(new T.EdgesGeometry(geometry, 25), new T.LineBasicMaterial({color: scenePalette.outline, transparent: true, opacity: scenePalette.outlineOpacity})));
    return mesh;
  }
  function line(points, color, dashed = false) {
    const geometry = new T.BufferGeometry().setFromPoints(points);
    const appearance = dashed ? new T.LineDashedMaterial({color, dashSize: .12, gapSize: .12}) : new T.LineBasicMaterial({color});
    const value = new T.Line(geometry, appearance);
    value.computeLineDistances();
    return value;
  }
  function label(id, text, point, important = false) {
    const node = document.createElement('span'), leader = document.createElement('span');
    node.className = 'qst-3d-label'; leader.className = 'qst-3d-leader'; node.textContent = text;
    host.append(leader, node);
    labels.push({id, node, leader, point, important});
  }
  function removeLabels() {
    labels.forEach(value => { value.node.remove(); value.leader.remove(); }); labels.length = 0;
  }
  function equipment(node, type) {
    if (node.equipmentType === type) return;
    if (node.equipment) { node.group.remove(node.equipment); disposeGroup(node.equipment); }
    const group = new T.Group();
    if (type) {
      const optical = type === 'optical', advanced = type === 'advanced';
      const body = edged(cylinder(optical ? .18 : .26, .3, advanced ? .75 : .4, optical ? 8 : 12));
      body.position.y = advanced ? .7 : .52;
      group.add(body);
      const socket = new T.Mesh(cylinder(.36, .38, .1), graphite(scenePalette.platform));
      socket.position.y = .28;
      group.add(socket, ring(.27, advanced ? 1.06 : .73, scenePalette.active));
      const lens = new T.Mesh(new T.CylinderGeometry(.12, .12, .035, 24),
        new T.MeshStandardMaterial({color: scenePalette.active, emissive: scenePalette.active,
          emissiveIntensity: .4, roughness: .3, metalness: .25}));
      lens.position.y = advanced ? 1.1 : .75;
      group.add(lens);
      const band = new T.Mesh(new T.TorusGeometry(.33, .015, 6, 32), new T.MeshBasicMaterial({color: scenePalette.ring}));
      band.rotation.x = Math.PI / 2; band.position.y = advanced ? 1.13 : .8; group.add(band);
      if (advanced) {
        const top = edged(new T.CylinderGeometry(.12, .2, .2, 6), 0x56595b);
        top.position.y = 1.2; group.add(top);
      }
    }
    node.equipmentType = type; node.equipment = group; node.group.add(group);
  }
  function build(next) {
    disposeGroup(root); scene.remove(root); root = new T.Group(); scene.add(root);
    removeLabels(); nodes.clear(); edges.clear(); interactive.length = 0; pulses.clear();
    packetStart = -Infinity; viewId = 'overview'; levelId = next.level.id;
    const xs = next.level.nodes.map(node => node.x), zs = next.level.nodes.map(node => node.y);
    const centerX = (Math.max(...xs) + Math.min(...xs)) / 2, centerZ = (Math.max(...zs) + Math.min(...zs)) / 2;
    const mapWidth = (Math.max(...xs) - Math.min(...xs)) * 1.9 + 4;
    const mapDepth = (Math.max(...zs) - Math.min(...zs)) * 2.2 + 5;
    span = mapWidth * .85 + mapDepth * .65 + 1;
    overviewHeight = Math.max(7.8, mapWidth * .35 + mapDepth * .5 + 1.4);
    root.add(studioFloor(mapWidth + 6, mapDepth + 6));
    for (let layer = 0; layer < 3; layer++) {
      const base = edged(new T.BoxGeometry(mapWidth + layer * .12, .12, mapDepth + layer * .12), scenePalette.platform);
      base.position.y = -.2 - layer * .14;
      root.add(base);
    }
    const marks = [];
    for (let i = 0; i <= 12; i++) {
      const x = -mapWidth / 2 + mapWidth * i / 12;
      marks.push(new T.Vector3(x, -.13, -mapDepth / 2 + .12),
        new T.Vector3(x, -.13, -mapDepth / 2 + .32));
      marks.push(new T.Vector3(x, -.13, mapDepth / 2 - .12),
        new T.Vector3(x, -.13, mapDepth / 2 - .32));
    }
    root.add(new T.LineSegments(new T.BufferGeometry().setFromPoints(marks),
      new T.LineBasicMaterial({color: scenePalette.outline, transparent: true, opacity: .14})));
    for (const item of next.level.nodes) {
      const point = new T.Vector3((item.x - centerX) * 1.9, .08, (item.y - centerZ) * 2.2);
      const group = new T.Group(); group.position.copy(point); root.add(group);
      const body = edged(cylinder(item.kind === 'city' ? .72 : .48, item.kind === 'city' ? .8 : .53, .22, 6), scenePalette.body);
      body.userData.selection = {kind: 'site', id: item.id}; group.add(body); interactive.push(body);
      const hit = new T.Mesh(new T.BoxGeometry(1.1, 1.8, 1.1), new T.MeshBasicMaterial({transparent: true, opacity: 0, depthWrite: false}));
      hit.position.y = .7; hit.userData.selection = {kind: 'site', id: item.id}; group.add(hit); interactive.push(hit);
      group.add(ring(item.kind === 'city' ? .86 : .59, .05, scenePalette.outline, .4));
      const selectionRing = ring(item.kind === 'city' ? .96 : .68, .09, scenePalette.signal);
      selectionRing.visible = false;
      group.add(selectionRing);
      const lower = new T.Mesh(cylinder(item.kind === 'city' ? .86 : .58,
        item.kind === 'city' ? .88 : .6, .1, 6), graphite(scenePalette.platform));
      lower.position.y = -.12;
      group.add(lower);
      const cells = [];
      if (item.kind === 'city') {
        for (const [x, z, h] of [[-.3, -.12, .65], [.12, -.22, 1.05], [.3, .13, .55], [-.18, .25, .4]]) {
          const building = edged(new T.BoxGeometry(.24, h, .26), 0x3a3d3f);
          building.position.set(x, h / 2 + .15, z); group.add(building);
          const roof = new T.Mesh(new T.BoxGeometry(.27, .025, .29), graphite(scenePalette.bodyDisabled));
          roof.position.set(x, h + .17, z);
          group.add(roof);
          const windows = line([new T.Vector3(x - .1, h * .7 + .15, z + .135),
            new T.Vector3(x + .1, h * .7 + .15, z + .135)], scenePalette.ring);
          group.add(windows);
          building.userData.selection = body.userData.selection; interactive.push(building);
        }
      }
      for (let i = 0; i < 4; i++) {
        const cell = edged(new T.BoxGeometry(.14, .09, .16), scenePalette.body);
        cell.position.set((i - 1.5) * .19, .2, .37); group.add(cell); cells.push(cell);
      }
      const purifier = new T.Mesh(new T.TorusGeometry(.38, .025, 6, 32), new T.MeshBasicMaterial({color: scenePalette.success}));
      purifier.rotation.x = Math.PI / 2; purifier.position.y = .34; purifier.visible = false; group.add(purifier);
      nodes.set(item.id, {group, point, body, cells, purifier, selectionRing, equipment: null, equipmentType: null, item});
      label(item.id, siteTitle(next.level, item.id), point.clone().add(new T.Vector3(0, item.kind === 'city' ? 1.4 : 1.2, 0)), item.kind === 'city');
    }
    for (const edge of next.level.edges) {
      const a = nodes.get(edge.from).point.clone(), b = nodes.get(edge.to).point.clone();
      a.y = b.y = .25;
      const available = line([a, b], scenePalette.idle, true); root.add(available);
      const routePoints = [a.clone().setY(.29), a.clone().lerp(b, .5).setY(edge.terrain === 'plain' ? .32 : .48), b.clone().setY(.29)];
      const fiber = beam(routePoints, scenePalette.correlation, .012); root.add(fiber);
      const offset = new T.Vector3().subVectors(b, a).normalize().cross(new T.Vector3(0, 1, 0)).multiplyScalar(.075);
      const second = beam(routePoints.map(point => point.clone().add(offset)), scenePalette.success, .012); root.add(second);
      const hit = new T.Mesh(new T.TubeGeometry(new T.LineCurve3(a, b), 1, .17, 6, false), new T.MeshBasicMaterial({transparent: true, opacity: 0, depthWrite: false}));
      hit.userData.selection = {kind: 'edge', id: edge.id}; root.add(hit); interactive.push(hit);
      edges.set(edge.id, {available, fiber, second});
      const middle = a.clone().lerp(b, .5);
      if (edge.terrain === 'mountain') {
        for (let i = 0; i < 3; i++) {
          const radius = .7 + i * .12, tall = 1.1 + i * .25;
          const center = new T.Vector3(middle.x + (i - 1) * .7, 0, middle.z - .95 - i * .3);
          for (let tier = 0; tier < 3; tier++) {
            const terrace = edged(new T.CylinderGeometry(radius * (1.18 - tier * .15),
              radius * (1.25 - tier * .15), .12, 7), scenePalette.platform);
            terrace.position.copy(center).setY(-.05 + tier * .1);
            root.add(terrace);
          }
          const mountain = new T.Mesh(new T.ConeGeometry(radius, tall, 7),
            new T.MeshStandardMaterial({color: 0x343638, roughness: .9, metalness: .1, flatShading: true}));
          mountain.position.copy(center).setY(tall / 2 + .17);
          mountain.rotation.y = i * .8;
          root.add(mountain);
          for (const fraction of [.2, .4, .6]) {
            const points = Array.from({length: 8}, (_, n) => {
              const angle = n / 7 * Math.PI * 2 + i * .8;
              return center.clone().add(new T.Vector3(Math.sin(angle) * radius * (1 - fraction),
                .17 + tall * fraction, Math.cos(angle) * radius * (1 - fraction)));
            });
            const contour = line(points, scenePalette.ring);
            contour.material.transparent = true;
            contour.material.opacity = .14;
            root.add(contour);
          }
        }
        label(`terrain-${edge.id}`, 'Горный хребет', middle.clone().add(new T.Vector3(0, 1.9, -1.3)));
      }
    }
    const riverEdge = next.level.edges.find(edge => edge.terrain === 'river');
    if (riverEdge) {
      const riverX = nodes.get(riverEdge.from).point.x + .8;
      const points = Array.from({length: 25}, (_, i) => new T.Vector3(riverX + Math.sin(i * .35) * .25, -.07, -mapDepth / 2 + i / 24 * mapDepth));
      const riverCurve = new T.CatmullRomCurve3(points);
      const bank = new T.Mesh(new T.TubeGeometry(riverCurve, 64, .32, 8, false), graphite(0x191b1d));
      root.add(bank);
      const river = new T.Mesh(new T.TubeGeometry(riverCurve, 64, .23, 8, false),
        new T.MeshStandardMaterial({color: 0x41494b, roughness: .22, metalness: .55, transparent: true, opacity: .74}));
      river.scale.y = .23;
      river.position.y = -.015;
      root.add(river);
      root.add(line(points.map(p => p.clone().add(new T.Vector3(.2, .03, 0))), 0x838d90));
      label('river', 'Река', new T.Vector3(riverX, .2, -mapDepth / 2 + .3));
    }
    const a = nodes.get(next.level.endpoints[0]).point.clone(), b = nodes.get(next.level.endpoints[1]).point.clone();
    const arc = new T.QuadraticBezierCurve3(a.clone().setY(1.4), a.clone().lerp(b, .5).setY(3.4), b.clone().setY(1.4));
    finalLink = beam(arc.getPoints(48), scenePalette.success, .014); root.add(finalLink);
    classical = new T.Group(); root.add(classical);
    packet = new T.Mesh(new T.BoxGeometry(.15, .15, .15), new T.MeshBasicMaterial({color: scenePalette.signal})); root.add(packet);
    currentSpan = fromSpan = span; transitionStart = -Infinity;
  }
  function positionLabels() {
    const occupied = [];
    const selectedId = presentation.selection?.kind === 'site' ? presentation.selection.id : null;
    const priority = label => label.id === selectedId ? 2 : Number(label.important);
    for (const value of [...labels].sort((a, b) => priority(b) - priority(a))) {
      const selected = value.id === selectedId;
      value.node.dataset.active = String(selected);
      value.leader.dataset.active = String(selected);
      const projected = value.point.clone().project(camera);
      const x = (projected.x + 1) * width / 2, y = (1 - projected.y) * height / 2;
      value.node.hidden = value.leader.hidden = true;
      if (projected.z < -1 || projected.z > 1 || x < 5 || x > width - 5
        || width < 550 && !value.important && !selected) continue;
      value.node.hidden = false;
      const w = value.node.offsetWidth, h = value.node.offsetHeight;
      value.node.hidden = true;
      const left = Math.max(8, Math.min(width - w - 8, x - w / 2));
      for (const offset of [-27, -58, 12, 43]) {
        const top = y + offset, rect = {left, right: left + w, top, bottom: top + h};
        if (top < 8 || top > height - 30 || occupied.some(r => rect.left < r.right + 6 && rect.right > r.left - 6 && rect.top < r.bottom + 5 && rect.bottom > r.top - 5)) continue;
        occupied.push(rect); value.node.hidden = value.leader.hidden = false;
        value.node.style.left = `${left}px`; value.node.style.top = `${top}px`;
        const dx = left + w / 2 - x, dy = top + (offset < 0 ? h : 0) - y;
        value.leader.style.cssText = `left:${x}px;top:${y}px;width:${Math.hypot(dx, dy)}px;transform:rotate(${Math.atan2(dy, dx)}rad)`;
        break;
      }
    }
  }
  function paint(time = performance.now()) {
    frame = null;
    if (disposed || document.hidden || !snapshot) return;
    const focusId = viewId === 'cityA' ? snapshot.level.endpoints[0] : snapshot.level.endpoints[1];
    const destination = viewId === 'overview' ? new T.Vector3() : nodes.get(focusId).point;
    const desiredPosition = destination.clone().add(new T.Vector3(10, 12, 14));
    const progress = motion.matches || paused ? 1 : Math.min(1, (time - transitionStart) / 280);
    const eased = 1 - (1 - progress) ** 3;
    position.lerpVectors(fromPosition, desiredPosition, eased); target.lerpVectors(fromTarget, destination, eased);
    currentSpan = T.MathUtils.lerp(fromSpan, viewId === 'overview' ? span : 6, eased);
    const actualSpan = Math.max(currentSpan, (viewId === 'overview' ? overviewHeight : 4.5) * width / height);
    camera.left = -actualSpan / 2; camera.right = actualSpan / 2;
    camera.top = actualSpan / (width / height) / 2; camera.bottom = -camera.top;
    camera.position.copy(position); camera.lookAt(target); camera.updateProjectionMatrix(); camera.updateMatrixWorld();
    let animating = progress < 1;
    for (const [id, node] of nodes) {
      const pulse = pulses.get(`site:${id}`), glowing = pulse && time < pulse.until;
      const selected = presentation.selection?.kind === 'site' && presentation.selection.id === id;
      node.selectionRing.visible = selected;
      node.body.material.color.setHex(glowing ? pulse.color : selected ? scenePalette.idle : scenePalette.body);
      if (glowing) animating = true;
    }
    for (const [id, edge] of edges) {
      const pulse = pulses.get(`edge:${id}`), glowing = pulse && time < pulse.until;
      edge.fiber.material.color.setHex(glowing ? pulse.color : presentation.selection?.kind === 'edge' && presentation.selection.id === id ? scenePalette.success : scenePalette.correlation);
      if (glowing) animating = true;
    }
    const packetAge = (time - packetStart) / 1100;
    packet.visible = Boolean(curve && !motion.matches && !paused && packetAge >= 0 && packetAge < 1);
    if (packet.visible) { packet.position.copy(curve.getPoint(packetAge)); animating = true; }
    positionLabels(); renderer.render(scene, camera);
    if (animating && !motion.matches && !paused) frame = requestAnimationFrame(paint);
  }
  function requestPaint() { if (!disposed) { cancelAnimationFrame(frame); paint(); } }
  const observer = new ResizeObserver(() => {
    width = Math.max(1, host.clientWidth); height = Math.max(1, host.clientHeight);
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.setSize(width, height); requestPaint();
  }); observer.observe(host);
  motion.addEventListener('change', requestPaint, {signal: lifecycle.signal});
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { paused = true; cancelAnimationFrame(frame); frame = null; }
    else { paused = false; packetStart = -Infinity; transitionStart = -Infinity; requestPaint(); }
  }, {signal: lifecycle.signal});
  renderer.domElement.addEventListener('pointerup', event => {
    if (disposed || !snapshot) return;
    const rect = renderer.domElement.getBoundingClientRect();
    pointer.set((event.clientX - rect.left) / rect.width * 2 - 1, -(event.clientY - rect.top) / rect.height * 2 + 1);
    raycaster.setFromCamera(pointer, camera);
    const hit = raycaster.intersectObjects(interactive, false)[0];
    if (hit) onSelect({...hit.object.userData.selection});
  }, {signal: lifecycle.signal});
  return {
    update(next, {draft = [], selection = null, events = []} = {}) {
      if (disposed) return;
      const changedLevel = levelId !== next.level.id;
      if (changedLevel) build(next);
      if (!next.simulation?.timeSeconds || next.simulation.timeSeconds < (snapshot?.simulation?.timeSeconds ?? 0)) { pulses.clear(); packetStart = -Infinity; }
      snapshot = next; presentation = {draft, selection};
      const selectedEdges = new Set(routeEdges(next.level, next.design.route.length ? next.design.route : draft).map(edge => edge.id));
      for (const [id, edge] of edges) {
        edge.fiber.visible = selectedEdges.has(id); edge.available.visible = !edge.fiber.visible;
        edge.second.visible = edge.fiber.visible && next.design.cables[id] === 'lowLoss';
        edge.available.material.color.setHex(selection?.kind === 'edge' && selection.id === id ? scenePalette.success : scenePalette.idle);
      }
      for (const [id, node] of nodes) {
        equipment(node, next.design.repeaters[id]?.type ?? null);
        node.purifier.visible = Boolean(next.design.repeaters[id]?.purification);
        const cells = memoryCells(next, id);
        node.cells.forEach((cell, i) => {
          cell.visible = i < cells.length;
          cell.material.color.setHex(scenePalette.body);
          if (cells[i]?.filled) cell.material.color.lerp(new T.Color(scenePalette.success), cells[i].visibility);
          cell.scale.y = cells[i]?.filled ? 1.8 : 1;
        });
      }
      const routeKey = next.design.route.join(',');
      if (classical.userData.route !== routeKey) {
        disposeGroup(classical); classical.userData.route = routeKey; curve = null;
        if (next.design.route.length) {
          const points = next.design.route.map(id => nodes.get(id).point.clone().setY(.5));
          curve = new T.CatmullRomCurve3(points, false, 'centripetal');
          classical.add(line(curve.getPoints(60), scenePalette.classical, true));
        }
      }
      classical.visible = Boolean(next.simulation?.pending);
      finalLink.visible = Boolean(next.simulation?.lastPair?.entangled);
      const now = performance.now();
      if (!motion.matches && !document.hidden) for (const item of events) {
        if (item.type === 'classical-message') packetStart = now;
        if (item.type === 'swapping') {
          const id = next.network?.nodes.find(node => node.id === item.nodeId)?.siteId;
          if (id) pulses.set(`site:${id}`, {until: now + 500, color: item.success ? scenePalette.success : scenePalette.interruption});
        }
        if (item.type === 'memory-timeout') {
          const block = next.network?.blocks[item.blockId];
          const ids = block ? [block.left.id, block.right.id].map(index => index === 0 ? next.level.endpoints[0] : index === next.network.links.length ? next.level.endpoints[1] : next.network.nodes.find(node => node.id === index)?.siteId) : next.level.endpoints;
          for (const id of ids) if (id) pulses.set(`site:${id}`, {until: now + 500, color: scenePalette.interruption});
        }
        if (item.type === 'segment-success') for (const id of segmentEdges(next, item.segmentId)) pulses.set(`edge:${id}`, {until: now + 500, color: scenePalette.success});
      }
      if (changedLevel) { fromPosition.set(10, 12, 14); fromTarget.set(0, 0, 0); }
      requestPaint();
    },
    setView(id, {immediate = false} = {}) {
      if (disposed || !REPEATER_VIEWS.some(view => view.id === id)) return;
      viewId = id; fromPosition.copy(position); fromTarget.copy(target); fromSpan = currentSpan;
      transitionStart = immediate ? -Infinity : performance.now(); requestPaint();
    },
    pause() { if (!disposed) { paused = true; packetStart = -Infinity; transitionStart = -Infinity; cancelAnimationFrame(frame); frame = null; } },
    resume() { if (!disposed) { paused = false; requestPaint(); } },
    destroy() {
      if (disposed) return;
      disposed = true; cancelAnimationFrame(frame); observer.disconnect(); lifecycle.abort();
      disposeGroup(root); scene.clear(); renderer.renderLists.dispose(); renderer.dispose(); renderer.forceContextLoss();
      renderer.domElement.remove(); removeLabels(); nodes.clear(); edges.clear(); pulses.clear(); interactive.length = 0;
      snapshot = null; presentation = {};
    }
  };
}
