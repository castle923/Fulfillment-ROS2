import { LANES, number, zone } from './layout.mjs'

// Inbound roller beds, transfer gates and the return circuit. All dimensions are metres.
export function buildInfeed(parent, T) {
  const fixed = [], rollersX = [], rollersZ = [], shadows = [], wires = []
  const loads = [], batches = [], signs = []
  const black = 0x161c25, graphite = 0x303948, steel = 0x667582, zinc = 0xb4bec8
  const yellow = 0xf3b32a, white = 0xe5ecf4, darkWood = 0x896342
  const sides = [-1, 1]
  const box = (color, x, y, z, w, h, d) => fixed.push([color, x, y, z, w, h, d])
  const shade = (x, z, w, d) => shadows.push([0x04070d, x, .012, z, w, 1, d])
  const cube = new T.BoxGeometry()
  const paint = new T.MeshLambertMaterial()

  // Keep the number of draw calls independent of the number of rollers and cartons.
  function batch(name, items, geometry = cube, material = paint) {
    const mesh = new T.InstancedMesh(geometry, material, items.length)
    const matrix = new T.Matrix4(), tint = new T.Color()
    mesh.name = name
    items.forEach(([color, x, y, z, w, h, d], i) => {
      mesh.setMatrixAt(i, matrix.makeScale(w, h, d).setPosition(x, y, z))
      mesh.setColorAt(i, tint.setHex(color))
    })
    parent.add(mesh)
    return mesh
  }

  function rollerBed(a, b, lane, transverse = false) {
    const length = b - a, mid = (a + b) / 2
    function beam(color, x, y, z, w, h, d) {
      if (transverse) box(color, lane + z, y, x, d, h, w)
      else box(color, x, y, lane + z, w, h, d)
    }
    if (transverse) shade(lane, mid, 2.1, length + .55)
    else shade(mid, lane, length + .55, 2.1)
    beam(black, mid, .756, 0, length, .085, 1.32)
    for (const s of sides) {
      beam(graphite, mid, .811, s * .666, length, .21, .068)
      beam(zinc, mid, .921, s * .666, length, .015, .074)
      beam(steel, mid, .706, s * .666, length, .02, .075)
    }
    const count = Math.round(length / .177)
    for (let j = 0; j < count; j++) {
      const pos = a + length * (j + .5) / count
      const finish = j % 10 === 0 ? 0x9faebc : 0xe1e9ed
      if (transverse) rollersZ.push([finish, lane, .89, pos, 1.27, .12, .12])
      else rollersX.push([finish, pos, .89, lane, .12, .12, 1.27])
    }
    const sections = Math.ceil(length / 2.5)
    for (let j = 0; j <= sections; j++) {
      const pos = a + .17 + j * (length - .34) / sections
      for (const s of sides) {
        beam(steel, pos, .387, s * .614, .088, .66, .079)
        beam(black, pos, .032, s * .614, .196, .064, .165)
        beam(graphite, pos, .66, s * .614, .21, .11, .098)
        beam(zinc, pos, .81, s * .702, .038, .038, .012)
      }
      beam(graphite, pos, .24, 0, .061, .079, 1.23)
      if (j % 3 === 0) {
        beam(black, pos + .07, .699, .788, .267, .277, .174)
        beam(steel, pos + .07, .689, .9, .21, .175, .069)
        beam(yellow, pos + .07, .82, .887, .162, .048, .03)
      }
    }
  }

  function portal(x, z) {
    for (const s of sides) {
      const post = z + s * 1.035
      box(graphite, x, 1.46, post, .135, 2.92, .123)
      box(zinc, x - .077, 1.51, post, .019, 2.82, .064)
      box(steel, x, .057, post, .32, .114, .268)
      box(black, x, 1.74, post - s * .099, .135, 1.49, .07)
      box(yellow, x - .075, 1.74, post - s * .099, .024, 1.49, .048)
    }
    box(zinc, x, 2.97, z, .24, .16, 2.235)
    box(steel, x - .126, 2.97, z, .02, .094, 2.15)
    box(black, x, 2.827, z, .192, .152, .337)
    box(0x59c6e3, x, 2.74, z, .123, .032, .19)
    box(steel, x, 3.159, z + 1.035, .066, .23, .067)
    box(0x56dfb2, x, 3.3, z + 1.035, .086, .108, .088)
    box(black, x, 3.37, z + 1.035, .09, .031, .095)
  }

  function fence(x, z, span) {
    const left = z - span / 2, right = z + span / 2
    for (const y of [.14, 1.99]) box(graphite, x, y, z, .055, .052, span)
    for (let i = 1; i < 25; i++) {
      const p = left + span * i / 25
      wires.push(x, .14, p, x, 1.99, p)
    }
    for (let i = 1; i < 12; i++) {
      const y = .14 + 1.85 * i / 12
      wires.push(x, y, left, x, y, right)
    }
    box(graphite, x, 1.05, z, .076, 2.1, .08)
    box(yellow, x, 1.92, z, .082, .128, .087)
  }

  function cabinet(x, z) {
    shade(x, z, 1.22, 1.48)
    box(black, x, .097, z, .626, .194, .889)
    box(steel, x, .925, z, .581, 1.53, .856)
    box(zinc, x - .299, .929, z, .033, 1.455, .811)
    box(white, x, 1.69, z, .62, .045, .899)
    box(graphite, x - .322, 1.24, z, .028, .349, .546)
    box(0x18536a, x - .339, 1.24, z, .012, .27, .45)
    box(0x69dce5, x - .349, 1.30, z - .07, .01, .026, .238)
    for (const s of sides) box(s < 0 ? yellow : 0xe26348, x - .342, .939, z + s * .188, .052, .078, .076)
    for (let i = 0; i < 5; i++) box(graphite, x - .322, .341 + i * .045, z, .016, .018, .479)
  }

  // The pallet, carton seams, two straps and a shipping label are one moving batch.
  function pallet(x, y, z, layers, variant, moving = false) {
    const parts = moving ? loads : fixed
    const start = parts.length
    const add = (color, u, v, w, a, b, c) => parts.push([color, x + u, y + v, z + w, a, b, c])
    for (const i of [-1, 0, 1]) {
      add(darkWood, 0, .016, i * .42, 1.21, .032, .145)
      for (const j of [-1, 0, 1]) add(0xb6844c, j * .51, .073, i * .42, .143, .082, .145)
    }
    for (let j = -3; j <= 3; j++) add(0xd6aa76, j * .176, .131, 0, .15, .034, 1.012)
    const kraft = [0xd6a065, 0xc38951, 0xe1b078, 0xce995e, 0xd6a971]
    const h = layers * .314
    add(0x59351f, 0, .148 + h / 2, 0, 1.125, h - .023, .935)
    for (let l = 0; l < layers; l++) {
      for (const i of sides) for (const j of sides) {
        add(kraft[(variant + l * 3 + i + j + 2) % kraft.length], i * .289, .305 + l * .314, j * .244, .568, .302, .475)
      }
    }
    for (const s of sides) {
      add(0x473a2f, s * .316, h + .147, 0, .021, .013, .971)
      for (const k of sides) add(0x473a2f, s * .316, h / 2 + .145, k * .482, .021, h + .015, .007)
    }
    add(0xf3e8cc, -.578, h - .012, .251, .011, .164, .248)
    for (let j = 0; j < 7; j++) add(black, -.585, h - .014, .18 + j * .021, .005, .081, j % 2 ? .006 : .014)
    if (moving) batches.push([start, parts.length])
  }

  for (let id = 1; id <= LANES; id++) {
    const z = zone(id, -1)
    rollerBed(-47.5, -29.65, z)
    portal(-33.45, z)
    if (id < LANES) fence(-33.45, z + 2.5, 2.94)
    if (id % 2 === 0) cabinet(-34.1, z + 1.716)
    // Reserve the transfer zone for the dock pallet attached to the ROS cycle.
    if (id % 3 !== 0) pallet(-46.6 + ((id * 7) % 17) * .53, .95, z, 2 + id % 3, id)
    if (id % 4 === 1) pallet(-35.4, .95, z, 3, id + 4)
    if (id === LANES || id === 1) {
      const edge = z + (id === 1 ? -1.034 : 1.034)
      for (let j = 0; j < 4; j++) {
        const x = -47.18 + 1.03 * j
        box(yellow, x, .476, edge, .118, .951, .116)
        box(black, x, .739, edge, .122, .122, .12)
        box(black, x, .04, edge, .188, .08, .189)
      }
      box(yellow, -45.635, .538, edge, 3.09, .105, .074)
    }
    box(black, -28.247, 2.15, zone(id, 1), .105, 1.67, 1.67)
    signs.push([-28.306, 2.15, zone(id, 1)])
  }

  // Closed, perpendicular transfer beds avoid respawning pallets at visible endpoints.
  const x0 = -47, x1 = 6, z0 = 35, z1 = 43
  for (const z of [z0, z1]) {
    rollerBed(x0 - .7, x1 + .7, z)
    for (const x of [x0, x1]) {
      for (const s of sides) box(steel, x + .33 * s, .919, z, .086, .058, 1.39)
    }
    portal(-24, z)
  }
  for (const x of [x0, x1]) rollerBed(z0 + .7, z1 - .7, x, true)
  for (let i = 0; i < 12; i++) pallet(0, .95, 0, 2 + (i * 5) % 3, i, true)
  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 4; col++) {
      const x = -46.5 + row * 1.31, z = 29 + col * 1.101
      shade(x, z, 1.68, 1.49)
      pallet(x, 0, z, 3 + (row + col * 3) % 4, row + col)
    }
  }
  for (const s of sides) {
    box(steel, -45.19 + s * 2.116, .009, 30.65, .062, .018, 4.83)
    box(steel, -45.19, .009, 30.65 + s * 2.395, 4.23, .018, .061)
  }
  cabinet(-24.648, 36.793)
  cabinet(-24.648, 41.207)
  batch('Intake · frames and loads', fixed)
  const silver = new T.MeshStandardMaterial({ roughness: .46, metalness: .24, emissive: 0x343942 })
  batch('Intake · longitudinal rollers', rollersX, new T.CylinderGeometry(.5, .5, 1, 10, 1, true).rotateX(Math.PI / 2), silver)
  batch('Intake · transfer rollers', rollersZ, new T.CylinderGeometry(.5, .5, 1, 10, 1, true).rotateZ(Math.PI / 2), silver)
  const grille = new T.BufferGeometry()
  grille.setAttribute('position', new T.Float32BufferAttribute(wires, 3))
  parent.add(new T.LineSegments(grille, new T.LineBasicMaterial({ color: 0x343b47 })))
  const plate = new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2)
  const shadePixels = new Uint8Array(32 * 32 * 4)
  for (let i = 0; i < 1024; i++) {
    const edge = Math.max(Math.abs(i % 32 - 15.5), Math.abs((i >> 5) - 15.5))
    shadePixels.fill(255, i * 4, i * 4 + 3)
    shadePixels[i * 4 + 3] = Math.round(156 * T.MathUtils.smoothstep(15.5 - edge, 0, 9))
  }
  const fade = new T.DataTexture(shadePixels, 32, 32)
  fade.magFilter = fade.minFilter = T.LinearFilter
  fade.needsUpdate = true
  batch('Intake · contact shadows', shadows, plate, new T.MeshLambertMaterial({ map: fade, transparent: true, depthWrite: false }))
  numberPlates(parent, T, signs)

  const cargo = batch('Intake · circulating pallets', loads)
  cargo.instanceMatrix.setUsage(T.DynamicDrawUsage)
  cargo.frustumCulled = false
  const dx = x1 - x0, dz = z1 - z0, perimeter = 2 * (dx + dz)
  // Slow each load down as the transfer table switches from one axis to the other.
  function approach(s, span) {
    const t = T.MathUtils.clamp(s, 0, span)
    const r = Math.min(t, span - t) / .72
    if (r >= 1) return t
    const d = .72 * r * r * (2 - r)
    return t < span / 2 ? d : span - d
  }
  let previous
  function update(simTimeSeconds) {
    if (!Number.isFinite(simTimeSeconds) || simTimeSeconds === previous) return
    previous = simTimeSeconds
    const matrices = cargo.instanceMatrix.array
    batches.forEach(([first, end], i) => {
      const p = T.MathUtils.euclideanModulo(.82 * simTimeSeconds + i * perimeter / batches.length, perimeter)
      const x = x0 + approach(Math.min(p, dx * 2 + dz - p), dx)
      const z = z0 + approach(Math.min(p - dx, perimeter - p), dz)
      for (let j = first; j < end; j++) {
        matrices[16 * j + 12] = loads[j][1] + x
        matrices[16 * j + 14] = loads[j][3] + z
      }
    })
    cargo.instanceMatrix.needsUpdate = true
  }
  update(0)
  return { update }
}

