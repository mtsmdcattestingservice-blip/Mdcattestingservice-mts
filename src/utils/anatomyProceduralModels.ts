import * as THREE from 'three';
import type { AnatomyGeometryKey, AnatomyOrganRecord } from '../types/mts';

export type BodyLayerKey =
  | 'skeleton'
  | 'respiratory'
  | 'cardiovascular'
  | 'nervous'
  | 'digestive'
  | 'urinary'
  | 'endocrine'
  | 'sensory'
  | 'muscular'
  | 'reproductive'
  | 'integumentary';

export interface BodyLayerMeta {
  key: BodyLayerKey;
  label: string;
  colorHex: string;
  defaultVisible: boolean;
}

export const BODY_LAYER_CATALOG: BodyLayerMeta[] = [
  { key: 'skeleton', label: 'Skeleton', colorHex: '#E5DEC9', defaultVisible: true },
  { key: 'respiratory', label: 'Respiratory', colorHex: '#FB7185', defaultVisible: true },
  { key: 'cardiovascular', label: 'Cardiovascular', colorHex: '#DC2626', defaultVisible: true },
  { key: 'nervous', label: 'Nervous', colorHex: '#F472B6', defaultVisible: true },
  { key: 'digestive', label: 'Digestive', colorHex: '#C2410C', defaultVisible: true },
  { key: 'urinary', label: 'Urinary', colorHex: '#D97706', defaultVisible: true },
  { key: 'endocrine', label: 'Endocrine', colorHex: '#8B5CF6', defaultVisible: true },
  { key: 'sensory', label: 'Sensory', colorHex: '#0EA5E9', defaultVisible: true },
  { key: 'reproductive', label: 'Reproductive', colorHex: '#EC4899', defaultVisible: true },
  { key: 'muscular', label: 'Muscles', colorHex: '#B91C1C', defaultVisible: false },
  { key: 'integumentary', label: 'Skin Layer', colorHex: '#E8B89A', defaultVisible: false },
];

export interface StructureAnchor {
  id: string;
  name: string;
  colorHex: string;
  localPos: THREE.Vector3;
}

export interface FlowParticleTrack {
  mesh: THREE.Mesh;
  curve: THREE.CatmullRomCurve3;
  offset: number;
  speed: number;
}

export interface OrganAnimRefs {
  geometryKey: AnatomyGeometryKey;
  breathTargets: THREE.Object3D[];
  diaphragm?: THREE.Object3D;
  atriaTargets: THREE.Object3D[];
  ventricleTargets: THREE.Object3D[];
  waveTargets: THREE.Object3D[];
  actinLeft?: THREE.Object3D;
  actinRight?: THREE.Object3D;
  lensTarget?: THREE.Object3D;
  tympanicTarget?: THREE.Object3D;
  particles: FlowParticleTrack[];
}

export interface FullBodyOrganAnchor {
  geometryKey: AnatomyGeometryKey;
  layerKey: BodyLayerKey;
  center: THREE.Vector3;
  radius: number;
  group: THREE.Group;
  label: string;
}

export interface FullBodyBuildResult {
  root: THREE.Group;
  layerGroups: Record<BodyLayerKey, THREE.Group>;
  organAnchors: Partial<Record<AnatomyGeometryKey, FullBodyOrganAnchor>>;
  animRefs: {
    lungsGroup?: THREE.Object3D;
    diaphragm?: THREE.Object3D;
    heartGroup?: THREE.Object3D;
    stomachGroup?: THREE.Object3D;
    particles: FlowParticleTrack[];
  };
}

export function mapGeometryKeyToLayer(key: AnatomyGeometryKey): BodyLayerKey {
  switch (key) {
    case 'lungs':
      return 'respiratory';
    case 'heart':
      return 'cardiovascular';
    case 'brain':
      return 'nervous';
    case 'liver':
    case 'stomach':
    case 'pancreas':
    case 'intestines':
      return 'digestive';
    case 'kidney':
      return 'urinary';
    case 'endocrine':
      return 'endocrine';
    case 'eye':
    case 'ear':
      return 'sensory';
    case 'skeletal':
      return 'skeleton';
    case 'muscular':
      return 'muscular';
    case 'reproductive':
      return 'reproductive';
    case 'skin':
      return 'integumentary';
    default:
      return 'skeleton';
  }
}

export function getPhysiologyPhaseDescription(key: AnatomyGeometryKey, phase: number): {
  title: string;
  detail: string;
} {
  const norm = ((phase % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
  const pct = norm / (Math.PI * 2);
  switch (key) {
    case 'lungs':
      return pct < 0.48
        ? {
            title: 'Inspiration (Active)',
            detail: 'Diaphragm flattens downward, external intercostals elevate ribs, intrathoracic volume rises, O2 flows into alveoli.',
          }
        : {
            title: 'Expiration (Passive Recoil)',
            detail: 'Diaphragm domes upward, elastic lung recoil decreases thoracic volume, CO2-rich alveolar air flows outward.',
          };
    case 'heart':
      if (pct < 0.25) {
        return {
          title: 'Atrial Systole (0.1s)',
          detail: 'SA node fires; atria contract to top off ventricular end-diastolic volume through open AV valves.',
        };
      }
      if (pct < 0.6) {
        return {
          title: 'Ventricular Systole (0.3s)',
          detail: 'AV valves close (S1 "Lub"); ventricles eject blood through semilunar valves into aorta & pulmonary trunk.',
        };
      }
      return {
        title: 'Joint Diastole (0.4s)',
        detail: 'Semilunar valves snap shut (S2 "Dub"); chambers relax and refill passively from vena cavae & pulmonary veins.',
      };
    case 'kidney':
      return pct < 0.5
        ? {
            title: 'Glomerular Ultrafiltration',
            detail: 'High hydrostatic pressure in glomerular capillaries drives plasma filtrate (~125 mL/min GFR) into Bowman capsule.',
          }
        : {
            title: 'Medullary Counter-Current & Collecting',
            detail: 'Loop of Henle builds osmotic gradient; ADH-regulated collecting ducts concentrate urine into renal pelvis & ureter.',
          };
    case 'stomach':
    case 'intestines':
    case 'liver':
    case 'pancreas':
      return pct < 0.5
        ? {
            title: 'Peristaltic Propulsion & Mixing',
            detail: 'Circular smooth muscle contracts behind bolus while longitudinal muscle shortens ahead, advancing chyme.',
          }
        : {
            title: 'Enzymatic Digestion & Absorption',
            detail: 'Digestive secretions (HCl, pepsin, bile, pancreatic amylase/lipase/trypsin) break macromolecules for villous absorption.',
          };
    case 'brain':
      return pct < 0.5
        ? {
            title: 'Depolarization & Saltatory Conduction',
            detail: 'Voltage-gated Na+ channels open (+30 mV peak); action potential leaps across Nodes of Ranvier along myelinated tracts.',
          }
        : {
            title: 'Repolarization & Synaptic Transmission',
            detail: 'K+ efflux restores -70 mV resting potential; Ca2+ triggers neurotransmitter release across synaptic cleft.',
          };
    case 'muscular':
    case 'skeletal':
      return pct < 0.5
        ? {
            title: 'Sliding-Filament Contraction',
            detail: 'Ca2+ binds troponin, exposing actin sites; myosin cross-bridges hydrolyze ATP and pull thin actin filaments inward (H-zone narrows).',
          }
        : {
            title: 'ATP Detachment & Sarcomere Relaxation',
            detail: 'Fresh ATP detaches myosin heads; sarcoplasmic reticulum actively pumps Ca2+ back, restoring sarcomere length.',
          };
    case 'eye':
      return pct < 0.5
        ? {
            title: 'Near Vision Accommodation',
            detail: 'Ciliary muscles contract, suspensory ligaments relax, elastic lens thickens to focus diverging light rays on fovea.',
          }
        : {
            title: 'Distant Vision Focus',
            detail: 'Ciliary muscles relax, zonular fibers pull taut, flattening the lens to converge parallel rays sharply onto retina.',
          };
    case 'ear':
      return pct < 0.5
        ? {
            title: 'Acoustic Wave & Ossicle Amplification',
            detail: 'Sound waves vibrate tympanic membrane; malleus-incus-stapes lever system amplifies force onto oval window.',
          }
        : {
            title: 'Cochlear Mechanotransduction',
            detail: 'Perilymph fluid waves bend basilar membrane & Organ of Corti hair cells, firing auditory nerve impulses.',
          };
    default:
      return {
        title: 'Active Physiological Cycle',
        detail: 'Real-time functional circulation and tissue activity synchronized with PM&DC 2026 MDCAT physiology.',
      };
  }
}

function makeStandardMat(
  hex: string,
  roughness = 0.44,
  metalness = 0.04,
  options?: { transparent?: boolean; opacity?: number; side?: THREE.Side }
): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color: new THREE.Color(hex),
    roughness,
    metalness,
    transparent: options?.transparent ?? false,
    opacity: options?.opacity ?? 1,
    side: options?.side ?? THREE.FrontSide,
  });
}

function createTubeMesh(
  points: [number, number, number][],
  radius: number,
  mat: THREE.Material,
  tubularSegments = 28,
  radialSegments = 12
): { mesh: THREE.Mesh; curve: THREE.CatmullRomCurve3 } {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(p[0], p[1], p[2])));
  const geo = new THREE.TubeGeometry(curve, tubularSegments, radius, radialSegments, false);
  return { mesh: new THREE.Mesh(geo, mat), curve };
}

function addParticlesOnCurve(
  parent: THREE.Group,
  curve: THREE.CatmullRomCurve3,
  count: number,
  colorHex: string,
  radius: number,
  speed: number,
  particlesOut: FlowParticleTrack[],
  structureId: string
) {
  const mat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(colorHex),
    emissive: new THREE.Color(colorHex),
    emissiveIntensity: 0.45,
    roughness: 0.25,
    metalness: 0.05,
  });
  const geo = new THREE.SphereGeometry(radius, 10, 8);
  for (let i = 0; i < count; i++) {
    const m = new THREE.Mesh(geo, mat);
    const offset = i / count;
    curve.getPointAt(offset, m.position);
    m.userData = { structureId, isParticle: true };
    parent.add(m);
    particlesOut.push({ mesh: m, curve, offset, speed });
  }
}

