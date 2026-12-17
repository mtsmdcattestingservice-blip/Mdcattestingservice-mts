import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  Activity,
  ChevronDown,
  ChevronUp,
  Crosshair,
  Focus,
  Layers,
  Pause,
  Play,
  RotateCcw,
  Scissors,
  Sparkles,
  Tag,
  User,
} from 'lucide-react';
import type { AnatomyOrganRecord } from '../types/mts';
import {
  BODY_LAYER_CATALOG,
  createFullHumanBodyGroup,
  createOrganCompositeGroup,
  getPhysiologyPhaseDescription,
  mapGeometryKeyToLayer,
  updateFullBodyPhysiologyAnimation,
  updateOrganPhysiologyAnimation,
  type BodyLayerKey,
  type FullBodyBuildResult,
  type OrganAnimRefs,
  type StructureAnchor,
} from '../utils/anatomyProceduralModels';

interface Anatomy3DViewportProps {
  organ: AnatomyOrganRecord;
  allOrgans?: AnatomyOrganRecord[];
  selectedStructureId: string;
  onSelectStructure: (structureId: string) => void;
  onSelectOrgan?: (modelId: string) => void;
  sceneMode?: 'full-body' | 'organ';
  onSceneModeChange?: (mode: 'full-body' | 'organ') => void;
  focusRequestToken?: number;
  autoPlayPhysiologyToken?: number;
}

type CameraPreset = 'front' | 'back' | 'left' | 'right' | 'top' | 'bottom' | 'reset' | 'focus-organ';

interface ProjectedLabel {
  id: string;
  name: string;
  colorHex: string;
  x: number;
  y: number;
  active: boolean;
}