// A single atlas keeps the fourteen illuminated aisle numbers in one draw call.
function numberPlates(parent, T, signs) {
  const board = document.createElement('canvas')
  board.width = board.height = 1024
  const ctx = board.getContext('2d')
  const vertices = [], normal = [], uv = [], index = []
  signs.forEach(([x, y, z], i) => {
    const x0 = (i % 4) * 256, y0 = Math.floor(i / 4) * 256
    ctx.fillStyle = '#f2f2eb'
    ctx.fillRect(x0, y0, 256, 256)
    ctx.fillStyle = '#19202a'
    ctx.textAlign = 'center'
    ctx.font = '700 28px Arial, sans-serif'
    ctx.save()
    ctx.translate(x0 + 128, y0)
    ctx.fillText('A I S L E', 0, 43)
    ctx.font = 'bold 179px Arial, sans-serif'
    ctx.fillText(number(i + 1), 0, 208)
    ctx.fillRect(-94, 227, 188, 5)
    ctx.restore()
    const u = x0 / board.width, v = 1 - y0 / board.height
    vertices.push(x, y - .8, z - .8, x, y - .8, z + .8, x, y + .8, z + .8, x, y + .8, z - .8)
    for (let j = 0; j < 4; j++) normal.push(-1, 0, 0)
    uv.push(u, v - .25, u + .25, v - .25, u + .25, v, u, v)
    const b = 4 * i
    index.push(b, b + 1, b + 2, b, b + 2, b + 3)
  })
  const materialMap = new T.CanvasTexture(board)
  materialMap.colorSpace = T.SRGBColorSpace
  materialMap.anisotropy = 4
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
  geometry.setAttribute('normal', new T.Float32BufferAttribute(normal, 3))
  geometry.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  geometry.setIndex(index)
  const labels = new T.Mesh(geometry, new T.MeshLambertMaterial({
    map: materialMap, emissiveMap: materialMap, emissive: 0xaaaaaa, toneMapped: false
  }))
  labels.name = 'Intake · aisle markers'
  parent.add(labels)
}