export function createOrganCompositeGroup(organ: AnatomyOrganRecord): {
  root: THREE.Group;
  animRefs: OrganAnimRefs;
  anchors: StructureAnchor[];
} {
  const root = new THREE.Group();
  const s = organ.structures;
  const sid = (idx: number) => s[Math.min(idx, Math.max(0, s.length - 1))]?.id || 'primary';
  const scolor = (idx: number, fallback: string) =>
    s[Math.min(idx, Math.max(0, s.length - 1))]?.colorHex || fallback;

  const animRefs: OrganAnimRefs = {
    geometryKey: organ.geometryKey,
    breathTargets: [],
    atriaTargets: [],
    ventricleTargets: [],
    waveTargets: [],
    particles: [],
  };

  const anchorMap = new Map<string, { sum: THREE.Vector3; count: number }>();
  const registerAnchor = (structureId: string, pos: THREE.Vector3) => {
    const existing = anchorMap.get(structureId);
    if (existing) {
      existing.sum.add(pos);
      existing.count += 1;
    } else {
      anchorMap.set(structureId, { sum: pos.clone(), count: 1 });
    }
  };

  const addPart = (
    mesh: THREE.Mesh,
    structureId: string,
    pos: [number, number, number] = [0, 0, 0],
    rot?: [number, number, number],
    scale?: [number, number, number]
  ) => {
    mesh.position.set(pos[0], pos[1], pos[2]);
    if (rot) mesh.rotation.set(rot[0], rot[1], rot[2]);
    if (scale) mesh.scale.set(scale[0], scale[1], scale[2]);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.userData = { structureId };
    root.add(mesh);
    registerAnchor(structureId, new THREE.Vector3(pos[0], pos[1], pos[2]));
    return mesh;
  };

  switch (organ.geometryKey) {
    case 'lungs': {
      const tracheaId = sid(0);
      const rightLungId = sid(1);
      const leftLungId = sid(2);
      const bronchiId = sid(3);
      const alveoliId = sid(4);
      const diaphragmId = sid(5);

      const tracheaMat = makeStandardMat(scolor(0, '#60A5FA'), 0.36);
      addPart(new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.19, 1.38, 24), tracheaMat), tracheaId, [0, 1.18, 0]);
      // 9 C-shaped hyaline cartilage rings
      const ringMat = makeStandardMat('#BAE6FD', 0.28);
      for (let i = 0; i < 9; i++) {
        addPart(
          new THREE.Mesh(new THREE.TorusGeometry(0.195, 0.025, 10, 24, Math.PI * 1.68), ringMat),
          tracheaId,
          [0, 0.56 + i * 0.145, 0],
          [Math.PI / 2, 0, Math.PI * 0.66]
        );
      }

      // Curved bifurcating primary & lobar bronchi
      const bronMat = makeStandardMat(scolor(3, '#38BDF8'), 0.38);
      const rightBron = createTubeMesh(
        [
          [0, 0.52, 0],
          [-0.36, 0.34, 0.02],
          [-0.78, 0.05, 0.06],
        ],
        0.105,
        bronMat
      );
      addPart(rightBron.mesh, bronchiId);
      const leftBron = createTubeMesh(
        [
          [0, 0.52, 0],
          [0.4, 0.3, 0.02],
          [0.84, -0.02, 0.06],
        ],
        0.095,
        bronMat
      );
      addPart(leftBron.mesh, bronchiId);

      // Right lung (3 sculpted lobes: superior, middle, inferior)
      const rLungGroup = new THREE.Group();
      const rMat = makeStandardMat(scolor(1, '#FB7185'), 0.48);
      const rParts: Array<{ pos: [number, number, number]; scale: [number, number, number]; rot: [number, number, number] }> = [
        { pos: [-0.88, 0.46, 0], scale: [0.78, 0.96, 0.72], rot: [0, 0, 0.18] },
        { pos: [-0.94, -0.14, 0.06], scale: [0.88, 0.76, 0.78], rot: [0, 0, 0.06] },
        { pos: [-0.9, -0.68, -0.04], scale: [0.92, 0.74, 0.82], rot: [0, 0, -0.06] },
      ];
      rParts.forEach((p) => {
        const m = new THREE.Mesh(new THREE.SphereGeometry(0.62, 28, 22), rMat);
        m.position.set(...p.pos);
        m.scale.set(...p.scale);
        m.rotation.set(...p.rot);
        m.castShadow = true;
        m.receiveShadow = true;
        m.userData = { structureId: rightLungId };
        rLungGroup.add(m);
        registerAnchor(rightLungId, new THREE.Vector3(...p.pos));
      });
      root.add(rLungGroup);
      animRefs.breathTargets.push(rLungGroup);

      // Left lung (2 sculpted lobes with cardiac notch)
      const lLungGroup = new THREE.Group();
      const lMat = makeStandardMat(scolor(2, '#F43F5E'), 0.48);
      const lParts: Array<{ pos: [number, number, number]; scale: [number, number, number]; rot: [number, number, number] }> = [
        { pos: [0.88, 0.4, 0], scale: [0.76, 1.08, 0.72], rot: [0, 0, -0.16] },
        { pos: [0.96, -0.52, -0.03], scale: [0.84, 0.88, 0.78], rot: [0, 0, 0.1] },
      ];
      lParts.forEach((p) => {
        const m = new THREE.Mesh(new THREE.SphereGeometry(0.6, 28, 22), lMat);
        m.position.set(...p.pos);
        m.scale.set(...p.scale);
        m.rotation.set(...p.rot);
        m.castShadow = true;
        m.receiveShadow = true;
        m.userData = { structureId: leftLungId };
        lLungGroup.add(m);
        registerAnchor(leftLungId, new THREE.Vector3(...p.pos));
      });
      root.add(lLungGroup);
      animRefs.breathTargets.push(lLungGroup);

      // Alveolar sacs cutaway window
      const alvMat = makeStandardMat(scolor(4, '#F59E0B'), 0.34);
      const alvOffsets: [number, number, number][] = [
        [-0.78, -0.36, 0.56],
        [-0.64, -0.48, 0.58],
        [-0.86, -0.54, 0.54],
        [0.82, -0.32, 0.54],
        [0.95, -0.44, 0.55],
      ];
      alvOffsets.forEach((pos) => {
        addPart(new THREE.Mesh(new THREE.SphereGeometry(0.13, 16, 14), alvMat), alveoliId, pos);
      });

      // Dome-shaped Diaphragm (flattens on inspiration)
      const diaMat = makeStandardMat(scolor(5, '#10B981'), 0.46, 0.04, { side: THREE.DoubleSide });
      const dia = addPart(
        new THREE.Mesh(new THREE.SphereGeometry(1.52, 32, 18, 0, Math.PI * 2, 0, Math.PI * 0.42), diaMat),
        diaphragmId,
        [0, -1.86, 0],
        [0, 0, 0],
        [1.06, 0.56, 0.64]
      );
      animRefs.diaphragm = dia;

      // Animated O2 airflow particles down trachea -> left & right bronchi
      const rightAir = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 1.85, 0.24),
        new THREE.Vector3(0, 0.68, 0.24),
        new THREE.Vector3(-0.42, 0.26, 0.32),
        new THREE.Vector3(-0.78, -0.36, 0.56),
      ]);
      const leftAir = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 1.85, 0.24),
        new THREE.Vector3(0, 0.68, 0.24),
        new THREE.Vector3(0.45, 0.22, 0.32),
        new THREE.Vector3(0.86, -0.34, 0.56),
      ]);
      addParticlesOnCurve(root, rightAir, 5, '#38BDF8', 0.055, 0.26, animRefs.particles, tracheaId);
      addParticlesOnCurve(root, leftAir, 5, '#38BDF8', 0.055, 0.26, animRefs.particles, tracheaId);
      break;
    }

    case 'heart': {
      const ra = addPart(
        new THREE.Mesh(new THREE.SphereGeometry(0.56, 26, 22), makeStandardMat(scolor(0, '#3B82F6'), 0.38)),
        sid(0),
        [-0.5, 0.48, 0.08],
        [0, 0, 0.18],
        [0.92, 0.96, 0.82]
      );
      const la = addPart(
        new THREE.Mesh(new THREE.SphereGeometry(0.52, 26, 22), makeStandardMat(scolor(2, '#F43F5E'), 0.38)),
        sid(2),
        [0.46, 0.5, -0.12],
        [0, 0, -0.14],
        [0.94, 0.9, 0.82]
      );
      animRefs.atriaTargets.push(ra, la);

      const rv = addPart(
        new THREE.Mesh(new THREE.ConeGeometry(0.65, 1.38, 28), makeStandardMat(scolor(1, '#2563EB'), 0.4)),
        sid(1),
        [-0.28, -0.48, 0.16],
        [Math.PI, 0, -0.28],
        [0.92, 1.0, 0.78]
      );
      const lv = addPart(
        new THREE.Mesh(new THREE.ConeGeometry(0.75, 1.58, 30), makeStandardMat(scolor(3, '#DC2626'), 0.36)),
        sid(3),
        [0.32, -0.52, -0.02],
        [Math.PI, 0, 0.26],
        [0.96, 1.05, 0.88]
      );
      animRefs.ventricleTargets.push(rv, lv);

      // Aortic Arch + 3 superior arterial branches
      const aortaMat = makeStandardMat(scolor(4, '#EF4444'), 0.32);
      const aorta = createTubeMesh(
        [
          [0.14, 0.32, 0.04],
          [0.24, 1.02, 0.02],
          [-0.08, 1.44, -0.06],
          [-0.44, 1.15, -0.26],
          [-0.36, -0.85, -0.36],
        ],
        0.15,
        aortaMat,
        36
      );
      addPart(aorta.mesh, sid(4));
      addPart(new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.065, 0.45, 14), aortaMat), sid(4), [0.14, 1.54, -0.02], [0, 0, -0.12]);
      addPart(new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 0.45, 14), aortaMat), sid(4), [-0.04, 1.62, -0.06], [0, 0, 0.04]);
      addPart(new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 0.42, 14), aortaMat), sid(4), [-0.22, 1.56, -0.12], [0, 0, 0.22]);

      // Superior Vena Cava & Pulmonary Trunk
      const venaMat = makeStandardMat(scolor(5, '#1D4ED8'), 0.36);
      const svc = createTubeMesh(
        [
          [-0.64, 1.55, 0.04],
          [-0.6, 0.98, 0.05],
          [-0.5, 0.5, 0.08],
        ],
        0.14,
        venaMat
      );
      addPart(svc.mesh, sid(5));
      const pulm = createTubeMesh(
        [
          [-0.18, 0.24, 0.32],
          [-0.04, 0.85, 0.28],
          [0.42, 1.05, 0.14],
        ],
        0.12,
        makeStandardMat('#6366F1', 0.36)
      );
      addPart(pulm.mesh, sid(4));

      // Animated Red Oxygenated & Blue Deoxygenated blood particles
      addParticlesOnCurve(root, aorta.curve, 6, '#FCA5A5', 0.06, 0.36, animRefs.particles, sid(4));
      addParticlesOnCurve(root, svc.curve, 4, '#60A5FA', 0.06, 0.32, animRefs.particles, sid(5));
      break;
    }

    case 'kidney': {
      const cortexMat = makeStandardMat(scolor(0, '#B45309'), 0.46);
      addPart(new THREE.Mesh(new THREE.SphereGeometry(0.86, 30, 24), cortexMat), sid(0), [-0.24, 0.56, 0], [0, 0, 0.26], [0.8, 0.96, 0.62]);
      addPart(new THREE.Mesh(new THREE.SphereGeometry(0.92, 30, 24), cortexMat), sid(0), [-0.42, -0.04, 0], [0, 0, 0], [0.78, 1.08, 0.65]);
      addPart(new THREE.Mesh(new THREE.SphereGeometry(0.84, 30, 24), cortexMat), sid(0), [-0.2, -0.64, 0], [0, 0, -0.26], [0.8, 0.94, 0.62]);

      const pyrMat = makeStandardMat(scolor(1, '#DC2626'), 0.4);
      [-0.95, -0.48, 0, 0.48, 0.95].forEach((ang) => {
        addPart(
          new THREE.Mesh(new THREE.ConeGeometry(0.17, 0.4, 16), pyrMat),
          sid(1),
          [-0.45 + Math.cos(ang) * 0.25, Math.sin(ang) * 0.85, 0.4],
          [0, 0, ang - Math.PI / 2]
        );
      });

      // Renal pelvis + curved ureter
      addPart(new THREE.Mesh(new THREE.SphereGeometry(0.35, 22, 18), makeStandardMat(scolor(2, '#F59E0B'), 0.36)), sid(2), [0.28, -0.06, 0.1], [0, 0, 0], [1.0, 1.25, 0.7]);
      const ureter = createTubeMesh(
        [
          [0.34, -0.18, 0.08],
          [0.58, -0.78, 0.05],
          [0.64, -1.75, 0.04],
        ],
        0.095,
        makeStandardMat(scolor(3, '#FBBF24'), 0.36)
      );
      addPart(ureter.mesh, sid(3));

      const rArt = createTubeMesh(
        [
          [1.25, 0.32, 0.16],
          [0.65, 0.26, 0.16],
          [0.12, 0.16, 0.14],
        ],
        0.095,
        makeStandardMat('#EF4444', 0.32)
      );
      addPart(rArt.mesh, sid(4));
      const rVein = createTubeMesh(
        [
          [0.12, -0.04, -0.14],
          [0.65, -0.02, -0.14],
          [1.25, 0.02, -0.14],
        ],
        0.11,
        makeStandardMat('#2563EB', 0.32)
      );
      addPart(rVein.mesh, sid(4));

      // Filtration & urine flow particles
      addParticlesOnCurve(root, rArt.curve, 4, '#FCA5A5', 0.055, 0.34, animRefs.particles, sid(4));
      addParticlesOnCurve(root, ureter.curve, 5, '#FDE047', 0.055, 0.28, animRefs.particles, sid(3));
      break;
    }

    case 'brain': {
      const leftHemi = makeStandardMat(scolor(0, '#F472B6'), 0.52);
      const rightHemi = makeStandardMat(scolor(0, '#EC4899'), 0.52);
      addPart(new THREE.Mesh(new THREE.SphereGeometry(0.92, 32, 24), leftHemi), sid(0), [-0.46, 0.44, 0.06], [0, 0, 0.08], [0.72, 0.92, 1.2]);
      addPart(new THREE.Mesh(new THREE.SphereGeometry(0.92, 32, 24), rightHemi), sid(0), [0.46, 0.44, 0.06], [0, 0, -0.08], [0.72, 0.92, 1.2]);

      // Sculpted cortical gyri bands for visual realism
      const gyriMat = makeStandardMat('#F9A8D4', 0.48);
      for (let i = 0; i < 4; i++) {
        const z = -0.62 + i * 0.42;
        addPart(new THREE.Mesh(new THREE.TorusGeometry(0.52, 0.085, 10, 24, Math.PI), gyriMat), sid(0), [-0.48, 0.55, z], [0.2, 0.3, 0.25]);
        addPart(new THREE.Mesh(new THREE.TorusGeometry(0.52, 0.085, 10, 24, Math.PI), gyriMat), sid(0), [0.48, 0.55, z], [0.2, -0.3, -0.25]);
      }

      addPart(new THREE.Mesh(new THREE.SphereGeometry(0.42, 22, 18), makeStandardMat(scolor(1, '#A855F7'), 0.38)), sid(1), [0, 0.14, 0.02], [0, 0, 0], [1.12, 0.72, 1.0]);
      addPart(new THREE.Mesh(new THREE.SphereGeometry(0.5, 26, 20), makeStandardMat(scolor(2, '#F59E0B'), 0.48)), sid(2), [0, -0.36, -0.68], [0, 0, 0], [1.34, 0.76, 0.85]);
      addPart(new THREE.Mesh(new THREE.SphereGeometry(0.32, 20, 18), makeStandardMat(scolor(3, '#38BDF8'), 0.4)), sid(3), [0, -0.44, -0.02], [0, 0, 0], [0.95, 0.85, 0.95]);

      const stem = createTubeMesh(
        [
          [0, 0.48, 0.35],
          [0, 0.06, 0.02],
          [0, -0.46, -0.02],
          [0, -1.55, -0.18],
        ],
        0.18,
        makeStandardMat(scolor(3, '#0EA5E9'), 0.4)
      );
      addPart(stem.mesh, sid(3));
      // Action potential impulse pulses along neural tract
      addParticlesOnCurve(root, stem.curve, 6, '#FDE047', 0.065, 0.45, animRefs.particles, sid(3));
      break;
    }

    case 'liver': {
      // Wedge-shaped right & left hepatic lobes + gallbladder + portal triad
      const rLobeMat = makeStandardMat(scolor(0, '#991B1B'), 0.42);
      const lLobeMat = makeStandardMat(scolor(1, '#B91C1C'), 0.44);
      addPart(new THREE.Mesh(new THREE.SphereGeometry(0.95, 30, 24), rLobeMat), sid(0), [-0.52, 0.18, 0], [0, 0, 0.28], [1.05, 0.84, 0.78]);
      addPart(new THREE.Mesh(new THREE.ConeGeometry(0.74, 1.55, 28), lLobeMat), sid(1), [0.64, 0.34, 0.04], [0, 0, -1.18], [0.78, 1.0, 0.65]);
      // Falciform ligament
      addPart(new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.85, 0.68), makeStandardMat('#F1F5F9', 0.55)), sid(1), [0.1, 0.25, 0.35], [0, 0, -0.15]);
      // Emerald Gallbladder
      addPart(new THREE.Mesh(new THREE.SphereGeometry(0.28, 22, 18), makeStandardMat(scolor(2, '#16A34A'), 0.32)), sid(2), [-0.42, -0.58, 0.26], [0, 0, 0.4], [0.75, 1.28, 0.72]);
      // Common bile duct & Hepatic portal vein
      const bileDuct = createTubeMesh(
        [
          [-0.42, -0.52, 0.24],
          [-0.14, -0.82, 0.18],
          [0.05, -1.45, 0.14],
        ],
        0.065,
        makeStandardMat('#22C55E', 0.34)
      );
      addPart(bileDuct.mesh, sid(2));
      const portalVein = createTubeMesh(
        [
          [0.24, -1.45, -0.16],
          [0.05, -0.68, -0.12],
          [-0.35, 0.05, -0.05],
        ],
        0.12,
        makeStandardMat(scolor(3, '#4F46E5'), 0.36)
      );
      addPart(portalVein.mesh, sid(3));
      addParticlesOnCurve(root, bileDuct.curve, 4, '#86EFAC', 0.048, 0.26, animRefs.particles, sid(2));
      addParticlesOnCurve(root, portalVein.curve, 5, '#818CF8', 0.055, 0.32, animRefs.particles, sid(3));
      break;
    }

    case 'stomach': {
      // J-shaped muscular stomach with esophagus, fundus, body, pylorus, C-shaped duodenum
      const stMat = makeStandardMat(scolor(0, '#EA580C'), 0.44);
      const jCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.15, 1.55, 0),
        new THREE.Vector3(-0.22, 0.92, 0.02),
        new THREE.Vector3(-0.62, 0.32, 0.08),
        new THREE.Vector3(-0.56, -0.45, 0.1),
        new THREE.Vector3(0.08, -0.78, 0.06),
        new THREE.Vector3(0.68, -0.42, 0.02),
        new THREE.Vector3(1.06, -0.76, -0.05),
      ]);
      // Sculpted segments for peristaltic animation
      const radii = [0.16, 0.48, 0.62, 0.54, 0.38, 0.24, 0.19];
      radii.forEach((rad, i) => {
        const pt = jCurve.getPointAt(i / (radii.length - 1));
        const stId = i === 0 ? sid(0) : i <= 2 ? sid(1) : i <= 4 ? sid(2) : sid(3);
        const col = i === 0 ? scolor(0, '#F97316') : i <= 2 ? scolor(1, '#EA580C') : i <= 4 ? scolor(2, '#C2410C') : scolor(3, '#D97706');
        const m = addPart(
          new THREE.Mesh(new THREE.SphereGeometry(rad, 24, 20), makeStandardMat(col, 0.44)),
          stId,
          [pt.x, pt.y, pt.z],
          [0, 0, 0],
          [1.08, 1.0, 0.85]
        );
        animRefs.waveTargets.push(m);
      });
      // Smooth continuous J-shell connecting body
      const shell = createTubeMesh(
        jCurve.getPoints(10).map((v) => [v.x, v.y, v.z]),
        0.24,
        stMat,
        40,
        16
      );
      addPart(shell.mesh, sid(1));
      addParticlesOnCurve(root, jCurve, 6, '#FDE047', 0.07, 0.24, animRefs.particles, sid(2));
      break;
    }

    case 'pancreas': {
      // Lobulated retroperitoneal head-neck-body-tail + main pancreatic duct + islets + duodenal C-loop
      const glandMat = makeStandardMat(scolor(0, '#EAB308'), 0.48);
      const spineCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.92, -0.35, 0.04),
        new THREE.Vector3(-0.35, -0.14, 0.08),
        new THREE.Vector3(0.32, 0.06, 0.04),
        new THREE.Vector3(0.95, 0.28, -0.02),
        new THREE.Vector3(1.38, 0.42, -0.08),
      ]);
      const segRadii = [0.46, 0.36, 0.32, 0.26, 0.18];
      segRadii.forEach((r, idx) => {
        const pt = spineCurve.getPointAt(idx / (segRadii.length - 1));
        const m = addPart(new THREE.Mesh(new THREE.SphereGeometry(r, 22, 18), glandMat), sid(idx < 2 ? 0 : 1), [pt.x, pt.y, pt.z], [0, 0, 0], [1.2, 0.9, 0.72]);
        animRefs.waveTargets.push(m);
      });
      // Main Pancreatic Duct (Wirsung)
      const duct = createTubeMesh(
        [
          [1.32, 0.4, 0.26],
          [0.45, 0.12, 0.28],
          [-0.45, -0.16, 0.3],
          [-1.08, -0.38, 0.25],
        ],
        0.055,
        makeStandardMat(scolor(2, '#10B981'), 0.3)
      );
      addPart(duct.mesh, sid(2));
      // Endocrine Islets of Langerhans
      const isletMat = makeStandardMat(scolor(3, '#8B5CF6'), 0.32);
      [
        [0.18, 0.16, 0.25],
        [0.62, 0.24, 0.22],
        [1.02, 0.36, 0.18],
        [-0.22, -0.02, 0.28],
      ].forEach((p) => addPart(new THREE.Mesh(new THREE.SphereGeometry(0.085, 14, 12), isletMat), sid(3), p as [number, number, number]));
      // Duodenal C-loop framing the head
      const duo = createTubeMesh(
        [
          [-0.78, 0.46, 0.02],
          [-1.36, 0.05, 0.02],
          [-1.34, -0.66, 0.02],
          [-0.62, -0.96, 0.02],
        ],
        0.17,
        makeStandardMat('#FDBA74', 0.46)
      );
      addPart(duo.mesh, sid(0));
      addParticlesOnCurve(root, duct.curve, 5, '#6EE7B7', 0.05, 0.3, animRefs.particles, sid(2));
      break;
    }

    case 'intestines': {
      // Outer Colon frame (Ascending, Transverse, Descending, Sigmoid) + inner sinuous Small Intestine coils
      const colonMat = makeStandardMat(scolor(1, '#B45309'), 0.46);
      const colon = createTubeMesh(
        [
          [-1.12, -1.05, 0.05],
          [-1.18, 0.05, 0.05],
          [-1.05, 0.92, 0.08],
          [0, 0.78, 0.12],
          [1.05, 0.94, 0.08],
          [1.16, -0.05, 0.05],
          [1.02, -0.95, 0.02],
          [0.25, -1.18, -0.02],
          [0, -1.55, -0.04],
        ],
        0.2,
        colonMat,
        48,
        14
      );
      addPart(colon.mesh, sid(1));
      // Haustra rings along colon
      for (let i = 1; i < 11; i++) {
        const pt = colon.curve.getPointAt(i / 11);
        const ring = addPart(new THREE.Mesh(new THREE.SphereGeometry(0.24, 14, 12), colonMat), sid(1), [pt.x, pt.y, pt.z]);
        animRefs.waveTargets.push(ring);
      }

      // Sinuous Small Intestine (Duodenum -> Jejunum -> Ileum)
      const smallMat = makeStandardMat(scolor(0, '#FB923C'), 0.44);
      const small = createTubeMesh(
        [
          [-0.6, 0.45, 0.16],
          [0.62, 0.38, 0.22],
          [-0.68, 0.1, 0.26],
          [0.68, -0.14, 0.26],
          [-0.64, -0.4, 0.24],
          [0.62, -0.62, 0.2],
          [-0.52, -0.86, 0.14],
          [-0.96, -0.96, 0.08],
        ],
        0.135,
        smallMat,
        64,
        14
      );
      addPart(small.mesh, sid(0));
      addParticlesOnCurve(root, small.curve, 7, '#FDE047', 0.055, 0.22, animRefs.particles, sid(0));
      addParticlesOnCurve(root, colon.curve, 5, '#FDBA74', 0.06, 0.16, animRefs.particles, sid(1));
      break;
    }

    case 'eye': {
      // Eyeball sclera + translucent cornea + iris + biconvex lens + retina + optic nerve + light rays
      const scleraMat = makeStandardMat(scolor(0, '#F8FAFC'), 0.28);
      addPart(new THREE.Mesh(new THREE.SphereGeometry(1.02, 32, 26), scleraMat), sid(0), [0, 0, 0]);
      // Anterior translucent cornea dome
      addPart(
        new THREE.Mesh(
          new THREE.SphereGeometry(0.56, 26, 20),
          makeStandardMat(scolor(1, '#38BDF8'), 0.12, 0.05, { transparent: true, opacity: 0.45 })
        ),
        sid(1),
        [0, 0, 0.84],
        [0, 0, 0],
        [1, 1, 0.65]
      );
      // Colored Iris & dark Pupil
      addPart(new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.14, 16, 32), makeStandardMat(scolor(2, '#0284C7'), 0.35)), sid(2), [0, 0, 0.92]);
      addPart(new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.08, 24), makeStandardMat('#0F172A', 0.2)), sid(2), [0, 0, 0.94], [Math.PI / 2, 0, 0]);
      // Accommodating crystalline Lens
      const lens = addPart(
        new THREE.Mesh(
          new THREE.SphereGeometry(0.34, 24, 18),
          makeStandardMat(scolor(3, '#BAE6FD'), 0.15, 0.05, { transparent: true, opacity: 0.78 })
        ),
        sid(3),
        [0, 0, 0.56],
        [0, 0, 0],
        [1, 1, 0.48]
      );
      animRefs.lensTarget = lens;
      // Retina rim (cutaway dorsal accent) & Optic Nerve
      addPart(
        new THREE.Mesh(new THREE.SphereGeometry(0.95, 24, 18, 0, Math.PI, 0, Math.PI), makeStandardMat(scolor(4, '#F59E0B'), 0.42, 0.04, { side: THREE.DoubleSide })),
        sid(4),
        [0, 0, -0.06],
        [0, Math.PI, 0]
      );
      const optic = createTubeMesh(
        [
          [0, -0.08, -0.96],
          [0.14, -0.14, -1.65],
          [0.32, -0.22, -2.15],
        ],
        0.18,
        makeStandardMat(scolor(5, '#FACC15'), 0.4)
      );
      addPart(optic.mesh, sid(5));
      // Converging light rays passing through cornea -> lens -> fovea
      const topRay = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0.45, 2.25),
        new THREE.Vector3(0, 0.22, 0.85),
        new THREE.Vector3(0, 0, -0.92),
      ]);
      const botRay = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, -0.45, 2.25),
        new THREE.Vector3(0, -0.22, 0.85),
        new THREE.Vector3(0, 0, -0.92),
      ]);
      addParticlesOnCurve(root, topRay, 4, '#FDE047', 0.05, 0.45, animRefs.particles, sid(1));
      addParticlesOnCurve(root, botRay, 4, '#FDE047', 0.05, 0.45, animRefs.particles, sid(1));
      break;
    }

    case 'ear': {
      // Pinna + External auditory canal + Tympanic membrane + 3 Ossicles + 3 Semicircular canals + 2.5-turn Spiral Cochlea
      const pinna = createTubeMesh(
        [
          [-1.55, 0.72, 0],
          [-1.78, 0.25, 0.14],
          [-1.68, -0.45, 0.1],
          [-1.38, -0.78, 0],
        ],
        0.16,
        makeStandardMat(scolor(0, '#FDBA74'), 0.5)
      );
      addPart(pinna.mesh, sid(0));
      const canal = createTubeMesh(
        [
          [-1.45, 0, 0],
          [-0.85, 0.04, 0],
          [-0.38, 0.02, 0],
        ],
        0.16,
        makeStandardMat(scolor(0, '#FB923C'), 0.46)
      );
      addPart(canal.mesh, sid(0));
      const tymp = addPart(
        new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.04, 24), makeStandardMat(scolor(1, '#38BDF8'), 0.28)),
        sid(1),
        [-0.32, 0.02, 0],
        [0, 0, Math.PI / 2 - 0.18]
      );
      animRefs.tympanicTarget = tymp;
      // Ossicles (Malleus, Incus, Stapes)
      const ossMat = makeStandardMat(scolor(2, '#F1F5F9'), 0.34, 0.1);
      addPart(new THREE.Mesh(new THREE.CapsuleGeometry(0.055, 0.24, 8, 12), ossMat), sid(2), [-0.14, 0.12, 0], [0, 0, -0.5]);
      addPart(new THREE.Mesh(new THREE.CapsuleGeometry(0.055, 0.22, 8, 12), ossMat), sid(2), [0.06, 0.16, 0], [0, 0, 0.45]);
      addPart(new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.025, 10, 18), ossMat), sid(2), [0.24, 0.05, 0], [0, Math.PI / 2, 0]);
      // 3 Orthogonal Semicircular Canals
      const semiMat = makeStandardMat(scolor(3, '#A855F7'), 0.34);
      addPart(new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.055, 12, 24, Math.PI * 1.45), semiMat), sid(3), [0.56, 0.56, 0], [0, 0, 0]);
      addPart(new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.052, 12, 24, Math.PI * 1.45), semiMat), sid(3), [0.54, 0.38, 0.18], [Math.PI / 2, 0, 0]);
      addPart(new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.052, 12, 24, Math.PI * 1.45), semiMat), sid(3), [0.48, 0.44, -0.14], [0, Math.PI / 2, 0.3]);
      // 2.5-turn Spiral Cochlea
      const cochleaPts: [number, number, number][] = [];
      for (let i = 0; i <= 42; i++) {
        const t = (i / 42) * Math.PI * 4.8;
        const r = 0.44 * (1 - i / 55);
        cochleaPts.push([0.85 + Math.cos(t) * r, -0.12 + Math.sin(t) * r, i * 0.014]);
      }
      const cochlea = createTubeMesh(cochleaPts, 0.09, makeStandardMat(scolor(4, '#EC4899'), 0.34), 60, 12);
      addPart(cochlea.mesh, sid(4));
      // Acoustic pressure wave particles traveling down auditory canal
      addParticlesOnCurve(root, canal.curve, 5, '#38BDF8', 0.06, 0.55, animRefs.particles, sid(1));
      break;
    }

    case 'skin': {
      // 3D Histological Cross-Section Block: Epidermis, Dermis, Hypodermis + Hair Follicle + Sweat Gland + Capillaries
      addPart(new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.28, 1.8), makeStandardMat(scolor(0, '#F5CBA7'), 0.52)), sid(0), [0, 0.85, 0]);
      addPart(new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.92, 1.8), makeStandardMat(scolor(1, '#F8B4B4'), 0.48)), sid(1), [0, 0.24, 0]);
      addPart(new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.68, 1.8), makeStandardMat(scolor(2, '#FDE047'), 0.44)), sid(2), [0, -0.58, 0]);
      // Adipose lobules along anterior cutaway
      for (let i = -3; i <= 3; i++) {
        addPart(new THREE.Mesh(new THREE.SphereGeometry(0.16, 14, 12), makeStandardMat('#FACC15', 0.4)), sid(2), [i * 0.32, -0.58, 0.88]);
      }
      // Hair shaft & follicle
      const hair = createTubeMesh(
        [
          [-0.45, -0.35, 0.2],
          [-0.36, 0.45, 0.2],
          [-0.18, 1.65, 0.2],
        ],
        0.065,
        makeStandardMat(scolor(3, '#334155'), 0.35)
      );
      addPart(hair.mesh, sid(3));
      // Coiled Sweat Gland + duct to surface pore
      const sweat = createTubeMesh(
        [
          [0.58, -0.25, 0.28],
          [0.44, -0.1, 0.42],
          [0.68, 0.08, 0.28],
          [0.55, 0.55, 0.24],
          [0.55, 1.02, 0.24],
        ],
        0.05,
        makeStandardMat(scolor(4, '#0EA5E9'), 0.32)
      );
      addPart(sweat.mesh, sid(4));
      addParticlesOnCurve(root, sweat.curve, 4, '#7DD3FC', 0.045, 0.3, animRefs.particles, sid(4));
      break;
    }

    case 'skeletal': {
      // Sculpted Axial + Appendicular Skeletal Specimen (Cranium, Vertebral Column, Ribcage, Femur-Knee Joint)
      const boneMat = makeStandardMat(scolor(0, '#E8E1CE'), 0.52);
      const cartMat = makeStandardMat(scolor(3, '#7DD3FC'), 0.32);
      // Cranium + jaw
      addPart(new THREE.Mesh(new THREE.SphereGeometry(0.54, 28, 22), boneMat), sid(0), [0, 1.38, 0], [0, 0, 0], [0.9, 1.05, 1.02]);
      addPart(new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.32, 0.48), boneMat), sid(0), [0, 0.94, 0.16]);
      // Vertebral column (10 sculpted vertebrae + discs)
      for (let i = 0; i < 10; i++) {
        const y = 0.64 - i * 0.2;
        addPart(new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.17, 0.14, 16), boneMat), sid(1), [0, y, -0.18]);
        addPart(new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.045, 16), cartMat), sid(3), [0, y - 0.09, -0.18]);
      }
      // 6 pairs of curved ribs + sternum
      addPart(new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.85, 0.09), boneMat), sid(2), [0, 0.18, 0.42]);
      for (let r = 0; r < 6; r++) {
        const y = 0.52 - r * 0.15;
        const w = 0.55 + Math.sin((r / 5) * Math.PI) * 0.22;
        const leftRib = createTubeMesh(
          [
            [0, y, -0.18],
            [-w, y - 0.04, 0.08],
            [-0.1, y - 0.06, 0.42],
          ],
          0.036,
          boneMat
        );
        const rightRib = createTubeMesh(
          [
            [0, y, -0.18],
            [w, y - 0.04, 0.08],
            [0.1, y - 0.06, 0.42],
          ],
          0.036,
          boneMat
        );
        addPart(leftRib.mesh, sid(2));
        addPart(rightRib.mesh, sid(2));
      }
      // Synovial hinge joint (Femur condyles + articular cartilage + Tibia)
      addPart(new THREE.Mesh(new THREE.CapsuleGeometry(0.14, 0.72, 10, 16), boneMat), sid(3), [1.18, 0.38, 0], [0, 0, 0.12]);
      addPart(new THREE.Mesh(new THREE.SphereGeometry(0.22, 18, 16), cartMat), sid(3), [1.12, -0.12, 0]);
      const tibia = addPart(new THREE.Mesh(new THREE.CapsuleGeometry(0.12, 0.75, 10, 16), boneMat), sid(3), [1.15, -0.68, 0], [0, 0, -0.1]);
      animRefs.waveTargets.push(tibia);
      break;
    }

    case 'muscular': {
      // Skeletal muscle belly + tendons + exposed sliding-filament sarcomere (thick Myosin + thin sliding Actin)
      const bellyMat = makeStandardMat(scolor(0, '#B91C1C'), 0.46);
      const tendonMat = makeStandardMat('#F1F5F9', 0.42);
      addPart(new THREE.Mesh(new THREE.SphereGeometry(0.68, 28, 22), bellyMat), sid(0), [0, 0.85, 0], [0, 0, Math.PI / 2], [0.62, 1.85, 0.62]);
      addPart(new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.24, 0.55, 16), tendonMat), sid(0), [-1.35, 0.85, 0], [0, 0, Math.PI / 2]);
      addPart(new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.14, 0.55, 16), tendonMat), sid(0), [1.35, 0.85, 0], [0, 0, Math.PI / 2]);

      // Sarcomere Z-discs + Thick Myosin (center) + Thin Actin (sliding inward/outward)
      const zMat = makeStandardMat(scolor(1, '#38BDF8'), 0.32);
      const myosinMat = makeStandardMat(scolor(2, '#DC2626'), 0.34);
      const actinMat = makeStandardMat(scolor(3, '#F59E0B'), 0.3);

      // Thick Myosin filaments anchored at M-line
      for (const yOff of [-0.45, -0.75, -1.05]) {
        addPart(new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 1.3, 14), myosinMat), sid(2), [0, yOff, 0], [0, 0, Math.PI / 2]);
      }
      // Left Z-disc + Actin group
      const leftActinGroup = new THREE.Group();
      const lz = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.95, 0.42), zMat);
      lz.position.set(-1.32, -0.75, 0);
      lz.userData = { structureId: sid(1) };
      leftActinGroup.add(lz);
      for (const yOff of [-0.32, -0.6, -0.9, -1.18]) {
        const a = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 1.0, 12), actinMat);
        a.rotation.z = Math.PI / 2;
        a.position.set(-0.82, yOff, 0.12);
        a.userData = { structureId: sid(3) };
        leftActinGroup.add(a);
      }
      root.add(leftActinGroup);
      animRefs.actinLeft = leftActinGroup;

      // Right Z-disc + Actin group
      const rightActinGroup = new THREE.Group();
      const rz = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.95, 0.42), zMat);
      rz.position.set(1.32, -0.75, 0);
      rz.userData = { structureId: sid(1) };
      rightActinGroup.add(rz);
      for (const yOff of [-0.32, -0.6, -0.9, -1.18]) {
        const a = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 1.0, 12), actinMat);
        a.rotation.z = Math.PI / 2;
        a.position.set(0.82, yOff, 0.12);
        a.userData = { structureId: sid(3) };
        rightActinGroup.add(a);
      }
      root.add(rightActinGroup);
      animRefs.actinRight = rightActinGroup;
      registerAnchor(sid(1), new THREE.Vector3(-1.32, -0.75, 0));
      registerAnchor(sid(3), new THREE.Vector3(0.82, -0.75, 0.12));
      break;
    }

    case 'endocrine': {
      // Neuroendocrine Axis: Hypothalamus/Pituitary -> Butterfly Thyroid -> Adrenal Caps -> Endocrine Blood Vessel
      const axisVessel = createTubeMesh(
        [
          [0, 1.45, -0.15],
          [0, 0.55, -0.15],
          [0, -0.35, -0.15],
          [0, -1.25, -0.15],
        ],
        0.09,
        makeStandardMat('#EF4444', 0.35)
      );
      addPart(axisVessel.mesh, sid(0));
      // Pituitary gland (anterior + posterior lobes)
      addPart(new THREE.Mesh(new THREE.SphereGeometry(0.28, 22, 18), makeStandardMat(scolor(0, '#8B5CF6'), 0.36)), sid(0), [-0.14, 1.38, 0.15]);
      addPart(new THREE.Mesh(new THREE.SphereGeometry(0.24, 22, 18), makeStandardMat('#A78BFA', 0.36)), sid(0), [0.16, 1.38, 0.12]);
      // Butterfly Thyroid gland wrapping trachea
      const thyMat = makeStandardMat(scolor(1, '#EC4899'), 0.4);
      addPart(new THREE.Mesh(new THREE.SphereGeometry(0.42, 24, 20), thyMat), sid(1), [-0.42, 0.45, 0.16], [0, 0, 0.18], [0.76, 1.22, 0.65]);
      addPart(new THREE.Mesh(new THREE.SphereGeometry(0.42, 24, 20), thyMat), sid(1), [0.42, 0.45, 0.16], [0, 0, -0.18], [0.76, 1.22, 0.65]);
      addPart(new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.24, 0.2), thyMat), sid(1), [0, 0.4, 0.2]);
      // Paired triangular Adrenal glands
      const adrMat = makeStandardMat(scolor(2, '#F59E0B'), 0.42);
      addPart(new THREE.Mesh(new THREE.ConeGeometry(0.36, 0.44, 18), adrMat), sid(2), [-0.55, -0.58, 0.12], [0, 0, 0.15]);
      addPart(new THREE.Mesh(new THREE.ConeGeometry(0.36, 0.44, 18), adrMat), sid(2), [0.55, -0.58, 0.12], [0, 0, -0.15]);
      // Pancreatic islet endocrine cluster
      addPart(new THREE.Mesh(new THREE.CapsuleGeometry(0.24, 0.85, 12, 20), makeStandardMat(scolor(3, '#10B981'), 0.4)), sid(3), [0, -1.28, 0.14], [0, 0, Math.PI / 2]);
      addParticlesOnCurve(root, axisVessel.curve, 6, '#C4B5FD', 0.065, 0.36, animRefs.particles, sid(0));
      break;
    }

    case 'reproductive': {
      // Clean Medical Anatomical 3D Diagram: Central muscular organ + paired curved ducts + paired gonads
      const mainMat = makeStandardMat(scolor(0, '#EC4899'), 0.44);
      const ductMat = makeStandardMat(scolor(1, '#F472B6'), 0.4);
      const gonadMat = makeStandardMat(scolor(2, '#F59E0B'), 0.38);
      // Central pear-shaped organ
      addPart(new THREE.Mesh(new THREE.SphereGeometry(0.62, 28, 22), mainMat), sid(0), [0, 0.28, 0], [0, 0, 0], [0.95, 1.05, 0.72]);
      addPart(new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.22, 0.95, 22), mainMat), sid(0), [0, -0.55, 0]);
      // Paired curved ducts
      const leftDuct = createTubeMesh(
        [
          [-0.45, 0.56, 0],
          [-1.05, 0.72, 0.08],
          [-1.42, 0.32, 0.05],
        ],
        0.095,
        ductMat
      );
      const rightDuct = createTubeMesh(
        [
          [0.45, 0.56, 0],
          [1.05, 0.72, 0.08],
          [1.42, 0.32, 0.05],
        ],
        0.095,
        ductMat
      );
      addPart(leftDuct.mesh, sid(1));
      addPart(rightDuct.mesh, sid(1));
      // Paired gonads
      addPart(new THREE.Mesh(new THREE.SphereGeometry(0.28, 22, 18), gonadMat), sid(2), [-1.25, 0.02, 0.08], [0, 0, 0.3], [1.22, 0.85, 0.78]);
      addPart(new THREE.Mesh(new THREE.SphereGeometry(0.28, 22, 18), gonadMat), sid(2), [1.25, 0.02, 0.08], [0, 0, -0.3], [1.22, 0.85, 0.78]);
      addParticlesOnCurve(root, leftDuct.curve, 3, '#FDE047', 0.05, 0.24, animRefs.particles, sid(1));
      addParticlesOnCurve(root, rightDuct.curve, 3, '#FDE047', 0.05, 0.24, animRefs.particles, sid(1));
      break;
    }
  }

  // Build projected 3D anchors mapped cleanly to every organ.structures entry
  const anchors: StructureAnchor[] = organ.structures.map((st, idx) => {
    const entry = anchorMap.get(st.id);
    const localPos = entry
      ? entry.sum.clone().divideScalar(entry.count)
      : new THREE.Vector3((idx - 1.5) * 0.45, 0.35 - idx * 0.22, 0.45);
    return {
      id: st.id,
      name: st.name,
      colorHex: st.colorHex,
      localPos,
    };
  });

  return { root, animRefs, anchors };
}