export const Anatomy3DViewport: React.FC<Anatomy3DViewportProps> = ({
  organ,
  allOrgans = [],
  selectedStructureId,
  onSelectStructure,
  onSelectOrgan,
  sceneMode: controlledSceneMode,
  onSceneModeChange,
  focusRequestToken = 0,
  autoPlayPhysiologyToken = 0,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [viewMode, setViewMode] = useState<'3d' | '2d'>('3d');
  const [internalSceneMode, setInternalSceneMode] = useState<'full-body' | 'organ'>('full-body');
  const sceneMode = controlledSceneMode ?? internalSceneMode;
  const setSceneMode = (next: 'full-body' | 'organ') => {
    setInternalSceneMode(next);
    onSceneModeChange?.(next);
  };

  const [webglError, setWebglError] = useState<string | null>(null);
  const [xrayMode, setXrayMode] = useState(false);
  const [isolateSelected, setIsolateSelected] = useState(false);
  const [showLabels, setShowLabels] = useState(true);
  const [crossSectionEnabled, setCrossSectionEnabled] = useState(false);
  const [crossSectionOffset, setCrossSectionOffset] = useState(0.15);
  const [dockOpen, setDockOpen] = useState(true);
  const [layersDrawerOpen, setLayersDrawerOpen] = useState(false);
  const [hoveredName, setHoveredName] = useState<string | null>(null);

  // Real biological physiology animation state
  const [isPlaying, setIsPlaying] = useState(false);
  const [animSpeed, setAnimSpeed] = useState<0.5 | 1 | 1.5 | 2>(1);
  const [phaseSummary, setPhaseSummary] = useState(() => getPhysiologyPhaseDescription(organ.geometryKey, 0));

  // Projected 3D labels
  const [projectedLabels, setProjectedLabels] = useState<ProjectedLabel[]>([]);

  // Body system visibility map
  const [visibleLayers, setVisibleLayers] = useState<Record<BodyLayerKey, boolean>>(() => {
    const init = {} as Record<BodyLayerKey, boolean>;
    BODY_LAYER_CATALOG.forEach((m) => {
      init[m.key] = m.defaultVisible;
    });
    return init;
  });

  // Ensure the active organ's layer is automatically visible when switching organs in Full Body mode
  useEffect(() => {
    const neededLayer = mapGeometryKeyToLayer(organ.geometryKey);
    setVisibleLayers((prev) => (prev[neededLayer] ? prev : { ...prev, [neededLayer]: true }));
  }, [organ.geometryKey]);

  // Trigger animation playback when requested from Physiology tab
  useEffect(() => {
    if (autoPlayPhysiologyToken > 0) {
      setIsPlaying(true);
    }
  }, [autoPlayPhysiologyToken]);

  const cameraPresetFnRef = useRef<((preset: CameraPreset) => void) | null>(null);
  const updateVisualStateRef = useRef<(() => void) | null>(null);
  const replayAnimFnRef = useRef<(() => void) | null>(null);

  const selectedIdRef = useRef(selectedStructureId);
  const organRef = useRef(organ);
  const xrayRef = useRef(xrayMode);
  const isolateRef = useRef(isolateSelected);
  const showLabelsRef = useRef(showLabels);
  const crossEnabledRef = useRef(crossSectionEnabled);
  const crossOffsetRef = useRef(crossSectionOffset);
  const isPlayingRef = useRef(isPlaying);
  const animSpeedRef = useRef(animSpeed);
  const visibleLayersRef = useRef(visibleLayers);

  selectedIdRef.current = selectedStructureId;
  organRef.current = organ;
  xrayRef.current = xrayMode;
  isolateRef.current = isolateSelected;
  showLabelsRef.current = showLabels;
  crossEnabledRef.current = crossSectionEnabled;
  crossOffsetRef.current = crossSectionOffset;
  isPlayingRef.current = isPlaying;
  animSpeedRef.current = animSpeed;
  visibleLayersRef.current = visibleLayers;

  // Trigger smooth focus on the searched/selected organ when focusRequestToken changes
  useEffect(() => {
    if (focusRequestToken > 0 && sceneMode === 'full-body') {
      cameraPresetFnRef.current?.('focus-organ');
    }
  }, [focusRequestToken, sceneMode, organ.modelId]);

  useEffect(() => {
    updateVisualStateRef.current?.();
  }, [
    selectedStructureId,
    organ.modelId,
    xrayMode,
    isolateSelected,
    showLabels,
    crossSectionEnabled,
    crossSectionOffset,
    visibleLayers,
    isPlaying,
    animSpeed,
  ]);

  const organsKey = useMemo(
    () => (sceneMode === 'full-body' ? allOrgans.map((o) => o.modelId).join('|') : organ.modelId),
    [sceneMode, allOrgans, organ.modelId]
  );

  useEffect(() => {
    if (viewMode !== '3d') return;
    const container = mountRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer | null = null;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    } catch {
      setWebglError('WebGL unavailable on this device. Switched to interactive 2D anatomical schematic.');
      setViewMode('2d');
      return;
    }

    const gl = renderer.getContext();
    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    const rendererStr = dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || '') : '';
    const isSoftwareGl = /SwiftShader|llvmpipe|softpipe/i.test(rendererStr);

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isSoftwareGl ? 1 : 2));
    renderer.setSize(container.clientWidth || 640, container.clientHeight || 460);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.06;
    renderer.localClippingEnabled = true;
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#ebf2f9');

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;

    const camera = new THREE.PerspectiveCamera(
      38,
      (container.clientWidth || 640) / Math.max(1, container.clientHeight || 460),
      0.1,
      120
    );

    // 3-Point Academic Medical Studio Lighting
    const hemi = new THREE.HemisphereLight('#ffffff', '#cbd5e1', 0.9);
    scene.add(hemi);
    const keyLight = new THREE.DirectionalLight('#fff7ed', 2.05);
    keyLight.position.set(4.5, 7.5, 6.0);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    scene.add(keyLight);
    const rimLight = new THREE.DirectionalLight('#93c5fd', 0.95);
    rimLight.position.set(-5.0, 4.0, -4.5);
    scene.add(rimLight);

    // Clean anatomical plinth/floor
    const floor = new THREE.Mesh(
      new THREE.CircleGeometry(3.4, 48),
      new THREE.MeshStandardMaterial({ color: '#dde6f0', roughness: 0.92, metalness: 0.0 })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    scene.add(floor);

    // Cross-section clipping plane (slices anteriorly along Z)
    const clipPlane = new THREE.Plane(new THREE.Vector3(0, 0, -1), 0.15);

    let mainGroup: THREE.Group;
    let organAnimRefs: OrganAnimRefs | null = null;
    let organAnchors: StructureAnchor[] = [];
    let fullBodyBuilt: FullBodyBuildResult | null = null;

    if (sceneMode === 'full-body') {
      fullBodyBuilt = createFullHumanBodyGroup(allOrgans.length > 0 ? allOrgans : [organ]);
      mainGroup = fullBodyBuilt.root;
    } else {
      const built = createOrganCompositeGroup(organ);
      mainGroup = built.root;
      organAnimRefs = built.animRefs;
      organAnchors = built.anchors;
    }
    scene.add(mainGroup);

    // Auto-frame hero assembly
    const bounds = new THREE.Box3().setFromObject(mainGroup);
    const defaultCenter = bounds.getCenter(new THREE.Vector3());
    const sphere = bounds.getBoundingSphere(new THREE.Sphere());
    const vFovRad = THREE.MathUtils.degToRad(camera.fov);
    const fitDist = Math.max(4.6, (sphere.radius / Math.sin(vFovRad / 2)) * (sceneMode === 'full-body' ? 1.15 : 1.24));
    floor.position.y = bounds.min.y - 0.06;

    camera.position.set(defaultCenter.x, defaultCenter.y + sphere.radius * 0.06, defaultCenter.z + fitDist);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.08;
    controls.minDistance = sceneMode === 'full-body' ? 1.1 : Math.max(1.8, fitDist * 0.42);
    controls.maxDistance = Math.max(12.5, fitDist * 2.2);
    controls.target.copy(defaultCenter);
    controls.update();

    // Animation & camera transition state (zero per-frame allocations)
    let rafId: number | null = null;
    let timerId: number | null = null;
    let disposed = false;
    let cameraPosTarget: THREE.Vector3 | null = null;
    let controlsTargetGoal: THREE.Vector3 | null = null;
    let animPhase = 0;
    let lastTickMs = performance.now();
    let lastLabelSyncMs = 0;
    let lastPhaseUiMs = 0;
    const tmpVec = new THREE.Vector3();
    const projVec = new THREE.Vector3();

    const applyVisualState = () => {
      const selId = selectedIdRef.current;
      const activeOrganKey = organRef.current.geometryKey;
      const isXray = xrayRef.current;
      const isIsolate = isolateRef.current;
      const clipOn = crossEnabledRef.current;
      clipPlane.constant = crossOffsetRef.current;

      if (sceneMode === 'full-body' && fullBodyBuilt) {
        const layers = visibleLayersRef.current;
        for (const meta of BODY_LAYER_CATALOG) {
          const grp = fullBodyBuilt.layerGroups[meta.key];
          if (!grp) continue;
          const activeLayer = mapGeometryKeyToLayer(activeOrganKey);
          grp.visible = isIsolate ? meta.key === activeLayer || meta.key === 'skeleton' : Boolean(layers[meta.key]);
        }

        mainGroup.traverse((obj) => {
          if (!(obj instanceof THREE.Mesh)) return;
          const mat = obj.material as THREE.MeshStandardMaterial;
          const gKey = String(obj.userData?.geometryKey || '');
          const lKey = String(obj.userData?.layerKey || '');
          const isActiveOrgan = gKey === activeOrganKey;

          if (isIsolate && lKey !== 'skeleton') {
            obj.visible = isActiveOrgan;
          } else {
            obj.visible = true;
          }

          mat.clippingPlanes = clipOn ? [clipPlane] : [];
          if (lKey === 'skeleton') {
            mat.transparent = isXray || isIsolate;
            mat.opacity = isXray ? 0.24 : isIsolate ? 0.34 : 1.0;
          } else if (lKey === 'integumentary') {
            mat.transparent = true;
            mat.opacity = isXray ? 0.14 : 0.26;
          } else if (lKey === 'muscular') {
            mat.transparent = true;
            mat.opacity = isXray ? 0.2 : 0.56;
          } else {
            mat.transparent = isXray && !isActiveOrgan;
            mat.opacity = isXray ? (isActiveOrgan ? 0.96 : 0.22) : 1.0;
          }
          mat.emissive.set(isActiveOrgan && !obj.userData?.isParticle ? '#1d4ed8' : obj.userData?.isParticle ? mat.color.getStyle() : '#000000');
          mat.emissiveIntensity = isActiveOrgan && !obj.userData?.isParticle ? 0.32 : obj.userData?.isParticle ? 0.45 : 0;
          mat.needsUpdate = true;
        });
      } else {
        mainGroup.traverse((obj) => {
          if (!(obj instanceof THREE.Mesh)) return;
          const mat = obj.material as THREE.MeshStandardMaterial;
          const partId = String(obj.userData?.structureId || '');
          const isParticle = Boolean(obj.userData?.isParticle);
          const isSelected = partId === selId;
          obj.visible = isParticle ? isPlayingRef.current || !isIsolate : !isIsolate || isSelected;
          mat.clippingPlanes = clipOn && !isParticle ? [clipPlane] : [];
          if (!isParticle) {
            mat.transparent = isXray || (Boolean(selId) && !isSelected);
            mat.opacity = isXray ? (isSelected ? 0.94 : 0.24) : isSelected ? 1.0 : 0.88;
            mat.emissive.set(isSelected ? '#1d4ed8' : '#000000');
            mat.emissiveIntensity = isSelected ? 0.28 : 0;
            mat.needsUpdate = true;
          }
        });
      }
    };

    const syncProjectedLabels = (force = false) => {
      const now = performance.now();
      if (!force && now - lastLabelSyncMs < 85) return;
      lastLabelSyncMs = now;
      if (!showLabelsRef.current || !renderer) {
        setProjectedLabels([]);
        return;
      }
      const w = renderer.domElement.clientWidth || container.clientWidth || 640;
      const h = renderer.domElement.clientHeight || container.clientHeight || 460;
      const items: ProjectedLabel[] = [];

      if (sceneMode === 'full-body' && fullBodyBuilt) {
        const activeKey = organRef.current.geometryKey;
        const entries = Object.values(fullBodyBuilt.organAnchors);
        for (const anchor of entries) {
          if (!anchor) continue;
          const lGrp = fullBodyBuilt.layerGroups[anchor.layerKey];
          if (!lGrp || !lGrp.visible) continue;
          if (isolateRef.current && anchor.geometryKey !== activeKey) continue;
          if (anchor.geometryKey === 'skeletal' && activeKey !== 'skeletal') continue;
          projVec.copy(anchor.center).project(camera);
          if (projVec.z > 1) continue;
          const x = (projVec.x * 0.5 + 0.5) * w;
          const y = (-projVec.y * 0.5 + 0.5) * h;
          if (x < 24 || x > w - 24 || y < 44 || y > h - 76) continue;
          items.push({
            id: anchor.geometryKey,
            name: anchor.label,
            colorHex: anchor.geometryKey === activeKey ? '#0D47C9' : '#071A3D',
            x,
            y,
            active: anchor.geometryKey === activeKey,
          });
        }
      } else {
        const selId = selectedIdRef.current;
        for (const anchor of organAnchors) {
          if (isolateRef.current && anchor.id !== selId) continue;
          projVec.copy(anchor.localPos).project(camera);
          if (projVec.z > 1) continue;
          const x = (projVec.x * 0.5 + 0.5) * w;
          const y = (-projVec.y * 0.5 + 0.5) * h;
          if (x < 24 || x > w - 24 || y < 44 || y > h - 76) continue;
          items.push({
            id: anchor.id,
            name: anchor.name,
            colorHex: anchor.colorHex,
            x,
            y,
            active: anchor.id === selId,
          });
        }
      }
      setProjectedLabels(items);
    };

    const scheduleNextFrame = () => {
      if (disposed || rafId !== null || timerId !== null) return;
      if (isSoftwareGl && isPlayingRef.current) {
        timerId = window.setTimeout(() => {
          timerId = null;
          rafId = window.requestAnimationFrame(drawFrame);
        }, 90);
      } else {
        rafId = window.requestAnimationFrame(drawFrame);
      }
    };

    const drawFrame = () => {
      rafId = null;
      if (disposed || !renderer) return;

      const now = performance.now();
      const dt = Math.min(0.08, (now - lastTickMs) / 1000);
      lastTickMs = now;

      let needsMore = false;

      if (isPlayingRef.current) {
        animPhase += dt * 1.9 * animSpeedRef.current;
        if (sceneMode === 'full-body' && fullBodyBuilt) {
          updateFullBodyPhysiologyAnimation(fullBodyBuilt.animRefs, animPhase, tmpVec);
        } else if (organAnimRefs) {
          updateOrganPhysiologyAnimation(organAnimRefs, animPhase, tmpVec);
        }
        if (now - lastPhaseUiMs > 280) {
          lastPhaseUiMs = now;
          setPhaseSummary(getPhysiologyPhaseDescription(organRef.current.geometryKey, animPhase));
        }
        needsMore = true;
      }

      if (cameraPosTarget && controlsTargetGoal) {
        if (isSoftwareGl) {
          camera.position.copy(cameraPosTarget);
          controls.target.copy(controlsTargetGoal);
          cameraPosTarget = null;
          controlsTargetGoal = null;
        } else {
          camera.position.lerp(cameraPosTarget, 0.14);
          controls.target.lerp(controlsTargetGoal, 0.14);
          if (
            camera.position.distanceTo(cameraPosTarget) < 0.035 &&
            controls.target.distanceTo(controlsTargetGoal) < 0.025
          ) {
            camera.position.copy(cameraPosTarget);
            controls.target.copy(controlsTargetGoal);
            cameraPosTarget = null;
            controlsTargetGoal = null;
          } else {
            needsMore = true;
          }
        }
      }

      if (controls.enableDamping) {
        const moved = controls.update();
        if (moved) needsMore = true;
      } else {
        controls.update();
      }

      renderer.render(scene, camera);
      syncProjectedLabels(!isPlayingRef.current);

      if (needsMore) {
        scheduleNextFrame();
      }
    };

    const requestRender = () => {
      if (disposed) return;
      lastTickMs = performance.now();
      scheduleNextFrame();
    };

    updateVisualStateRef.current = () => {
      applyVisualState();
      requestRender();
    };

    replayAnimFnRef.current = () => {
      animPhase = 0;
      setIsPlaying(true);
      setPhaseSummary(getPhysiologyPhaseDescription(organRef.current.geometryKey, 0));
      requestRender();
    };

    cameraPresetFnRef.current = (preset: CameraPreset) => {
      if (preset === 'focus-organ' && sceneMode === 'full-body' && fullBodyBuilt) {
        const anchor = fullBodyBuilt.organAnchors[organRef.current.geometryKey];
        if (anchor) {
          const dist = Math.max(1.85, anchor.radius * 3.1);
          controlsTargetGoal = anchor.center.clone();
          cameraPosTarget = new THREE.Vector3(anchor.center.x, anchor.center.y + anchor.radius * 0.15, anchor.center.z + dist);
          requestRender();
          return;
        }
      }

      controlsTargetGoal = defaultCenter.clone();
      const yOff = defaultCenter.y + sphere.radius * 0.06;
      if (preset === 'front' || preset === 'reset') {
        cameraPosTarget = new THREE.Vector3(defaultCenter.x, yOff, defaultCenter.z + fitDist);
      } else if (preset === 'back') {
        cameraPosTarget = new THREE.Vector3(defaultCenter.x, yOff, defaultCenter.z - fitDist);
      } else if (preset === 'left') {
        cameraPosTarget = new THREE.Vector3(defaultCenter.x - fitDist, yOff, defaultCenter.z);
      } else if (preset === 'right') {
        cameraPosTarget = new THREE.Vector3(defaultCenter.x + fitDist, yOff, defaultCenter.z);
      } else if (preset === 'top') {
        cameraPosTarget = new THREE.Vector3(defaultCenter.x, defaultCenter.y + fitDist, defaultCenter.z + 0.15);
      } else if (preset === 'bottom') {
        cameraPosTarget = new THREE.Vector3(defaultCenter.x, defaultCenter.y - fitDist * 0.72, defaultCenter.z + fitDist * 0.5);
      }
      requestRender();
    };

    controls.addEventListener('start', () => {
      cameraPosTarget = null;
      controlsTargetGoal = null;
    });
    controls.addEventListener('change', requestRender);

    // Raycasting for clicking / hovering organs (Full Body) or structures (Organ Focus)
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let pointerDownPos = { x: 0, y: 0 };

    const pickHit = (clientX: number, clientY: number) => {
      if (!renderer) return null;
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster
        .intersectObjects(mainGroup.children, true)
        .filter((h) => h.object.visible && !h.object.userData?.isParticle);
      return hits[0]?.object ?? null;
    };

    const onPointerDown = (e: PointerEvent) => {
      pointerDownPos = { x: e.clientX, y: e.clientY };
    };
    const onPointerUp = (e: PointerEvent) => {
      const dist = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
      if (dist > 6) return;
      const hitObj = pickHit(e.clientX, e.clientY);
      if (!hitObj) return;
      if (sceneMode === 'full-body') {
        const modelId = String(hitObj.userData?.organModelId || '');
        if (modelId && onSelectOrgan) {
          onSelectOrgan(modelId);
        }
      } else {
        const sid = String(hitObj.userData?.structureId || '');
        if (sid) onSelectStructure(sid);
      }
    };
    const onPointerMove = (e: PointerEvent) => {
      const hitObj = pickHit(e.clientX, e.clientY);
      if (!hitObj) {
        setHoveredName(null);
        renderer!.domElement.style.cursor = 'grab';
        return;
      }
      if (sceneMode === 'full-body') {
        setHoveredName(String(hitObj.userData?.organName || '') || null);
      } else {
        const sid = String(hitObj.userData?.structureId || '');
        const st = organRef.current.structures.find((item) => item.id === sid);
        setHoveredName(st?.name || null);
      }
      renderer!.domElement.style.cursor = 'pointer';
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);
    renderer.domElement.addEventListener('pointermove', onPointerMove);

    const resizeObserver = new ResizeObserver(() => {
      if (!renderer || !container) return;
      const w = Math.max(240, container.clientWidth);
      const h = Math.max(280, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      requestRender();
    });
    resizeObserver.observe(container);

    applyVisualState();
    requestRender();

    return () => {
      disposed = true;
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      if (timerId !== null) window.clearTimeout(timerId);
      resizeObserver.disconnect();
      controls.dispose();
      mainGroup.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry.dispose();
          if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
          else obj.material.dispose();
        }
      });
      floor.geometry.dispose();
      (floor.material as THREE.Material).dispose();
      envTex.dispose();
      pmrem.dispose();
      renderer?.dispose();
    };
  }, [organsKey, sceneMode, viewMode, onSelectStructure, onSelectOrgan]);

  return (
    <div className="relative rounded-2xl border border-slate-200 bg-[#ebf2f9] overflow-hidden shadow-xs">
      {/* Top Left Mode & Hover Badges (solid surfaces, zero backdrop-filter over WebGL) */}
      <div className="absolute top-3 left-3 z-20 flex flex-wrap items-center gap-1.5 max-w-[68%]">
        <span className="rounded-lg bg-[#071A3D] px-2.5 py-1 text-[11px] font-bold text-white shadow-xs">
          {sceneMode === 'full-body' ? `Full Human Body · Focus: ${organ.organ}` : `${organ.organ} · Organ Focus 3D`}
        </span>
        {hoveredName && (
          <span className="rounded-lg bg-white border border-slate-300 px-2.5 py-1 text-[11px] font-bold text-[#0D47C9] shadow-xs">
            Inspect: {hoveredName}
          </span>
        )}
      </div>

      {/* Top Right Mode Switchers: Full Body / Organ Focus / 2D Fallback */}
      <div className="absolute top-3 right-3 z-20 flex flex-wrap items-center gap-1.5">
        {viewMode === '3d' && (
          <div className="inline-flex rounded-lg border border-slate-300 bg-white p-0.5 shadow-xs">
            <button
              type="button"
              onClick={() => setSceneMode('full-body')}
              className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-bold transition ${
                sceneMode === 'full-body' ? 'bg-[#071A3D] text-white' : 'text-slate-700 hover:bg-slate-100'
              }`}
            >
              <User className="w-3 h-3" /> Full Body
            </button>
            <button
              type="button"
              onClick={() => setSceneMode('organ')}
              className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-bold transition ${
                sceneMode === 'organ' ? 'bg-[#0D47C9] text-white' : 'text-slate-700 hover:bg-slate-100'
              }`}
            >
              <Crosshair className="w-3 h-3" /> Organ Focus
            </button>
          </div>
        )}
        <button
          type="button"
          onClick={() => setViewMode(viewMode === '3d' ? '2d' : '3d')}
          className="rounded-lg bg-white border border-slate-300 px-2.5 py-1.5 text-[11px] font-bold text-[#071A3D] hover:bg-slate-50 shadow-xs"
        >
          {viewMode === '3d' ? '2D Map' : '3D Model'}
        </button>
      </div>

      {/* Live Biological Physiology Status Banner (when playing) */}
      {viewMode === '3d' && isPlaying && (
        <div className="absolute top-12 left-3 z-20 max-w-sm rounded-xl border border-emerald-300 bg-white px-3 py-2 shadow-sm">
          <div className="flex items-center gap-1.5 text-[11px] font-extrabold text-emerald-800">
            <Activity className="w-3.5 h-3.5 text-emerald-600" />
            Live Physiology ({animSpeed}x): {phaseSummary.title}
          </div>
          <p className="text-[10px] text-slate-600 leading-snug mt-0.5">{phaseSummary.detail}</p>
        </div>
      )}

      {/* Body System Layer Drawer (Full Body Mode) */}
      {viewMode === '3d' && sceneMode === 'full-body' && layersDrawerOpen && (
        <div className="absolute top-12 right-3 z-20 w-52 rounded-xl border border-slate-300 bg-white p-3 shadow-lg space-y-2">
          <div className="flex items-center justify-between text-[11px] font-extrabold text-[#071A3D]">
            <span>Body System Layers</span>
            <button
              type="button"
              onClick={() => setLayersDrawerOpen(false)}
              className="text-slate-400 hover:text-slate-700 text-xs"
            >
              ✕
            </button>
          </div>
          <div className="grid grid-cols-1 gap-1 max-h-56 overflow-y-auto pr-1">
            {BODY_LAYER_CATALOG.map((layer) => {
              const on = visibleLayers[layer.key];
              return (
                <button
                  key={layer.key}
                  type="button"
                  onClick={() =>
                    setVisibleLayers((prev) => ({ ...prev, [layer.key]: !prev[layer.key] }))
                  }
                  className={`flex items-center justify-between rounded-lg border px-2 py-1 text-[11px] font-bold transition ${
                    on
                      ? 'border-blue-300 bg-blue-50 text-[#071A3D]'
                      : 'border-slate-200 bg-slate-50 text-slate-400'
                  }`}
                >
                  <span className="flex items-center gap-1.5 truncate">
                    <span
                      className="w-2.5 h-2.5 rounded-full border border-slate-300 shrink-0"
                      style={{ backgroundColor: layer.colorHex }}
                    />
                    {layer.label}
                  </span>
                  <span className="text-[9px] uppercase">{on ? 'ON' : 'OFF'}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Main 3D WebGL Canvas + Projected 3D Labels Overlay */}
      {viewMode === '3d' ? (
        <div className="relative w-full h-[420px] sm:h-[510px]">
          <div
            ref={mountRef}
            className="w-full h-full touch-none select-none"
            aria-label={`Interactive 3D ${sceneMode === 'full-body' ? 'Full Human Body and ' : ''}${organ.organ}`}
          />

          {/* 3D Projected Callout Labels */}
          {showLabels && projectedLabels.length > 0 && (
            <div className="pointer-events-none absolute inset-0 z-10 overflow-hidden">
              {projectedLabels.map((lbl) => (
                <button
                  key={lbl.id}
                  type="button"
                  style={{ left: `${lbl.x}px`, top: `${lbl.y}px` }}
                  onClick={() => {
                    if (sceneMode === 'full-body') {
                      const matched = allOrgans.find((o) => o.geometryKey === lbl.id);
                      if (matched && onSelectOrgan) onSelectOrgan(matched.modelId);
                    } else {
                      onSelectStructure(lbl.id);
                    }
                  }}
                  className={`pointer-events-auto absolute -translate-x-1/2 -translate-y-1/2 inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[10px] font-bold shadow-xs transition ${
                    lbl.active
                      ? 'bg-[#071A3D] text-white border-[#F4B728] scale-105 z-20'
                      : 'bg-white text-slate-800 border-slate-300 hover:border-[#0D47C9]'
                  }`}
                >
                  <span
                    className="w-2 h-2 rounded-full shrink-0"
                    style={{ backgroundColor: lbl.colorHex }}
                  />
                  <span className="whitespace-nowrap max-w-[125px] truncate">{lbl.name}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      ) : (
        <div className="w-full min-h-[400px] sm:min-h-[480px] flex flex-col items-center justify-center p-6 pt-14 pb-16 bg-slate-50">
          {webglError && (
            <div className="mb-3 rounded-lg bg-amber-50 border border-amber-200 px-3 py-1.5 text-xs text-amber-900">
              {webglError}
            </div>
          )}
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-3">
            <div className="text-center">
              <div className="text-xs font-bold uppercase tracking-wider text-[#0D47C9]">{organ.system}</div>
              <div className="text-lg font-extrabold text-[#071A3D]">{organ.organ} — Interactive Structure Map</div>
              <p className="text-xs text-slate-500 mt-0.5">Tap any labeled anatomical part to inspect full MDCAT details.</p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {organ.structures.map((st) => {
                const active = st.id === selectedStructureId;
                return (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => onSelectStructure(st.id)}
                    className={`flex items-center gap-2.5 rounded-xl border p-3 text-left text-xs font-bold transition ${
                      active
                        ? 'border-[#0D47C9] bg-blue-50 text-[#071A3D] ring-1 ring-[#0D47C9]'
                        : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    <span
                      className="w-3.5 h-3.5 rounded-full shrink-0 border border-slate-300"
                      style={{ backgroundColor: st.colorHex }}
                    />
                    <span className="truncate">{st.name}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Collapsible Bottom 3D & Physiology Control Dock (solid background, zero backdrop-filter) */}
      {viewMode === '3d' && (
        <div className="absolute bottom-2.5 left-2.5 right-2.5 z-20 flex flex-col items-center pointer-events-none">
          <div className="pointer-events-auto rounded-xl border border-slate-300 bg-white shadow-md px-2.5 py-2 max-w-full space-y-1.5">
            <div className="flex flex-wrap items-center justify-center gap-1 text-[11px] font-bold">
              <button
                type="button"
                onClick={() => setDockOpen((o) => !o)}
                className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2 py-1 text-slate-700 hover:bg-slate-200"
              >
                {dockOpen ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronUp className="w-3.5 h-3.5" />}
                Controls
              </button>

              {/* Real Physiology Animation Playback */}
              <button
                type="button"
                onClick={() => setIsPlaying((p) => !p)}
                className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 transition ${
                  isPlaying ? 'bg-emerald-600 text-white' : 'bg-[#071A3D] text-white hover:bg-[#0D47C9]'
                }`}
              >
                {isPlaying ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
                {isPlaying ? 'Pause' : 'Play Physiology'}
              </button>

              {dockOpen && (
                <>
                  <button
                    type="button"
                    onClick={() => replayAnimFnRef.current?.()}
                    className="rounded-lg bg-slate-100 hover:bg-slate-200 px-2 py-1 text-slate-700"
                    title="Replay Physiology Cycle"
                  >
                    Replay
                  </button>
                  <select
                    aria-label="Animation Speed"
                    value={animSpeed}
                    onChange={(e) => setAnimSpeed(Number(e.target.value) as 0.5 | 1 | 1.5 | 2)}
                    className="rounded-lg border border-slate-200 bg-slate-50 px-1.5 py-1 text-[11px] font-bold text-slate-700"
                  >
                    <option value={0.5}>0.5x</option>
                    <option value={1}>1x</option>
                    <option value={1.5}>1.5x</option>
                    <option value={2}>2x</option>
                  </select>

                  <span className="h-4 w-px bg-slate-200 mx-0.5 hidden sm:inline-block" />

                  {(['front', 'back', 'left', 'right', 'top', 'bottom'] as const).map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => cameraPresetFnRef.current?.(preset)}
                      className="rounded-lg bg-slate-100 hover:bg-[#071A3D] hover:text-white px-2 py-1 capitalize text-slate-700 transition"
                    >
                      {preset}
                    </button>
                  ))}

                  {sceneMode === 'full-body' && (
                    <button
                      type="button"
                      onClick={() => cameraPresetFnRef.current?.('focus-organ')}
                      className="inline-flex items-center gap-1 rounded-lg bg-blue-50 border border-blue-200 hover:bg-[#0D47C9] hover:text-white px-2 py-1 text-[#0D47C9] transition"
                    >
                      <Crosshair className="w-3 h-3" /> Focus {organ.organ}
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      setXrayMode(false);
                      setIsolateSelected(false);
                      setCrossSectionEnabled(false);
                      cameraPresetFnRef.current?.('reset');
                    }}
                    className="inline-flex items-center gap-1 rounded-lg bg-slate-100 hover:bg-slate-200 px-2 py-1 text-slate-700"
                  >
                    <RotateCcw className="w-3 h-3" /> Reset
                  </button>

                  <button
                    type="button"
                    onClick={() => setShowLabels((l) => !l)}
                    className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 transition ${
                      showLabels ? 'bg-[#071A3D] text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                    }`}
                  >
                    <Tag className="w-3 h-3" /> Labels
                  </button>

                  <button
                    type="button"
                    onClick={() => setXrayMode((x) => !x)}
                    className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 transition ${
                      xrayMode ? 'bg-[#0D47C9] text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                    }`}
                  >
                    <Layers className="w-3 h-3" /> X-Ray
                  </button>

                  <button
                    type="button"
                    onClick={() => setIsolateSelected((i) => !i)}
                    className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 transition ${
                      isolateSelected ? 'bg-emerald-600 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                    }`}
                  >
                    <Focus className="w-3 h-3" /> Isolate
                  </button>

                  <button
                    type="button"
                    onClick={() => setCrossSectionEnabled((c) => !c)}
                    className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 transition ${
                      crossSectionEnabled ? 'bg-amber-600 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                    }`}
                  >
                    <Scissors className="w-3 h-3" /> Cross-Section
                  </button>

                  {sceneMode === 'full-body' && (
                    <button
                      type="button"
                      onClick={() => setLayersDrawerOpen((o) => !o)}
                      className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 transition ${
                        layersDrawerOpen ? 'bg-[#0D47C9] text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                      }`}
                    >
                      <Layers className="w-3 h-3" /> Body Layers
                    </button>
                  )}
                </>
              )}
            </div>

            {dockOpen && crossSectionEnabled && (
              <div className="flex items-center justify-center gap-2 pt-1 border-t border-slate-100 text-[10px] font-bold text-slate-700">
                <span>Cross-Section Slice Depth:</span>
                <input
                  type="range"
                  min={-1.0}
                  max={1.2}
                  step={0.05}
                  value={crossSectionOffset}
                  onChange={(e) => setCrossSectionOffset(Number(e.target.value))}
                  className="w-40 accent-[#0D47C9]"
                />
                <span className="font-mono-tabular">{crossSectionOffset.toFixed(2)}</span>
              </div>
            )}
          </div>
          <div className="mt-1 text-[10px] font-semibold text-slate-600 bg-white px-2 py-0.5 rounded border border-slate-200 flex items-center gap-1">
            <Sparkles className="w-3 h-3 text-[#0D47C9]" /> Drag to rotate · Pinch/Scroll to zoom · Click any organ or 3D structure
          </div>
        </div>
      )}
    </div>
  );
};
