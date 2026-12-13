import * as THREE from './vendor/three.module.min.js';

export const colors = {
  basalt:'#253344', slate:'#455669', jade:'#208b89', cyan:'#67eee1',
  timber:'#62383a', gold:'#c68a46', brass:'#ebbc6b', light:'#ffe5ab',
  red:'#a63230', ink:'#131e30', ivory:'#f5deb1',
};

// Static pieces share one vertex-coloured draw per installation/object. This also
// lets picking and collision use the exact silhouette shown to the player.
export class Batch {
  positions = [];
  colors = [];
  add(geometry, color, point, rotation = [0, 0, 0], scale = [1, 1, 1]) {
    const quaternion = new THREE.Quaternion().setFromEuler(new THREE.Euler(...rotation));
    geometry.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(...point), quaternion, new THREE.Vector3(...scale)));
    const coordinates = geometry.getAttribute('position');
    const tint = new THREE.Color(color);
    const count = geometry.index?.count ?? coordinates.count;
    for (let i = 0; i < count; i++) {
      const vertex = geometry.index ? geometry.index.getX(i) : i;
      this.positions.push(coordinates.getX(vertex), coordinates.getY(vertex), coordinates.getZ(vertex));
      this.colors.push(tint.r, tint.g, tint.b);
    }
    geometry.dispose();
  }
  box(point, size, color, rotation) {
    this.add(new THREE.BoxGeometry(...size), color, point, rotation);
  }
  column(point, top, bottom, height, sides, color, rotation) {
    this.add(new THREE.CylinderGeometry(top, bottom, height, sides), color, point, rotation);
  }
  ring(point, radius, thickness, color, rotation = [0, 0, 0], sides = 16, arc = 2 * Math.PI) {
    this.add(new THREE.TorusGeometry(radius, thickness, 5, sides, arc), color, point, rotation);
  }
  beam(start, end, radius, color, sides = 6) {
    const a = new THREE.Vector3(...start), b = new THREE.Vector3(...end);
    const direction = b.clone().sub(a);
    const rotation = new THREE.Euler().setFromQuaternion(new THREE.Quaternion()
      .setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.clone().normalize()));
    this.column(a.lerp(b, .5).toArray(), radius, radius, direction.length(), sides, color, [rotation.x, rotation.y, rotation.z]);
  }
  mesh(name, unlit = false) {
    const material = unlit
      ? new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, toneMapped: false })
      : new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, flatShading: true, roughness: .76, metalness: .12 });
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(this.positions, 3));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(this.colors, 3));
    geometry.computeVertexNormals();
    geometry.computeBoundingSphere();
    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = name;
    return mesh;
  }
}


const size = 64;
const pixels = new Uint8Array(size * size * 4);
for (let i = 0; i < size * size; i++) {
  const distance = Math.hypot(i % size - 31.5, Math.floor(i / size) - 31.5) / 32;
  pixels.set([255, 255, 255, Math.round(255 * Math.max(0, 1 - distance) ** 2.3)], i * 4);
}
export const halo = new THREE.DataTexture(pixels, size, size);
halo.magFilter = THREE.LinearFilter;
halo.needsUpdate = true;

export function createKit(group) {
  function glow(point, color, diameter, opacity = .65) {
    const material = new THREE.SpriteMaterial({
      map: halo, color, transparent: true, opacity, depthWrite: false,
      toneMapped: false, blending: THREE.AdditiveBlending,
    });
    const sprite = new THREE.Sprite(material);
    sprite.position.fromArray(point);
    sprite.scale.setScalar(diameter);
    group.add(sprite);
    return sprite;
  }
  return { group, glow, Batch, colors };
}