/**
 * Builds an anatomically proportioned Full Human Skeleton + connected toggleable Body System Organ Layers.
 * Feet rest at y = 0; top of skull reaches y = 5.38.
 */
export function createFullHumanBodyGroup(organs: AnatomyOrganRecord[]): FullBodyBuildResult {
  const root = new THREE.Group();
  const layerGroups = {} as Record<BodyLayerKey, THREE.Group>;
  BODY_LAYER_CATALOG.forEach((meta) => {
    const g = new THREE.Group();
    g.name = `layer_${meta.key}`;
    layerGroups[meta.key] = g;
    root.add(g);
  });

  const organAnchors: Partial<Record<AnatomyGeometryKey, FullBodyOrganAnchor>> = {};
  const animRefs: FullBodyBuildResult['animRefs'] = { particles: [] };

  const organLookup = new Map<AnatomyGeometryKey, AnatomyOrganRecord>();
  organs.forEach((o) => organLookup.set(o.geometryKey, o));

  const tagMesh = (
    mesh: THREE.Object3D,
    layerKey: BodyLayerKey,
    geometryKey: AnatomyGeometryKey
  ) => {
    const matched = organLookup.get(geometryKey);
    mesh.traverse((o) => {
      if (o instanceof THREE.Mesh) {
        o.castShadow = true;
        o.receiveShadow = true;
        o.userData = {
          ...o.userData,
          layerKey,
          geometryKey,
          organModelId: matched?.modelId || '',
          organName: matched?.organ || geometryKey,
        };
      }
    });
  };

  // =========================================================================
  // 1. FULL HUMAN SKELETON (Skull, Spine, 10-Pair Ribcage, Sternum, Pelvis, Limbs)
  // =========================================================================
  const skelGroup = layerGroups.skeleton;
  const boneMat = makeStandardMat('#EAE2CF', 0.56, 0.03);
  const jointMat = makeStandardMat('#CBD5E1', 0.4, 0.04);

  const addBone = (mesh: THREE.Mesh, pos: [number, number, number], rot?: [number, number, number], scale?: [number, number, number]) => {
    mesh.position.set(...pos);
    if (rot) mesh.rotation.set(...rot);
    if (scale) mesh.scale.set(...scale);
    tagMesh(mesh, 'skeleton', 'skeletal');
    skelGroup.add(mesh);
    return mesh;
  };

  // Skull (cranium + zygomatic/maxilla + mandible + dark eye sockets)
  addBone(new THREE.Mesh(new THREE.SphereGeometry(0.36, 26, 20), boneMat), [0, 5.02, -0.02], [0, 0, 0], [0.88, 1.04, 1.02]);
  addBone(new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.24, 0.34), boneMat), [0, 4.74, 0.12]);
  addBone(new THREE.Mesh(new THREE.SphereGeometry(0.19, 16, 12), boneMat), [0, 4.58, 0.15], [0, 0, 0], [1.05, 0.65, 0.9]);
  const socketMat = makeStandardMat('#1E293B', 0.8);
  addBone(new THREE.Mesh(new THREE.SphereGeometry(0.085, 14, 12), socketMat), [-0.11, 4.86, 0.27]);
  addBone(new THREE.Mesh(new THREE.SphereGeometry(0.085, 14, 12), socketMat), [0.11, 4.86, 0.27]);

  // 18-segment curved Vertebral Column (Cervical + Thoracic + Lumbar + Sacrum)
  for (let i = 0; i < 18; i++) {
    const t = i / 17;
    const y = 4.46 - t * 1.88;
    const zCurve = -0.14 - Math.sin(t * Math.PI * 1.55) * 0.06;
    const rad = 0.075 + t * 0.045;
    addBone(new THREE.Mesh(new THREE.CylinderGeometry(rad, rad * 1.04, 0.082, 14), boneMat), [0, y, zCurve]);
    // Spinous process posteriorly
    addBone(new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.045, 0.095), boneMat), [0, y - 0.015, zCurve - rad - 0.03]);
  }

  // Sternum (Manubrium + Body + Xiphoid)
  addBone(new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.56, 0.055), boneMat), [0, 3.82, 0.28]);

  // 10 Pairs of Anatomically Curved Ribs enclosing the Thoracic Cavity
  for (let r = 0; r < 10; r++) {
    const y = 4.18 - r * 0.102;
    const spread = 0.38 + Math.sin(((r + 0.8) / 10) * Math.PI) * 0.22;
    const isFloating = r >= 8;
    const frontX = isFloating ? spread * 0.55 : r >= 6 ? 0.16 + (r - 6) * 0.08 : 0.07;
    const frontZ = isFloating ? 0.04 : 0.28;
    for (const side of [-1, 1]) {
      const rib = createTubeMesh(
        [
          [side * 0.05, y, -0.17],
          [side * spread * 0.72, y - 0.01, -0.12],
          [side * spread, y - 0.03, 0.06],
          [side * frontX, y - 0.04, frontZ],
        ],
        0.022,
        boneMat,
        20,
        8
      );
      tagMesh(rib.mesh, 'skeleton', 'skeletal');
      skelGroup.add(rib.mesh);
    }
  }

  // Clavicles & Scapulae
  for (const side of [-1, 1]) {
    const clav = createTubeMesh(
      [
        [side * 0.08, 4.24, 0.24],
        [side * 0.34, 4.28, 0.2],
        [side * 0.62, 4.24, 0.04],
      ],
      0.028,
      boneMat
    );
    tagMesh(clav.mesh, 'skeleton', 'skeletal');
    skelGroup.add(clav.mesh);
    addBone(new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.36, 4), boneMat), [side * 0.36, 3.98, -0.24], [Math.PI, 0, side * 0.15], [1, 1, 0.25]);
  }

  // Pelvis (Iliac crests + Sacrum + Ischial rings)
  addBone(new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.32, 12), boneMat), [0, 2.54, -0.12], [Math.PI, 0, 0]);
  for (const side of [-1, 1]) {
    addBone(new THREE.Mesh(new THREE.SphereGeometry(0.28, 20, 16), boneMat), [side * 0.3, 2.66, -0.02], [0, side * 0.45, side * -0.3], [0.95, 0.82, 0.45]);
    addBone(new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.042, 10, 18), boneMat), [side * 0.2, 2.44, 0.06], [0, side * 0.35, 0]);
  }

  // Upper Limbs (Shoulders, Humeri, Elbows, Radii/Ulnae, Hands)
  for (const side of [-1, 1]) {
    addBone(new THREE.Mesh(new THREE.SphereGeometry(0.095, 16, 14), jointMat), [side * 0.68, 4.18, 0]);
    addBone(new THREE.Mesh(new THREE.CapsuleGeometry(0.055, 0.72, 8, 12), boneMat), [side * 0.74, 3.74, 0], [0, 0, side * 0.08]);
    addBone(new THREE.Mesh(new THREE.SphereGeometry(0.075, 14, 12), jointMat), [side * 0.8, 3.3, 0]);
    addBone(new THREE.Mesh(new THREE.CapsuleGeometry(0.036, 0.66, 8, 10), boneMat), [side * 0.82, 2.9, 0.03], [0, 0, side * 0.04]);
    addBone(new THREE.Mesh(new THREE.CapsuleGeometry(0.034, 0.66, 8, 10), boneMat), [side * 0.88, 2.9, -0.02], [0, 0, side * 0.04]);
    addBone(new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.24, 0.05), boneMat), [side * 0.88, 2.42, 0.03], [0, 0, side * 0.06]);
  }

  // Lower Limbs (Hips, Femora, Patellae, Tibiae/Fibulae, Ankles & Feet grounded at y=0)
  for (const side of [-1, 1]) {
    addBone(new THREE.Mesh(new THREE.SphereGeometry(0.11, 16, 14), jointMat), [side * 0.32, 2.42, 0]);
    addBone(new THREE.Mesh(new THREE.CapsuleGeometry(0.072, 0.96, 8, 14), boneMat), [side * 0.29, 1.85, 0], [0, 0, side * -0.05]);
    addBone(new THREE.Mesh(new THREE.SphereGeometry(0.095, 16, 14), jointMat), [side * 0.26, 1.28, 0.04]);
    addBone(new THREE.Mesh(new THREE.CapsuleGeometry(0.06, 0.94, 8, 12), boneMat), [side * 0.25, 0.72, 0]);
    addBone(new THREE.Mesh(new THREE.CapsuleGeometry(0.032, 0.9, 8, 10), boneMat), [side * 0.33, 0.72, -0.03]);
    addBone(new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.1, 0.36), boneMat), [side * 0.26, 0.08, 0.1]);
  }

  organAnchors.skeletal = {
    geometryKey: 'skeletal',
    layerKey: 'skeleton',
    center: new THREE.Vector3(0, 2.7, 0),
    radius: 2.75,
    group: skelGroup,
    label: 'Human Skeleton',
  };

  // =========================================================================
  // 2. RESPIRATORY LAYER (Trachea, Bronchi, Lungs, Diaphragm inside Ribcage)
  // =========================================================================
  const respGroup = layerGroups.respiratory;
  const lungsUnit = new THREE.Group();
  const trMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.06, 0.52, 16), makeStandardMat('#60A5FA', 0.35));
  trMesh.position.set(0, 4.24, 0.04);
  lungsUnit.add(trMesh);
  const rLung = new THREE.Mesh(new THREE.SphereGeometry(0.25, 24, 20), makeStandardMat('#FB7185', 0.45));
  rLung.position.set(-0.24, 3.84, 0.04);
  rLung.scale.set(0.84, 1.48, 0.76);
  const lLung = new THREE.Mesh(new THREE.SphereGeometry(0.24, 24, 20), makeStandardMat('#F43F5E', 0.45));
  lLung.position.set(0.24, 3.84, 0.04);
  lLung.scale.set(0.78, 1.42, 0.74);
  lungsUnit.add(rLung, lLung);
  tagMesh(lungsUnit, 'respiratory', 'lungs');
  respGroup.add(lungsUnit);
  animRefs.lungsGroup = lungsUnit;

  const fullDia = new THREE.Mesh(
    new THREE.SphereGeometry(0.45, 24, 14, 0, Math.PI * 2, 0, Math.PI * 0.42),
    makeStandardMat('#10B981', 0.45, 0.04, { side: THREE.DoubleSide })
  );
  fullDia.position.set(0, 3.22, 0.04);
  fullDia.scale.set(1.06, 0.46, 0.62);
  tagMesh(fullDia, 'respiratory', 'lungs');
  respGroup.add(fullDia);
  animRefs.diaphragm = fullDia;

  const fullAirCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 4.5, 0.08),
    new THREE.Vector3(0, 4.05, 0.08),
    new THREE.Vector3(-0.22, 3.82, 0.12),
  ]);
  addParticlesOnCurve(respGroup, fullAirCurve, 4, '#38BDF8', 0.025, 0.28, animRefs.particles, 'trachea');

  organAnchors.lungs = {
    geometryKey: 'lungs',
    layerKey: 'respiratory',
    center: new THREE.Vector3(0, 3.82, 0.05),
    radius: 0.78,
    group: respGroup,
    label: 'Lungs & Respiratory System',
  };

  // =========================================================================
  // 3. CARDIOVASCULAR LAYER (Heart in Mediastinum + Aorta & Major Vessels)
  // =========================================================================
  const cardioGroup = layerGroups.cardiovascular;
  const heartUnit = new THREE.Group();
  heartUnit.position.set(0.06, 3.74, 0.12);
  const hCore = new THREE.Mesh(new THREE.ConeGeometry(0.17, 0.34, 22), makeStandardMat('#DC2626', 0.36));
  hCore.rotation.set(Math.PI, 0, 0.32);
  const hAtria = new THREE.Mesh(new THREE.SphereGeometry(0.14, 18, 16), makeStandardMat('#EF4444', 0.36));
  hAtria.position.set(-0.02, 0.14, -0.02);
  heartUnit.add(hCore, hAtria);
  tagMesh(heartUnit, 'cardiovascular', 'heart');
  cardioGroup.add(heartUnit);
  animRefs.heartGroup = heartUnit;

  // Aorta & Vena Cava trunk running down abdomen into iliac arteries
  const bodyAorta = createTubeMesh(
    [
      [0.05, 3.92, 0.1],
      [0.02, 4.08, 0.06],
      [-0.04, 3.95, -0.02],
      [-0.03, 2.78, -0.04],
    ],
    0.034,
    makeStandardMat('#EF4444', 0.34)
  );
  const bodyVena = createTubeMesh(
    [
      [-0.06, 4.25, 0.06],
      [-0.07, 3.78, 0.06],
      [-0.08, 2.78, -0.02],
    ],
    0.034,
    makeStandardMat('#2563EB', 0.34)
  );
  tagMesh(bodyAorta.mesh, 'cardiovascular', 'heart');
  tagMesh(bodyVena.mesh, 'cardiovascular', 'heart');
  cardioGroup.add(bodyAorta.mesh, bodyVena.mesh);
  addParticlesOnCurve(cardioGroup, bodyAorta.curve, 5, '#FCA5A5', 0.022, 0.34, animRefs.particles, 'aorta');

  organAnchors.heart = {
    geometryKey: 'heart',
    layerKey: 'cardiovascular',
    center: new THREE.Vector3(0.05, 3.76, 0.1),
    radius: 0.56,
    group: cardioGroup,
    label: 'Heart & Cardiovascular System',
  };

  // =========================================================================
  // 4. NERVOUS LAYER (Brain inside Cranium + Spinal Cord)
  // =========================================================================
  const nervGroup = layerGroups.nervous;
  const brLeft = new THREE.Mesh(new THREE.SphereGeometry(0.18, 22, 18), makeStandardMat('#F472B6', 0.48));
  brLeft.position.set(-0.09, 5.04, 0);
  brLeft.scale.set(0.85, 0.95, 1.25);
  const brRight = new THREE.Mesh(new THREE.SphereGeometry(0.18, 22, 18), makeStandardMat('#EC4899', 0.48));
  brRight.position.set(0.09, 5.04, 0);
  brRight.scale.set(0.85, 0.95, 1.25);
  const spCord = createTubeMesh(
    [
      [0, 4.86, -0.08],
      [0, 4.15, -0.15],
      [0, 3.2, -0.16],
      [0, 2.68, -0.13],
    ],
    0.026,
    makeStandardMat('#FACC15', 0.35)
  );
  nervGroup.add(brLeft, brRight, spCord.mesh);
  tagMesh(nervGroup, 'nervous', 'brain');
  addParticlesOnCurve(nervGroup, spCord.curve, 4, '#FDE047', 0.022, 0.42, animRefs.particles, 'brainstem');

  organAnchors.brain = {
    geometryKey: 'brain',
    layerKey: 'nervous',
    center: new THREE.Vector3(0, 5.0, 0),
    radius: 0.58,
    group: nervGroup,
    label: 'Brain & Nervous System',
  };

  // =========================================================================
  // 5. DIGESTIVE LAYER (Liver, Stomach, Pancreas, Small & Large Intestines)
  // =========================================================================
  const digGroup = layerGroups.digestive;
  // Liver (Right Upper Quadrant — viewer's left!)
  const livGrp = new THREE.Group();
  const liv = new THREE.Mesh(new THREE.SphereGeometry(0.24, 22, 18), makeStandardMat('#991B1B', 0.44));
  liv.position.set(-0.2, 3.32, 0.12);
  liv.scale.set(1.22, 0.72, 0.76);
  const gall = new THREE.Mesh(new THREE.SphereGeometry(0.055, 14, 12), makeStandardMat('#16A34A', 0.34));
  gall.position.set(-0.18, 3.16, 0.22);
  livGrp.add(liv, gall);
  tagMesh(livGrp, 'digestive', 'liver');
  digGroup.add(livGrp);
  organAnchors.liver = {
    geometryKey: 'liver',
    layerKey: 'digestive',
    center: new THREE.Vector3(-0.18, 3.3, 0.12),
    radius: 0.52,
    group: livGrp,
    label: 'Liver & Gallbladder',
  };

  // Stomach (Left Upper Quadrant — viewer's right!)
  const stomGrp = new THREE.Group();
  const stom = new THREE.Mesh(new THREE.SphereGeometry(0.18, 22, 18), makeStandardMat('#EA580C', 0.45));
  stom.position.set(0.18, 3.24, 0.12);
  stom.scale.set(0.88, 1.18, 0.78);
  stom.rotation.z = -0.35;
  stomGrp.add(stom);
  tagMesh(stomGrp, 'digestive', 'stomach');
  digGroup.add(stomGrp);
  animRefs.stomachGroup = stomGrp;
  organAnchors.stomach = {
    geometryKey: 'stomach',
    layerKey: 'digestive',
    center: new THREE.Vector3(0.18, 3.24, 0.12),
    radius: 0.48,
    group: stomGrp,
    label: 'Stomach',
  };

  // Pancreas (behind/below stomach)
  const pancGrp = new THREE.Group();
  const panc = new THREE.Mesh(new THREE.CapsuleGeometry(0.065, 0.26, 8, 14), makeStandardMat('#EAB308', 0.46));
  panc.position.set(0.04, 3.04, 0.04);
  panc.rotation.z = Math.PI / 2 - 0.16;
  pancGrp.add(panc);
  tagMesh(pancGrp, 'digestive', 'pancreas');
  digGroup.add(pancGrp);
  organAnchors.pancreas = {
    geometryKey: 'pancreas',
    layerKey: 'digestive',
    center: new THREE.Vector3(0.04, 3.04, 0.04),
    radius: 0.46,
    group: pancGrp,
    label: 'Pancreas',
  };

  // Intestines (Abdomen)
  const intGrp = new THREE.Group();
  const fullColon = createTubeMesh(
    [
      [-0.28, 2.66, 0.12],
      [-0.28, 3.02, 0.12],
      [0, 2.98, 0.15],
      [0.28, 3.02, 0.12],
      [0.26, 2.62, 0.1],
      [0, 2.48, 0.06],
    ],
    0.062,
    makeStandardMat('#B45309', 0.48)
  );
  const fullSmall = createTubeMesh(
    [
      [-0.16, 2.88, 0.16],
      [0.18, 2.84, 0.18],
      [-0.18, 2.74, 0.18],
      [0.16, 2.64, 0.16],
      [-0.14, 2.58, 0.14],
    ],
    0.046,
    makeStandardMat('#FB923C', 0.46)
  );
  intGrp.add(fullColon.mesh, fullSmall.mesh);
  tagMesh(intGrp, 'digestive', 'intestines');
  digGroup.add(intGrp);
  organAnchors.intestines = {
    geometryKey: 'intestines',
    layerKey: 'digestive',
    center: new THREE.Vector3(0, 2.78, 0.12),
    radius: 0.62,
    group: intGrp,
    label: 'Intestines',
  };

  // =========================================================================
  // 6. URINARY LAYER (Paired Posterior Kidneys + Ureters + Bladder)
  // =========================================================================
  const uriGroup = layerGroups.urinary;
  for (const side of [-1, 1]) {
    const k = new THREE.Mesh(new THREE.SphereGeometry(0.1, 18, 16), makeStandardMat('#B45309', 0.44));
    k.position.set(side * 0.22, 3.06 + (side === 1 ? 0.05 : 0), -0.06);
    k.scale.set(0.72, 1.24, 0.62);
    uriGroup.add(k);
    const ur = createTubeMesh(
      [
        [side * 0.18, 3.02, -0.05],
        [side * 0.12, 2.66, 0.0],
        [side * 0.05, 2.42, 0.1],
      ],
      0.016,
      makeStandardMat('#FBBF24', 0.36)
    );
    uriGroup.add(ur.mesh);
  }
  const bladder = new THREE.Mesh(new THREE.SphereGeometry(0.095, 16, 14), makeStandardMat('#F59E0B', 0.4));
  bladder.position.set(0, 2.4, 0.12);
  uriGroup.add(bladder);
  tagMesh(uriGroup, 'urinary', 'kidney');
  organAnchors.kidney = {
    geometryKey: 'kidney',
    layerKey: 'urinary',
    center: new THREE.Vector3(0, 2.95, -0.02),
    radius: 0.62,
    group: uriGroup,
    label: 'Kidneys & Urinary System',
  };

  // =========================================================================
  // 7. ENDOCRINE LAYER (Thyroid + Pituitary + Adrenals)
  // =========================================================================
  const endoGroup = layerGroups.endocrine;
  const thy = new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.032, 10, 18, Math.PI * 1.4), makeStandardMat('#A855F7', 0.38));
  thy.position.set(0, 4.38, 0.08);
  thy.rotation.set(Math.PI / 2, 0, Math.PI * 0.8);
  const pit = new THREE.Mesh(new THREE.SphereGeometry(0.045, 14, 12), makeStandardMat('#8B5CF6', 0.35));
  pit.position.set(0, 4.86, 0.02);
  endoGroup.add(thy, pit);
  tagMesh(endoGroup, 'endocrine', 'endocrine');
  organAnchors.endocrine = {
    geometryKey: 'endocrine',
    layerKey: 'endocrine',
    center: new THREE.Vector3(0, 4.42, 0.08),
    radius: 0.56,
    group: endoGroup,
    label: 'Endocrine Glands',
  };

  // =========================================================================
  // 8. SENSORY LAYER (Eyes in Orbits + Ears)
  // =========================================================================
  const sensGroup = layerGroups.sensory;
  const eyeGrp = new THREE.Group();
  for (const side of [-1, 1]) {
    const eb = new THREE.Mesh(new THREE.SphereGeometry(0.055, 14, 12), makeStandardMat('#38BDF8', 0.2));
    eb.position.set(side * 0.11, 4.86, 0.31);
    eyeGrp.add(eb);
  }
  tagMesh(eyeGrp, 'sensory', 'eye');
  sensGroup.add(eyeGrp);
  organAnchors.eye = {
    geometryKey: 'eye',
    layerKey: 'sensory',
    center: new THREE.Vector3(0, 4.86, 0.24),
    radius: 0.45,
    group: eyeGrp,
    label: 'Human Eyes',
  };

  const earGrp = new THREE.Group();
  for (const side of [-1, 1]) {
    const er = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.025, 10, 16), makeStandardMat('#F59E0B', 0.4));
    er.position.set(side * 0.33, 4.84, 0.02);
    er.rotation.y = Math.PI / 2;
    earGrp.add(er);
  }
  tagMesh(earGrp, 'sensory', 'ear');
  sensGroup.add(earGrp);
  organAnchors.ear = {
    geometryKey: 'ear',
    layerKey: 'sensory',
    center: new THREE.Vector3(0, 4.84, 0),
    radius: 0.52,
    group: earGrp,
    label: 'Human Ears',
  };

  // =========================================================================
  // 9. REPRODUCTIVE LAYER (Pelvic)
  // =========================================================================
  const reproGroup = layerGroups.reproductive;
  const rep = new THREE.Mesh(new THREE.SphereGeometry(0.085, 16, 14), makeStandardMat('#EC4899', 0.42));
  rep.position.set(0, 2.34, 0.04);
  reproGroup.add(rep);
  tagMesh(reproGroup, 'reproductive', 'reproductive');
  organAnchors.reproductive = {
    geometryKey: 'reproductive',
    layerKey: 'reproductive',
    center: new THREE.Vector3(0, 2.36, 0.04),
    radius: 0.54,
    group: reproGroup,
    label: 'Reproductive System',
  };

  // =========================================================================
  // 10. MUSCULAR LAYER (Toggleable translucent major muscle groups)
  // =========================================================================
  const muscGroup = layerGroups.muscular;
  const muscMat = makeStandardMat('#B91C1C', 0.52, 0.02, { transparent: true, opacity: 0.58 });
  for (const side of [-1, 1]) {
    // Pectoralis, Deltoid, Biceps, Quadriceps, Gastrocnemius
    const pec = new THREE.Mesh(new THREE.SphereGeometry(0.24, 18, 16), muscMat);
    pec.position.set(side * 0.24, 3.96, 0.26);
    pec.scale.set(1.1, 0.78, 0.45);
    const delt = new THREE.Mesh(new THREE.SphereGeometry(0.14, 16, 14), muscMat);
    delt.position.set(side * 0.72, 4.14, 0.02);
    delt.scale.set(0.95, 1.35, 0.9);
    const bicep = new THREE.Mesh(new THREE.CapsuleGeometry(0.085, 0.55, 8, 12), muscMat);
    bicep.position.set(side * 0.76, 3.74, 0.02);
    const quad = new THREE.Mesh(new THREE.CapsuleGeometry(0.14, 0.85, 8, 14), muscMat);
    quad.position.set(side * 0.29, 1.85, 0.04);
    const calf = new THREE.Mesh(new THREE.CapsuleGeometry(0.1, 0.65, 8, 12), muscMat);
    calf.position.set(side * 0.26, 0.82, -0.06);
    muscGroup.add(pec, delt, bicep, quad, calf);
  }
  tagMesh(muscGroup, 'muscular', 'muscular');
  organAnchors.muscular = {
    geometryKey: 'muscular',
    layerKey: 'muscular',
    center: new THREE.Vector3(0, 3.1, 0.1),
    radius: 1.9,
    group: muscGroup,
    label: 'Muscular System',
  };

  // =========================================================================
  // 11. INTEGUMENTARY / SKIN ENVELOPE LAYER (Toggleable)
  // =========================================================================
  const skinGroup = layerGroups.integumentary;
  const skinMat = makeStandardMat('#E8B89A', 0.65, 0.02, { transparent: true, opacity: 0.28, side: THREE.DoubleSide });
  const torsoEnv = new THREE.Mesh(new THREE.CapsuleGeometry(0.56, 1.35, 12, 24), skinMat);
  torsoEnv.position.set(0, 3.48, 0.02);
  torsoEnv.scale.set(1.06, 1.0, 0.62);
  const headEnv = new THREE.Mesh(new THREE.SphereGeometry(0.41, 22, 18), skinMat);
  headEnv.position.set(0, 4.96, 0.02);
  headEnv.scale.set(0.9, 1.08, 1.02);
  skinGroup.add(torsoEnv, headEnv);
  tagMesh(skinGroup, 'integumentary', 'skin');
  organAnchors.skin = {
    geometryKey: 'skin',
    layerKey: 'integumentary',
    center: new THREE.Vector3(0, 3.55, 0.1),
    radius: 1.5,
    group: skinGroup,
    label: 'Integumentary (Skin)',
  };

  return { root, layerGroups, organAnchors, animRefs };
}

