import { useEffect, useRef, useState } from 'react'
import { ChevronDown, ChevronUp, Layers, Pause, Play, RotateCcw } from 'lucide-react'
import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'

export type StagePreset = 'overview' | 'supply' | 'verify' | 'match'

interface StageMeta {
  id: StagePreset
  label: string
  spec: string
  camera: [number, number, number]
  target: [number, number, number]
}

const STAGE_PRESETS: StageMeta[] = [
  {
    id: 'overview',
    label: 'Overview',
    spec: 'Closed-loop agricultural & mill feedstock valorisation instrument',
    camera: [4.6, 3.15, 5.1],
    target: [0, 0.85, 0],
  },
  {
    id: 'supply',
    label: '01. Supply',
    spec: 'Outer basalt ring · Recurring harvest & mill residue intake',
    camera: [5.4, 2.2, 2.5],
    target: [0, 0.72, 0],
  },
  {
    id: 'verify',
    label: '02. Lab Verify',
    spec: 'Borosilicate specimen core · Accredited moisture, ash & custody testing',
    camera: [2.75, 2.15, 3.1],
    target: [0, 1.05, 0],
  },
  {
    id: 'match',
    label: '03. Match',
    spec: 'Orbital exchange conduits · Deterministic circular buyer allocation',
    camera: [-3.9, 3.6, 4.1],
    target: [0, 0.8, 0],
  },
]

// Pre-allocated math helpers outside the render loop (zero per-frame GC)
const _tempPos = new THREE.Vector3()
const _tempQuat = new THREE.Quaternion()
const _tempScale = new THREE.Vector3()
const _tempEuler = new THREE.Euler()
const _tempMat4 = new THREE.Matrix4()
const _tempVec = new THREE.Vector3()
const _tempTangent = new THREE.Vector3()
const _upAxis = new THREE.Vector3(0, 1, 0)

function detectWebGLSupport(): { supported: boolean; isSoftwareGl: boolean } {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return { supported: false, isSoftwareGl: true }
  }
  if (/jsdom/i.test(window.navigator.userAgent)) {
    return { supported: false, isSoftwareGl: true }
  }
  try {
    const canvas = document.createElement('canvas')
    const gl = canvas.getContext('webgl2')
    if (!gl) {
      return { supported: false, isSoftwareGl: true }
    }
    const ext = gl.getExtension('WEBGL_debug_renderer_info')
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER
    const gpu = String(gl.getParameter(param) ?? '')
    gl.getExtension('WEBGL_lose_context')?.loseContext()
    const isSoftwareGl = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu)
    return { supported: true, isSoftwareGl }
  } catch {
    return { supported: false, isSoftwareGl: true }
  }
}

function createCalibratedDialTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 1024
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')!
  const c = size / 2

  ctx.fillStyle = '#ece6da'
  ctx.fillRect(0, 0, size, size)

  // Concentric precision hairline rings
  ctx.strokeStyle = '#d3cab9'
  ctx.lineWidth = 2
  for (const r of [165, 255, 345, 425, 468]) {
    ctx.beginPath()
    ctx.arc(c, c, r, 0, Math.PI * 2)
    ctx.stroke()
  }

  // Fine radial degree ticks around the perimeter
  for (let deg = 0; deg < 360; deg += 3) {
    const rad = (deg * Math.PI) / 180
    const isMajor = deg % 30 === 0
    const isCardinal = deg % 120 === 0
    const rOut = 468
    const rIn = isCardinal ? 426 : isMajor ? 440 : 454
    ctx.strokeStyle = isCardinal ? '#144a37' : isMajor ? '#5a554c' : '#b5ac9c'
    ctx.lineWidth = isCardinal ? 5 : isMajor ? 2.5 : 1.5
    ctx.beginPath()
    ctx.moveTo(c + Math.cos(rad) * rIn, c + Math.sin(rad) * rIn)
    ctx.lineTo(c + Math.cos(rad) * rOut, c + Math.sin(rad) * rOut)
    ctx.stroke()
  }

  // Three radial sector dividers (Supply / Lab / Buyer)
  ctx.strokeStyle = 'rgba(20, 74, 55, 0.28)'
  ctx.lineWidth = 2
  for (let i = 0; i < 3; i++) {
    const rad = (i * 120 * Math.PI) / 180
    ctx.beginPath()
    ctx.moveTo(c + Math.cos(rad) * 165, c + Math.sin(rad) * 165)
    ctx.lineTo(c + Math.cos(rad) * 425, c + Math.sin(rad) * 425)
    ctx.stroke()
  }

  // Clean technical sector numerals
  ctx.fillStyle = '#3f3d37'
  ctx.font = '600 26px "IBM Plex Mono", monospace'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  const labels = ['01', '02', '03']
  for (let i = 0; i < 3; i++) {
    const rad = ((i * 120 + 60) * Math.PI) / 180
    ctx.fillText(labels[i], c + Math.cos(rad) * 388, c + Math.sin(rad) * 388)
  }

  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = maxAnisotropy
  tex.needsUpdate = true
  return tex
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 512
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')!
  const c = size / 2
  const grad = ctx.createRadialGradient(c, c, 36, c, c, c)
  grad.addColorStop(0, 'rgba(13, 15, 16, 0.42)')
  grad.addColorStop(0.55, 'rgba(13, 15, 16, 0.16)')
  grad.addColorStop(1, 'rgba(13, 15, 16, 0.0)')
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, size, size)

  const tex = new THREE.CanvasTexture(canvas)
  tex.needsUpdate = true
  return tex
}

