import * as T from './vendor/three.module.js';
import {scenePalette as palette} from './scene-palette.js';

export function graphite(color = palette.body) {
  return new T.MeshStandardMaterial({color, roughness: .72, metalness: .25});
}

export function studioLights(scene) {
  scene.add(new T.HemisphereLight(palette.sky, palette.ambient, 1.5));
  const key = new T.DirectionalLight(0xfff4ed, 3.2);
  key.position.set(-5, 10, 6);
  const rim = new T.DirectionalLight(palette.rim, 1.1);
  rim.position.set(5, 6, -7);
  scene.add(key, rim);
}

export function studioFloor(width, depth) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const ctx = canvas.getContext('2d');
  const gradient = ctx.createRadialGradient(128, 128, 5, 128, 128, 128);
  gradient.addColorStop(0, '#2b2d2f');
  gradient.addColorStop(.5, '#1c1e20');
  gradient.addColorStop(1, new T.Color(palette.background).getStyle());
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 256, 256);
  const texture = new T.CanvasTexture(canvas);
  texture.colorSpace = T.SRGBColorSpace;
  const floor = new T.Mesh(new T.PlaneGeometry(width, depth),
    new T.MeshBasicMaterial({map: texture}));
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -.25;
  return floor;
}

export function cylinder(top, bottom, height, segments = 64) {
  const profile = [
    new T.Vector2(0, -height / 2),
    new T.Vector2(bottom * .94, -height / 2),
    new T.Vector2(bottom, -height / 2 + .035),
    new T.Vector2(top, height / 2 - .035),
    new T.Vector2(top * .94, height / 2),
    new T.Vector2(0, height / 2),
  ];
  return new T.LatheGeometry(profile, segments);
}

export function ring(radius, y, color = palette.ring, opacity = .6) {
  const mesh = new T.Mesh(new T.TorusGeometry(radius, .009, 8, 64),
    new T.MeshBasicMaterial({color, transparent: true, opacity}));
  mesh.rotation.x = Math.PI / 2;
  mesh.position.y = y;
  return mesh;
}

export function moduleDetails(group, radius) {
  const plinth = new T.Mesh(cylinder(radius * 1.14, radius * 1.16, .11), graphite(palette.platform));
  plinth.position.y = -.12;
  group.add(plinth, ring(radius * 1.08, -.05, palette.outline, .35));
  const inset = new T.Mesh(cylinder(radius * .78, radius * .79, .06), graphite(palette.bodyDisabled));
  inset.position.y = .36;
  group.add(inset, ring(radius * .8, .4, palette.outline, .45));
  const aperture = new T.Mesh(new T.CylinderGeometry(radius * .49, radius * .49, .045, 48),
    new T.MeshStandardMaterial({color: palette.background, roughness: .38, metalness: .4,
      emissive: palette.active, emissiveIntensity: .12}));
  aperture.position.y = .4;
  group.add(aperture);
  for (let i = 0; i < 8; i++) {
    const angle = i / 8 * Math.PI * 2;
    const tick = new T.Mesh(new T.BoxGeometry(.025, .008, radius * .1),
      new T.MeshBasicMaterial({color: palette.outline, transparent: true, opacity: .14}));
    tick.position.set(Math.sin(angle) * radius * .9, .34, Math.cos(angle) * radius * .9);
    tick.rotation.y = angle;
    group.add(tick);
  }
  return aperture;
}

export function beam(points, color = palette.correlation, radius = .012) {
  const curve = new T.CatmullRomCurve3(points);
  const core = new T.Mesh(new T.TubeGeometry(curve, 64, radius, 6, false),
    new T.MeshBasicMaterial({color, transparent: true, opacity: .85}));
  const halo = new T.Mesh(new T.TubeGeometry(curve, 64, radius * 3.8, 8, false),
    new T.MeshBasicMaterial({color, transparent: true, opacity: .055, depthWrite: false,
      blending: T.AdditiveBlending}));
  core.add(halo);
  return core;
}