/**
 * Advances real biological physiology animations without allocating any objects per frame.
 */
export function updateOrganPhysiologyAnimation(
  animRefs: OrganAnimRefs,
  phase: number,
  tmpVec: THREE.Vector3
) {
  const sinP = Math.sin(phase);
  const breath = 0.5 - 0.5 * Math.cos(phase); // 0 -> 1 -> 0 smooth cycle

  if (animRefs.geometryKey === 'lungs') {
    const sx = 1 + breath * 0.095;
    const sy = 1 + breath * 0.065;
    const sz = 1 + breath * 0.11;
    for (const target of animRefs.breathTargets) {
      target.scale.set(sx, sy, sz);
    }
    if (animRefs.diaphragm) {
      animRefs.diaphragm.position.y = -1.86 - breath * 0.24;
      animRefs.diaphragm.scale.y = 0.56 - breath * 0.18;
    }
  } else if (animRefs.geometryKey === 'heart') {
    const norm = ((phase % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
    const pct = norm / (Math.PI * 2);
    const atrialPulse = pct < 0.25 ? Math.sin((pct / 0.25) * Math.PI) * 0.11 : 0;
    const ventPulse = pct >= 0.22 && pct < 0.58 ? Math.sin(((pct - 0.22) / 0.36) * Math.PI) * 0.13 : 0;
    for (const a of animRefs.atriaTargets) {
      a.scale.set(0.92 * (1 - atrialPulse), 0.94 * (1 - atrialPulse), 0.82 * (1 - atrialPulse));
    }
    for (const v of animRefs.ventricleTargets) {
      v.scale.set(0.94 * (1 - ventPulse), 1.02 * (1 - ventPulse * 0.6), 0.84 * (1 - ventPulse));
    }
  } else if (animRefs.geometryKey === 'muscular') {
    const shift = breath * 0.34;
    if (animRefs.actinLeft) animRefs.actinLeft.position.x = shift;
    if (animRefs.actinRight) animRefs.actinRight.position.x = -shift;
  } else if (animRefs.geometryKey === 'eye' && animRefs.lensTarget) {
    animRefs.lensTarget.scale.z = 0.4 + breath * 0.26;
  } else if (animRefs.geometryKey === 'ear' && animRefs.tympanicTarget) {
    animRefs.tympanicTarget.position.x = -0.32 + Math.sin(phase * 5) * 0.032;
  } else if (animRefs.waveTargets.length > 0) {
    animRefs.waveTargets.forEach((m, idx) => {
      const wave = 1 + Math.sin(phase * 1.4 - idx * 0.65) * 0.085;
      m.scale.setScalar(wave);
    });
  }

  for (const p of animRefs.particles) {
    const u = ((p.offset + (phase / (Math.PI * 2)) * p.speed * 3.0) % 1 + 1) % 1;
    p.curve.getPointAt(u, tmpVec);
    p.mesh.position.copy(tmpVec);
  }
  void sinP;
}

export function updateFullBodyPhysiologyAnimation(
  animRefs: FullBodyBuildResult['animRefs'],
  phase: number,
  tmpVec: THREE.Vector3
) {
  const breath = 0.5 - 0.5 * Math.cos(phase);
  if (animRefs.lungsGroup) {
    animRefs.lungsGroup.scale.set(1 + breath * 0.075, 1 + breath * 0.04, 1 + breath * 0.085);
  }
  if (animRefs.diaphragm) {
    animRefs.diaphragm.position.y = 3.22 - breath * 0.08;
    animRefs.diaphragm.scale.y = 0.46 - breath * 0.12;
  }
  if (animRefs.heartGroup) {
    const beat = 1 + Math.pow(Math.max(0, Math.sin(phase * 2.2)), 4) * 0.1;
    animRefs.heartGroup.scale.setScalar(beat);
  }
  if (animRefs.stomachGroup) {
    const w = 1 + Math.sin(phase * 0.9) * 0.045;
    animRefs.stomachGroup.scale.set(w, 1 / Math.sqrt(w), w);
  }
  for (const p of animRefs.particles) {
    const u = ((p.offset + (phase / (Math.PI * 2)) * p.speed * 3.0) % 1 + 1) % 1;
    p.curve.getPointAt(u, tmpVec);
    p.mesh.position.copy(tmpVec);
  }
}