function createArcSegmentGeometry(
  innerR: number,
  outerR: number,
  startAngle: number,
  endAngle: number,
  depth: number,
): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape()
  shape.absarc(0, 0, outerR, startAngle, endAngle, false)
  shape.absarc(0, 0, innerR, endAngle, startAngle, true)
  shape.closePath()

  const geom = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.025,
    bevelSize: 0.02,
    bevelSegments: 2,
    curveSegments: 28,
  })
  geom.rotateX(-Math.PI / 2)
  geom.center()
  return geom
}

export function CircularExchange3D() {
  const mountRef = useRef<HTMLDivElement | null>(null)
  const [webglProbe] = useState(() => detectWebGLSupport())
  const [rendererFailed, setRendererFailed] = useState(false)
  const [contextLost, setContextLost] = useState(false)
  const [activeStage, setActiveStage] = useState<StagePreset>('overview')
  const [exploded, setExploded] = useState(false)
  const [isPlaying, setIsPlaying] = useState<boolean>(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return true
    return !window.matchMedia('(prefers-reduced-motion: reduce)').matches
  })
  const [dockCollapsed, setDockCollapsed] = useState(false)

  // Mutable refs so React UI controls never recreate the WebGL scene
  const stageRef = useRef<StagePreset>('overview')
  const stageDirtyRef = useRef(false)
  const explodedRef = useRef(false)
  const playingRef = useRef(isPlaying)
  const resetViewRef = useRef<(() => void) | null>(null)

  useEffect(() => {
    stageRef.current = activeStage
    stageDirtyRef.current = true
  }, [activeStage])

  useEffect(() => {
    explodedRef.current = exploded
  }, [exploded])

  useEffect(() => {
    playingRef.current = isPlaying
  }, [isPlaying])

  useEffect(() => {
    const container = mountRef.current
    if (!container || !webglProbe.supported) return
    const { isSoftwareGl } = webglProbe

    const width = Math.max(container.clientWidth, 320)
    const height = Math.max(container.clientHeight, 320)

    const scene = new THREE.Scene()
    const studioColor = new THREE.Color('#f4f0e8')
    scene.background = studioColor
    scene.fog = new THREE.Fog('#f4f0e8', 12, 26)

    const camera = new THREE.PerspectiveCamera(36, width / height, 0.1, 60)
    camera.position.set(4.6, 3.15, 5.1)

    let renderer: THREE.WebGLRenderer
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      })
    } catch {
      queueMicrotask(() => setRendererFailed(true))
      return
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace
    renderer.toneMapping = THREE.ACESFilmicToneMapping
    renderer.toneMappingExposure = 1.12
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2))
    renderer.setSize(width, height, false)
    renderer.shadowMap.enabled = !isSoftwareGl
    renderer.shadowMap.type = THREE.PCFSoftShadowMap
    renderer.domElement.style.width = '100%'
    renderer.domElement.style.height = '100%'
    renderer.domElement.style.display = 'block'
    renderer.domElement.setAttribute(
      'aria-label',
      'Interactive 3D visualization of the REVALORIS circular material supply, laboratory verification, and deterministic matching assembly',
    )

    container.appendChild(renderer.domElement)

    // Studio environment map via RoomEnvironment on all devices
    const pmremGenerator = new THREE.PMREMGenerator(renderer)
    const roomEnv = new RoomEnvironment()
    const envTarget = pmremGenerator.fromScene(roomEnv, 0.04)
    scene.environment = envTarget.texture
    roomEnv.dispose()
    pmremGenerator.dispose()

    // Balanced 3-point studio lighting with warm daylight key and botanical-cool fill
    const hemiLight = new THREE.HemisphereLight('#f9f6ee', '#d6cfc2', 1.18)
    scene.add(hemiLight)

    const keyLight = new THREE.DirectionalLight('#fff4e0', 2.05)
    keyLight.position.set(5.5, 8.2, 4.8)
    keyLight.castShadow = !isSoftwareGl
    keyLight.shadow.mapSize.set(1024, 1024)
    keyLight.shadow.camera.near = 1
    keyLight.shadow.camera.far = 20
    keyLight.shadow.camera.left = -4.2
    keyLight.shadow.camera.right = 4.2
    keyLight.shadow.camera.top = 4.2
    keyLight.shadow.camera.bottom = -4.2
    keyLight.shadow.bias = -0.0005
    keyLight.shadow.normalBias = 0.02
    scene.add(keyLight)

    const rimLight = new THREE.DirectionalLight('#d4ebe0', 0.92)
    rimLight.position.set(-6.0, 4.2, -5.2)
    scene.add(rimLight)

    // Interactive OrbitControls (zoom disabled so page scrolling is never hijacked)
    const controls = new OrbitControls(camera, renderer.domElement)
    controls.target.set(0, 0.85, 0)
    controls.enableZoom = false
    controls.enablePan = false
    controls.enableDamping = !isSoftwareGl
    controls.dampingFactor = 0.06
    controls.minPolarAngle = Math.PI * 0.16
    controls.maxPolarAngle = Math.PI * 0.47
    controls.rotateSpeed = 0.65
    controls.update()

    // Cancel camera preset transitions immediately when user drags
    const onControlStart = () => {
      stageDirtyRef.current = false
    }
    controls.addEventListener('start', onControlStart)

    resetViewRef.current = () => {
      stageRef.current = 'overview'
      stageDirtyRef.current = true
    }

    // Track disposable assets cleanly
    const geometries: THREE.BufferGeometry[] = []
    const materials: THREE.Material[] = []
    const textures: THREE.Texture[] = []

    const maxAniso = renderer.capabilities.getMaxAnisotropy()
    const dialTexture = createCalibratedDialTexture(maxAniso)
    const contactShadowTex = createContactShadowTexture()
    textures.push(dialTexture, contactShadowTex)

    // Material library (varied roughness >= 0.25 & metalness across adjacent parts)
    const matObsidianSlate = new THREE.MeshStandardMaterial({
      color: '#171e1a',
      roughness: 0.62,
      metalness: 0.16,
    })
    const matAnodizedTitanium = new THREE.MeshStandardMaterial({
      color: '#29302b',
      roughness: 0.36,
      metalness: 0.74,
    })
    const matBrushedSteel = new THREE.MeshPhysicalMaterial({
      color: '#d8d4cc',
      roughness: 0.2,
      metalness: 0.9,
      anisotropy: 0.65,
    })
    const matMineralSpruce = new THREE.MeshStandardMaterial({
      color: '#144a37',
      roughness: 0.42,
      metalness: 0.22,
    })
    const matWarmBrass = new THREE.MeshStandardMaterial({
      color: '#b98e46',
      roughness: 0.28,
      metalness: 0.84,
    })
    const matDialFace = new THREE.MeshStandardMaterial({
      map: dialTexture,
      roughness: 0.78,
      metalness: 0.05,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    })
    const matGlassChamber = new THREE.MeshPhysicalMaterial({
      color: '#f5f9f7',
      roughness: 0.06,
      metalness: 0.0,
      transmission: isSoftwareGl ? 0 : 0.88,
      transparent: true,
      opacity: isSoftwareGl ? 0.32 : 1.0,
      ior: 1.52,
      thickness: 0.55,
      clearcoat: 1.0,
      clearcoatRoughness: 0.08,
      depthWrite: false,
    })
    const matContactShadow = new THREE.MeshBasicMaterial({
      map: contactShadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.55,
    })
    const matGranules = new THREE.MeshStandardMaterial({
      color: '#ffffff',
      roughness: 0.74,
      metalness: 0.06,
    })
    const matLotCapsules = new THREE.MeshStandardMaterial({
      color: '#ffffff',
      roughness: 0.3,
      metalness: 0.6,
    })
    materials.push(
      matObsidianSlate,
      matAnodizedTitanium,
      matBrushedSteel,
      matMineralSpruce,
      matWarmBrass,
      matDialFace,
      matGlassChamber,
      matContactShadow,
      matGranules,
      matLotCapsules,
    )

    // Root instrument group (bottom-center grounded at y = 0)
    const rootGroup = new THREE.Group()
    scene.add(rootGroup)

    // Soft studio contact shadow plane flush beneath plinth
    const shadowPlaneGeo = new THREE.PlaneGeometry(7.2, 7.2)
    geometries.push(shadowPlaneGeo)
    const shadowPlane = new THREE.Mesh(shadowPlaneGeo, matContactShadow)
    shadowPlane.rotation.x = -Math.PI / 2
    shadowPlane.position.y = 0.01
    rootGroup.add(shadowPlane)

    // 1. Machined Architectural Plinth (LatheGeometry stepped bevel profile)
    const plinthPoints = [
      new THREE.Vector2(0, 0),
      new THREE.Vector2(2.42, 0),
      new THREE.Vector2(2.42, 0.14),
      new THREE.Vector2(2.3, 0.24),
      new THREE.Vector2(1.96, 0.24),
      new THREE.Vector2(1.92, 0.28),
      new THREE.Vector2(0, 0.28),
    ]
    const plinthGeo = new THREE.LatheGeometry(plinthPoints, 72)
    geometries.push(plinthGeo)
    const plinthMesh = new THREE.Mesh(plinthGeo, matObsidianSlate)
    plinthMesh.castShadow = !isSoftwareGl
    plinthMesh.receiveShadow = !isSoftwareGl
    rootGroup.add(plinthMesh)

    // Brushed steel outer collar around plinth shoulder
    const collarGeo = new THREE.TorusGeometry(2.34, 0.035, 16, 80)
    geometries.push(collarGeo)
    const collarMesh = new THREE.Mesh(collarGeo, matBrushedSteel)
    collarMesh.rotation.x = Math.PI / 2
    collarMesh.position.y = 0.19
    rootGroup.add(collarMesh)

    // Calibrated radial dial surface seated cleanly on plinth top
    const dialGeo = new THREE.CircleGeometry(1.9, 64)
    geometries.push(dialGeo)
    const dialMesh = new THREE.Mesh(dialGeo, matDialFace)
    dialMesh.rotation.x = -Math.PI / 2
    dialMesh.position.y = 0.295
    dialMesh.receiveShadow = !isSoftwareGl
    rootGroup.add(dialMesh)

    // 3 Composite Station Pods mounted flush around plinth perimeter (Supply, Lab, Buyer)
    const podBaseGeo = new THREE.CylinderGeometry(0.18, 0.22, 0.24, 24)
    const podCapGeo = new THREE.CylinderGeometry(0.11, 0.15, 0.08, 24)
    const podPinGeo = new THREE.CylinderGeometry(0.032, 0.032, 0.14, 16)
    geometries.push(podBaseGeo, podCapGeo, podPinGeo)

    const stationPositions: THREE.Vector3[] = []
    for (let i = 0; i < 3; i++) {
      const angle = (i * 120 * Math.PI) / 180
      const px = Math.cos(angle) * 2.12
      const pz = Math.sin(angle) * 2.12
      stationPositions.push(new THREE.Vector3(px, 0.44, pz))

      const pod = new THREE.Group()
      pod.position.set(px, 0.22, pz)

      const base = new THREE.Mesh(podBaseGeo, matAnodizedTitanium)
      base.position.y = 0.12
      base.castShadow = !isSoftwareGl
      pod.add(base)

      const cap = new THREE.Mesh(podCapGeo, i === 1 ? matMineralSpruce : matBrushedSteel)
      cap.position.y = 0.26
      pod.add(cap)

      const pin = new THREE.Mesh(podPinGeo, i === 1 ? matBrushedSteel : matWarmBrass)
      pin.position.y = 0.34
      pod.add(pin)

      rootGroup.add(pod)
    }

    // 2. Layer 1: Supply Stream Ring Assembly (3 chamfered titanium arc segments + intake lugs)
    const supplyLayerGroup = new THREE.Group()
    supplyLayerGroup.position.y = 0.56
    rootGroup.add(supplyLayerGroup)

    const segGeo = createArcSegmentGeometry(1.38, 1.66, 0.08, (Math.PI * 2) / 3 - 0.08, 0.14)
    geometries.push(segGeo)
    const lugGeo = new THREE.BoxGeometry(0.18, 0.09, 0.12)
    geometries.push(lugGeo)

    for (let i = 0; i < 3; i++) {
      const holder = new THREE.Group()
      holder.rotation.y = (i * Math.PI * 2) / 3
      const seg = new THREE.Mesh(segGeo, matAnodizedTitanium)
      seg.castShadow = !isSoftwareGl
      seg.receiveShadow = !isSoftwareGl
      holder.add(seg)

      const lug = new THREE.Mesh(lugGeo, matWarmBrass)
      lug.position.set(1.52, 0.09, 0)
      holder.add(lug)

      supplyLayerGroup.add(holder)
    }

    // 3. Layer 2: Laboratory Verification Gimbal Assembly
    const labLayerGroup = new THREE.Group()
    labLayerGroup.position.y = 0.96
    rootGroup.add(labLayerGroup)

    const gimbalRingGeo = new THREE.TorusGeometry(1.16, 0.055, 20, 72)
    const vernierArmGeo = new THREE.BoxGeometry(0.28, 0.045, 0.06)
    const spruceTipGeo = new THREE.CylinderGeometry(0.035, 0.035, 0.09, 16)
    geometries.push(gimbalRingGeo, vernierArmGeo, spruceTipGeo)

    const gimbalRing = new THREE.Mesh(gimbalRingGeo, matBrushedSteel)
    gimbalRing.rotation.x = Math.PI / 2
    gimbalRing.castShadow = !isSoftwareGl
    labLayerGroup.add(gimbalRing)

    for (let i = 0; i < 4; i++) {
      const rad = (i * Math.PI) / 2
      const arm = new THREE.Mesh(vernierArmGeo, matBrushedSteel)
      arm.position.set(Math.cos(rad) * 1.0, 0, Math.sin(rad) * 1.0)
      arm.rotation.y = -rad
      labLayerGroup.add(arm)

      const tip = new THREE.Mesh(spruceTipGeo, matMineralSpruce)
      tip.position.set(Math.cos(rad) * 1.16, 0.06, Math.sin(rad) * 1.16)
      labLayerGroup.add(tip)
    }

    // 4. Layer 3: Borosilicate Specimen Vessel & Instanced Biomass Granules
    const coreLayerGroup = new THREE.Group()
    coreLayerGroup.position.y = 1.04
    rootGroup.add(coreLayerGroup)

    // Bottom & top precision turned aluminum end-caps
    const capProfile = [
      new THREE.Vector2(0, 0),
      new THREE.Vector2(0.76, 0),
      new THREE.Vector2(0.76, 0.08),
      new THREE.Vector2(0.68, 0.13),
      new THREE.Vector2(0, 0.13),
    ]
    const vesselCapGeo = new THREE.LatheGeometry(capProfile, 48)
    geometries.push(vesselCapGeo)

    const bottomCap = new THREE.Mesh(vesselCapGeo, matBrushedSteel)
    bottomCap.position.y = -0.58
    bottomCap.castShadow = !isSoftwareGl
    coreLayerGroup.add(bottomCap)

    const topCap = new THREE.Mesh(vesselCapGeo, matBrushedSteel)
    topCap.rotation.x = Math.PI
    topCap.position.y = 0.62
    topCap.castShadow = !isSoftwareGl
    coreLayerGroup.add(topCap)

    // Top spruce calibration finial + machined brass index ring
    const finialGeo = new THREE.CylinderGeometry(0.16, 0.22, 0.12, 32)
    const indexRingGeo = new THREE.TorusGeometry(0.72, 0.016, 14, 64)
    geometries.push(finialGeo, indexRingGeo)
    const finial = new THREE.Mesh(finialGeo, matMineralSpruce)
    finial.position.y = 0.68
    coreLayerGroup.add(finial)

    const topIndexRing = new THREE.Mesh(indexRingGeo, matWarmBrass)
    topIndexRing.rotation.x = Math.PI / 2
    topIndexRing.position.y = 0.54
    coreLayerGroup.add(topIndexRing)

    const bottomIndexRing = new THREE.Mesh(indexRingGeo, matWarmBrass)
    bottomIndexRing.rotation.x = Math.PI / 2
    bottomIndexRing.position.y = -0.5
    coreLayerGroup.add(bottomIndexRing)

    // Outer optical crystal chamber
    const glassGeo = new THREE.CylinderGeometry(0.69, 0.69, 1.02, 48, 1, true)
    geometries.push(glassGeo)
    const glassMesh = new THREE.Mesh(glassGeo, matGlassChamber)
    glassMesh.position.y = 0.02
    glassMesh.renderOrder = 3
    coreLayerGroup.add(glassMesh)

    // 108 Instanced Natural Biomass Granules circulating inside the glass specimen chamber
    const GRANULE_COUNT = 108
    const granuleGeo = new THREE.IcosahedronGeometry(0.055, 0)
    geometries.push(granuleGeo)
    const granuleInstanced = new THREE.InstancedMesh(granuleGeo, matGranules, GRANULE_COUNT)
    granuleInstanced.frustumCulled = false

    interface GranuleSeed {
      radius: number
      angle: number
      speed: number
      yBase: number
      yAmp: number
      phase: number
      sx: number
      sy: number
      sz: number
    }

    const granuleSeeds: GranuleSeed[] = []
    const palette = [
      new THREE.Color('#cca359'), // Golden milled rice husk
      new THREE.Color('#8f5c34'), // Screened coconut coir fibre
      new THREE.Color('#dfc9a2'), // Dry kiln mill sawdust
      new THREE.Color('#1d6148'), // Verified botanical feedstock index
      new THREE.Color('#b5893e'), // Pressed tropical peel fibre
    ]

    for (let i = 0; i < GRANULE_COUNT; i++) {
      // Deterministic golden-angle distribution (zero Math.random flicker)
      const t = (i + 0.5) / GRANULE_COUNT
      const radius = 0.12 + Math.sqrt((i * 0.6180339) % 1) * 0.44
      const angle = i * 2.3999632
      const yBase = (t - 0.5) * 0.78
      granuleSeeds.push({
        radius,
        angle,
        speed: 0.24 + ((i % 7) * 0.035),
        yBase,
        yAmp: 0.04 + (i % 5) * 0.012,
        phase: i * 0.73,
        sx: 0.75 + (i % 4) * 0.18,
        sy: 1.25 + (i % 3) * 0.26,
        sz: 0.7 + ((i + 1) % 4) * 0.16,
      })
      granuleInstanced.setColorAt(i, palette[i % palette.length])
    }
    if (granuleInstanced.instanceColor) {
      granuleInstanced.instanceColor.needsUpdate = true
    }
    coreLayerGroup.add(granuleInstanced)

    // 5. Three Orbital Exchange Arcs (TubeGeometry) + 18 Gliding Lot Capsules (InstancedMesh)
    const railGroup = new THREE.Group()
    rootGroup.add(railGroup)

    const exchangeCurves: THREE.CatmullRomCurve3[] = []
    for (let i = 0; i < 3; i++) {
      const start = stationPositions[i]
      const end = stationPositions[(i + 1) % 3]
      const midAngle = ((i * 120 + 60) * Math.PI) / 180
      const apex = new THREE.Vector3(
        Math.cos(midAngle) * 1.85,
        1.52 + (i % 2) * 0.2,
        Math.sin(midAngle) * 1.85,
      )
      const curve = new THREE.CatmullRomCurve3([start, apex, end])
      exchangeCurves.push(curve)

      const tubeGeo = new THREE.TubeGeometry(curve, 36, 0.014, 10, false)
      geometries.push(tubeGeo)
      const tubeMesh = new THREE.Mesh(tubeGeo, i === 1 ? matMineralSpruce : matWarmBrass)
      railGroup.add(tubeMesh)
    }

    const CAPSULE_COUNT = 18
    const capsuleGeo = new THREE.CapsuleGeometry(0.032, 0.075, 6, 12)
    geometries.push(capsuleGeo)
    const capsuleInstanced = new THREE.InstancedMesh(capsuleGeo, matLotCapsules, CAPSULE_COUNT)
    capsuleInstanced.frustumCulled = false
    const capsuleColors = [
      new THREE.Color('#144a37'),
      new THREE.Color('#c59b52'),
      new THREE.Color('#2c3338'),
    ]
    for (let i = 0; i < CAPSULE_COUNT; i++) {
      capsuleInstanced.setColorAt(i, capsuleColors[i % capsuleColors.length])
    }
    if (capsuleInstanced.instanceColor) {
      capsuleInstanced.instanceColor.needsUpdate = true
    }
    railGroup.add(capsuleInstanced)

    // Pre-warm shaders on GPU
    if (!isSoftwareGl) {
      renderer.compile(scene, camera)
    }

    // Animation loop state
    let frameId = 0
    let disposed = false
    let elapsed = 0
    let lastTime = performance.now()
    let explodeFactor = 0

    function updateScene(dt: number) {
      const clampedDt = Math.min(dt, 0.05)
      if (playingRef.current) {
        elapsed += clampedDt
      }

      // Smooth exponential damping for Explode / Assemble layer separation
      const targetExplode = explodedRef.current ? 1 : 0
      explodeFactor = THREE.MathUtils.damp(explodeFactor, targetExplode, 5.5, clampedDt)

      supplyLayerGroup.position.y = 0.56 - explodeFactor * 0.14
      labLayerGroup.position.y = 0.96 + explodeFactor * 0.34
      coreLayerGroup.position.y = 1.04 + explodeFactor * 0.72

      // Gentle mechanical rotations
      supplyLayerGroup.rotation.y = elapsed * 0.16
      labLayerGroup.rotation.y = -elapsed * 0.24
      labLayerGroup.rotation.z = Math.sin(elapsed * 0.45) * 0.12
      labLayerGroup.rotation.x = Math.cos(elapsed * 0.38) * 0.08
      coreLayerGroup.rotation.y = elapsed * 0.12

      // Update instanced biomass granules
      for (let i = 0; i < GRANULE_COUNT; i++) {
        const s = granuleSeeds[i]
        const theta = s.angle + elapsed * s.speed
        const y = s.yBase + Math.sin(elapsed * 0.9 + s.phase) * s.yAmp
        _tempPos.set(Math.cos(theta) * s.radius, y, Math.sin(theta) * s.radius)
        _tempEuler.set(theta * 0.7, theta * 1.1, s.phase + elapsed * 0.4)
        _tempQuat.setFromEuler(_tempEuler)
        _tempScale.set(s.sx, s.sy, s.sz)
        _tempMat4.compose(_tempPos, _tempQuat, _tempScale)
        granuleInstanced.setMatrixAt(i, _tempMat4)
      }
      granuleInstanced.instanceMatrix.needsUpdate = true

      // Update instanced lot capsules gliding along the 3 exchange conduits
      for (let i = 0; i < CAPSULE_COUNT; i++) {
        const curveIdx = i % 3
        const offset = Math.floor(i / 3) / (CAPSULE_COUNT / 3)
        const u = (offset + elapsed * 0.11) % 1
        const curve = exchangeCurves[curveIdx]
        curve.getPointAt(u, _tempPos)
        curve.getTangentAt(u, _tempTangent).normalize()
        _tempQuat.setFromUnitVectors(_upAxis, _tempTangent)
        _tempScale.set(1, 1, 1)
        _tempMat4.compose(_tempPos, _tempQuat, _tempScale)
        capsuleInstanced.setMatrixAt(i, _tempMat4)
      }
      capsuleInstanced.instanceMatrix.needsUpdate = true

      // Smooth damped camera preset transitions
      if (stageDirtyRef.current) {
        const preset =
          STAGE_PRESETS.find((p) => p.id === stageRef.current) ?? STAGE_PRESETS[0]
        camera.position.x = THREE.MathUtils.damp(
          camera.position.x,
          preset.camera[0],
          4.8,
          clampedDt,
        )
        camera.position.y = THREE.MathUtils.damp(
          camera.position.y,
          preset.camera[1],
          4.8,
          clampedDt,
        )
        camera.position.z = THREE.MathUtils.damp(
          camera.position.z,
          preset.camera[2],
          4.8,
          clampedDt,
        )
        controls.target.x = THREE.MathUtils.damp(
          controls.target.x,
          preset.target[0],
          5.2,
          clampedDt,
        )
        controls.target.y = THREE.MathUtils.damp(
          controls.target.y,
          preset.target[1],
          5.2,
          clampedDt,
        )
        controls.target.z = THREE.MathUtils.damp(
          controls.target.z,
          preset.target[2],
          5.2,
          clampedDt,
        )
        _tempVec.set(preset.camera[0], preset.camera[1], preset.camera[2])
        if (camera.position.distanceTo(_tempVec) < 0.03) {
          stageDirtyRef.current = false
        }
      }

      controls.update()
    }

    // Software WebGL GPU-fence pacing per threejs skill §2.3
    function afterDraw(cb: () => void) {
      if (disposed) return
      const gl = renderer.getContext() as WebGL2RenderingContext
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0)
      gl.flush()
      const poll = () => {
        if (disposed) {
          if (sync) gl.deleteSync(sync)
          return
        }
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS)
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5)
        } else {
          if (sync) gl.deleteSync(sync)
          frameId = window.setTimeout(cb, 80)
        }
      }
      frameId = window.setTimeout(poll, 5)
    }

    function tick() {
      if (disposed) return
      const now = performance.now()
      const dt = (now - lastTime) / 1000
      lastTime = now
      updateScene(dt)
      renderer.render(scene, camera)
      if (isSoftwareGl) {
        afterDraw(tick)
      } else {
        frameId = requestAnimationFrame(tick)
      }
    }

    // Initial synchronous draw and start loop
    updateScene(0.016)
    renderer.render(scene, camera)
    if (isSoftwareGl) {
      afterDraw(tick)
    } else {
      frameId = requestAnimationFrame(tick)
    }

    // ResizeObserver for crisp responsive viewport fitting
    const resizeObserver = new ResizeObserver((entries) => {
      if (disposed) return
      const entry = entries[0]
      if (!entry) return
      const nextW = Math.max(Math.floor(entry.contentRect.width), 280)
      const nextH = Math.max(Math.floor(entry.contentRect.height), 280)
      camera.aspect = nextW / nextH
      camera.updateProjectionMatrix()
      renderer.setSize(nextW, nextH, false)
    })
    resizeObserver.observe(container)

    // WebGL context loss safety
    const onContextLost = (event: Event) => {
      event.preventDefault()
      setContextLost(true)
    }
    const onContextRestored = () => {
      setContextLost(false)
    }
    renderer.domElement.addEventListener('webglcontextlost', onContextLost)
    renderer.domElement.addEventListener('webglcontextrestored', onContextRestored)

    return () => {
      disposed = true
      cancelAnimationFrame(frameId)
      clearTimeout(frameId)
      resizeObserver.disconnect()
      controls.removeEventListener('start', onControlStart)
      controls.dispose()
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost)
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored)

      for (const g of geometries) g.dispose()
      for (const m of materials) m.dispose()
      for (const t of textures) t.dispose()
      envTarget.dispose()
      renderer.dispose()

      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement)
      }
    }
  }, [webglProbe])

  const currentStageMeta =
    STAGE_PRESETS.find((stage) => stage.id === activeStage) ?? STAGE_PRESETS[0]

  const showFallback = !webglProbe.supported || rendererFailed || contextLost

  const currentStageIndex = Math.max(
    1,
    STAGE_PRESETS.findIndex((stage) => stage.id === activeStage) + 1,
  )

  return (
    <div className="relative flex h-[430px] w-full flex-col overflow-hidden rounded-[6px] border border-[#e2dcd1] bg-[#f4f0e8] sm:h-[480px] lg:h-[520px]">
      {/* Top-Left Minimal Architectural Readout (No viewport center occlusion) */}
      <div
        className={`pointer-events-none absolute top-3.5 left-4 z-10 max-w-[68%] space-y-0.5 ${
          showFallback ? 'rounded-[4px] bg-white/92 px-3 py-2 border border-[#e2dcd1]' : ''
        }`}
      >
        <p className="font-mono text-[11px] font-medium text-[#144a37]">
          Circular Valorisation Model
        </p>
        <p className="text-xs leading-snug text-[#454b46]">{currentStageMeta.spec}</p>
      </div>

      {/* Top-Right Quiet Precision Index */}
      {!showFallback && (
        <div className="pointer-events-none absolute top-3.5 right-4 z-10 hidden text-right sm:block">
          <p className="font-mono text-[10px] font-medium text-[#151916] tabular-nums">
            0{currentStageIndex} / 0{STAGE_PRESETS.length}
          </p>
          <p className="font-mono text-[10px] text-[#696f68]">Drag to orbit</p>
        </div>
      )}

      {/* Isolated WebGL Canvas Mount or Graceful Photographic Fallback */}
      {showFallback ? (
        <div className="relative h-full w-full">
          <img
            src="/images/hero-agriculture.jpg"
            alt="Sunlit industrial biomass warehouse with bulk golden rice husk storage bays and concrete floor"
            width={1600}
            height={900}
            loading="eager"
            fetchPriority="high"
            decoding="async"
            referrerPolicy="no-referrer"
            className="h-full w-full object-cover"
          />
        </div>
      ) : (
        <div ref={mountRef} className="h-full w-full cursor-grab active:cursor-grabbing" />
      )}

      {/* Collapsible Bottom Control Dock (Solid surface, zero backdrop-filter over WebGL) */}
      {!showFallback && (
        <div className="pointer-events-none absolute inset-x-0 bottom-3 z-10 flex flex-col items-center px-3">
          <button
            type="button"
            onClick={() => setDockCollapsed((prev) => !prev)}
            aria-expanded={!dockCollapsed}
            className="pointer-events-auto mb-1.5 inline-flex items-center gap-1 rounded-[3px] border border-[#d8d0c3] bg-[#fcfbf8]/95 px-2.5 py-1 font-mono text-[10px] font-medium text-[#454b46] hover:text-[#151916] cursor-pointer"
          >
            {dockCollapsed ? (
              <>
                <ChevronUp className="h-3 w-3" aria-hidden="true" />
                <span>Show controls</span>
              </>
            ) : (
              <>
                <ChevronDown className="h-3 w-3" aria-hidden="true" />
                <span>Hide controls</span>
              </>
            )}
          </button>

          {!dockCollapsed && (
            <div
              role="toolbar"
              aria-label="3D model inspection controls"
              className="pointer-events-auto flex max-w-full flex-wrap items-center justify-center gap-1 rounded-[4px] border border-[#d8d0c3] bg-[#fcfbf8]/95 p-1"
            >
              {STAGE_PRESETS.map((stage) => {
                const isActive = activeStage === stage.id
                return (
                  <button
                    key={stage.id}
                    type="button"
                    aria-pressed={isActive}
                    onClick={() => setActiveStage(stage.id)}
                    className={`min-h-8 shrink-0 whitespace-nowrap rounded-[3px] px-2.5 py-1 text-[11px] font-medium transition-colors cursor-pointer ${
                      isActive
                        ? 'bg-[#151916] text-white'
                        : 'text-[#454b46] hover:bg-[#efeae0] hover:text-[#151916]'
                    }`}
                  >
                    {stage.label}
                  </button>
                )
              })}

              <span className="mx-0.5 hidden h-4 w-px bg-[#e2dcd1] sm:inline-block" aria-hidden="true" />

              <button
                type="button"
                aria-pressed={exploded}
                onClick={() => setExploded((prev) => !prev)}
                className={`inline-flex min-h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-[3px] px-2.5 py-1 text-[11px] font-medium transition-colors cursor-pointer ${
                  exploded
                    ? 'bg-[#144a37] text-white'
                    : 'text-[#454b46] hover:bg-[#efeae0] hover:text-[#151916]'
                }`}
              >
                <Layers className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{exploded ? 'Assemble' : 'Explode'}</span>
              </button>

              <button
                type="button"
                onClick={() => setIsPlaying((prev) => !prev)}
                aria-label={isPlaying ? 'Pause 3D animation' : 'Play 3D animation'}
                title={isPlaying ? 'Pause animation' : 'Play animation'}
                className="inline-flex min-h-8 min-w-8 shrink-0 items-center justify-center rounded-[3px] text-[#454b46] hover:bg-[#efeae0] hover:text-[#151916] cursor-pointer"
              >
                {isPlaying ? (
                  <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <Play className="h-3.5 w-3.5" aria-hidden="true" />
                )}
              </button>

              <button
                type="button"
                onClick={() => {
                  setActiveStage('overview')
                  setExploded(false)
                  resetViewRef.current?.()
                }}
                aria-label="Reset camera view"
                title="Reset view"
                className="inline-flex min-h-8 min-w-8 shrink-0 items-center justify-center rounded-[3px] text-[#454b46] hover:bg-[#efeae0] hover:text-[#151916] cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
