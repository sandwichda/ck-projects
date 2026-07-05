import React, { useState, useEffect, useCallback, useRef, useMemo, Suspense } from 'react';
import {
  StyleSheet,
  View,
  Text,
  Pressable,
  ScrollView,
  SafeAreaView,
  useWindowDimensions,
  Modal,
  Linking,
  Platform,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { StatusBar } from 'expo-status-bar';
import { Canvas, useThree } from '@react-three/fiber';
import { OrbitControls, useGLTF, Html } from '@react-three/drei';
import * as THREE from 'three';

// v4 = multi-body rebuild. Bumping the key drops single-model {pos} entries
// whose coords were measured on the old torso.glb (different mesh, different
// coordinate frame).
// v5 = mesh-relative markers. Entries store { vertices: [a,b,c], bary: [u,v,w] }
// instead of world-space { pos }, so markers move with the dynamic body shape.
const STORAGE_KEY = '@infusion_sites_v5';
const BODY_KEY = '@infusion_body_v1';
const EXPIRY_KEY = '@infusion_expiry_hours_v1';
const DEFAULT_EXPIRY_HOURS = 72;
const EXPIRY_PRESETS = [48, 72];
const DOT_SCALE_KEY = '@infusion_dot_scale_v1';
const DEFAULT_DOT_SCALE = 1.0;
const MAX_HISTORY = 50;
const HISTORY_DOTS = 15;

const MODELS = {
  male: {
    url: '/body-male.glb',
    label: 'Male',
    creditTitle: 'UE5 Metahuman Male Blends',
    creditUrl: 'https://sketchfab.com/3d-models/ue5--metahuman--male--blends-3ff1edef26404ade9a7586738a792bda',
    creditAuthor: 'POLYTRICITY',
  },
  female: {
    url: '/body-female.glb',
    label: 'Female',
    creditTitle: 'UE5 Metahuman Female Blends',
    creditUrl: 'https://sketchfab.com/3d-models/ue5--metahuman--female--blends-7c90f6f16b934c76a3557687e83d0992',
    creditAuthor: 'POLYTRICITY',
  },
};
const CC_BY_URL = 'http://creativecommons.org/licenses/by/4.0/';
const KOFI_URL = 'https://ko-fi.com/infusionapp';
const CONTACT_EMAIL = 'appinfusionz@gmail.com';

// Both dynamic models ship 2 morph targets (blend shapes). Names aren't in
// the glTF — they're just "Shape 1" / "Shape 2" until we know what each does.
const MORPH_COUNT = 2;
const DEFAULT_SHAPE = new Array(MORPH_COUNT).fill(0);
const SHAPE_KEY = '@infusion_shape_v1';

const C = {
  bg: '#1a1a2e',
  surface: '#16213e',
  card: '#0f3460',
  green: '#4ecca3',
  yellow: '#f6c90e',
  red: '#e94560',
  textPrimary: '#eaeaea',
  textMuted: '#8892b0',
  border: '#2a2a4a',
  dotHistory: 'rgba(180, 180, 210, 0.85)',
  dotSelected: '#4ecca3',
  canvasBg: '#0a0a1a',
};

// Preload both — they're small (~1.2 MB each) and the chosen body is needed
// the first time the user opens the map view.
Object.values(MODELS).forEach((m) => useGLTF.preload(m.url));

function msToCountdown(ms) {
  if (ms <= 0) return 'EXPIRED';
  const h = Math.floor(ms / 3_600_000);
  const m = Math.floor((ms % 3_600_000) / 60_000);
  return `${h}h ${m}m`;
}
function countdownColor(ms) {
  if (ms <= 0) return C.red;
  if (ms < 24 * 3_600_000) return C.yellow;
  return C.green;
}
function fmtDate(iso) {
  return new Date(iso).toLocaleString(undefined, {
    month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit',
  });
}

// Format a Date as "YYYY-MM-DDTHH:MM" in *local* time, the format expected by
// <input type="datetime-local">.
function dateToLocalInput(d) {
  const pad = (n) => String(n).padStart(2, '0');
  return (
    d.getFullYear() + '-' +
    pad(d.getMonth() + 1) + '-' +
    pad(d.getDate()) + 'T' +
    pad(d.getHours()) + ':' +
    pad(d.getMinutes())
  );
}

// Parse the inverse — "YYYY-MM-DDTHH:MM" interpreted in local time.
// (`new Date(s)` behaviour for this format varies between browsers, so we
// build the Date explicitly from components.)
function localInputToDate(s) {
  if (!s) return null;
  const [datePart, timePart] = s.split('T');
  if (!datePart || !timePart) return null;
  const [y, mo, d] = datePart.split('-').map(Number);
  const [h, mi] = timePart.split(':').map(Number);
  if ([y, mo, d, h, mi].some((n) => Number.isNaN(n))) return null;
  return new Date(y, mo - 1, d, h, mi);
}
function ageDays(iso, now) {
  return Math.floor((now - new Date(iso).getTime()) / 86_400_000);
}

function openLink(url) {
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    window.open(url, '_blank', 'noopener,noreferrer');
  } else {
    Linking.openURL(url).catch(() => {});
  }
}

// ICS date format: UTC YYYYMMDDTHHMMSSZ (no separators).
function formatIcsDate(date) {
  const pad = (n) => String(n).padStart(2, '0');
  return (
    date.getUTCFullYear() +
    pad(date.getUTCMonth() + 1) +
    pad(date.getUTCDate()) +
    'T' +
    pad(date.getUTCHours()) +
    pad(date.getUTCMinutes()) +
    pad(date.getUTCSeconds()) +
    'Z'
  );
}

function buildSiteIcs(entry) {
  const dtstart = formatIcsDate(new Date(entry.expiresAt));
  const dtstamp = formatIcsDate(new Date());
  const uid = `${entry.id}@infusion-tracker`;
  // No VALARM — the calendar app applies its own default reminders for
  // imported events, which keeps the UX simple and avoids preset-snapping
  // weirdness with custom offsets.
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Infusion Tracker//EN',
    'BEGIN:VEVENT',
    `UID:${uid}`,
    `DTSTAMP:${dtstamp}`,
    `DTSTART:${dtstart}`,
    'DURATION:PT30M',
    'SUMMARY:Change infusion site',
    'DESCRIPTION:Time to rotate your insulin pump infusion site.',
    'END:VEVENT',
    'END:VCALENDAR',
    '',
  ].join('\r\n');
}

function downloadSiteIcs(entry) {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return;
  const ics = buildSiteIcs(entry);
  const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'infusion-reminder.ics';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// Reusable scratch vectors. The mesh-relative position math runs each time
// shape changes (~15 markers × 3 verts = 45 lookups); reusing allocations
// keeps GC pressure low.
const _scratch = new THREE.Vector3();
const _vA = new THREE.Vector3();
const _vB = new THREE.Vector3();
const _vC = new THREE.Vector3();
const _bary = new THREE.Vector3();

// Compute the world-space position of vertex vIndex on `mesh`, applying
// the supplied morph weights. We use the explicit weights argument rather
// than reading mesh.morphTargetInfluences so the math stays in sync with
// the React render (the mesh field is mutated in a useEffect, one tick
// behind the state).
function getDisplacedVertexWorld(mesh, vIndex, weights, target) {
  const geo = mesh.geometry;
  target.fromBufferAttribute(geo.attributes.position, vIndex);
  const morphAttrs = geo.morphAttributes && geo.morphAttributes.position;
  if (morphAttrs && weights) {
    for (let i = 0; i < morphAttrs.length; i++) {
      const w = weights[i] ?? 0;
      if (w === 0) continue;
      _scratch.fromBufferAttribute(morphAttrs[i], vIndex);
      target.addScaledVector(_scratch, w);
    }
  }
  target.applyMatrix4(mesh.matrixWorld);
  return target;
}

// Reconstruct a world-space point from { vertices: [a,b,c], bary: [u,v,w] }
// against the current morph state. Returns an [x,y,z] tuple (a plain array,
// since R3F's <mesh position={...}> accepts those).
function computeFaceWorld(mesh, vertices, bary, weights) {
  getDisplacedVertexWorld(mesh, vertices[0], weights, _vA);
  getDisplacedVertexWorld(mesh, vertices[1], weights, _vB);
  getDisplacedVertexWorld(mesh, vertices[2], weights, _vC);
  const u = bary[0], v = bary[1], w = bary[2];
  return [
    u * _vA.x + v * _vB.x + w * _vC.x,
    u * _vA.y + v * _vB.y + w * _vC.y,
    u * _vA.z + v * _vB.z + w * _vC.z,
  ];
}

// ─── 3D scene ───────────────────────────────────────────────────────────────
function Body({ modelUrl, morphWeights, logs, selection, dotR, selR, now, onPick, onReady }) {
  const { scene } = useGLTF(modelUrl);

  // Find the first morphable mesh once per scene. The dynamic POLYTRICITY
  // models have a single mesh with the blend shapes attached.
  const morphMesh = useMemo(() => {
    let found = null;
    scene.traverse((o) => {
      if (!found && o.isMesh && o.morphTargetInfluences?.length) found = o;
    });
    return found;
  }, [scene]);

  // Apply morph weights whenever they change.
  useEffect(() => {
    if (!morphMesh || !morphWeights) return;
    const inf = morphMesh.morphTargetInfluences;
    for (let i = 0; i < inf.length; i++) {
      inf[i] = morphWeights[i] ?? 0;
    }
  }, [morphMesh, morphWeights]);

  // Compute model centre + size from the *base* geometry. We don't recompute
  // on morph changes — keeping the camera frame stable feels better than
  // having it re-fit every time the user nudges a slider.
  const { center, size } = useMemo(() => {
    const box = new THREE.Box3().setFromObject(scene);
    const c = box.getCenter(new THREE.Vector3());
    const s = box.getSize(new THREE.Vector3());
    return { center: c, size: s };
  }, [scene]);

  useEffect(() => { onReady?.({ center, size }); }, [center, size, onReady]);

  // Derive each marker's world position from its stored face+bary against
  // the *current* morph weights. Re-runs only when the inputs change.
  const markerPositions = useMemo(() => {
    if (!morphMesh) return [];
    // Ensure matrixWorld is current before we read vertex world positions.
    morphMesh.updateMatrixWorld();
    return logs.map((log) =>
      log.vertices && log.bary
        ? computeFaceWorld(morphMesh, log.vertices, log.bary, morphWeights)
        : null,
    );
  }, [morphMesh, morphWeights, logs]);

  const selectionPosition = useMemo(() => {
    if (!morphMesh || !selection?.vertices || !selection?.bary) return null;
    morphMesh.updateMatrixWorld();
    return computeFaceWorld(morphMesh, selection.vertices, selection.bary, morphWeights);
  }, [morphMesh, morphWeights, selection]);

  const handleClick = (e) => {
    // R3F's onClick filters out drags (orbit gestures) automatically.
    if (e.button !== undefined && e.button !== 0) return;
    e.stopPropagation();
    const face = e.face;
    const hitMesh = e.object;
    if (!face || !hitMesh) return;
    hitMesh.updateMatrixWorld();
    getDisplacedVertexWorld(hitMesh, face.a, morphWeights, _vA);
    getDisplacedVertexWorld(hitMesh, face.b, morphWeights, _vB);
    getDisplacedVertexWorld(hitMesh, face.c, morphWeights, _vC);
    THREE.Triangle.getBarycoord(e.point, _vA, _vB, _vC, _bary);
    onPick({
      vertices: [face.a, face.b, face.c],
      bary: [_bary.x, _bary.y, _bary.z],
    });
  };

  return (
    <>
      <primitive object={scene} onClick={handleClick} />

      {logs.map((d, i) => {
        const pos = markerPositions[i];
        if (!pos) return null;
        const days = ageDays(d.timestamp, now);
        const label = days === 0 ? '<24h' : `${days}d`;
        return (
          <Marker
            key={d.id}
            position={pos}
            radius={dotR}
            color={C.dotHistory}
            label={label}
          />
        );
      })}

      {selectionPosition && (
        <Marker
          position={selectionPosition}
          radius={selR}
          color={C.dotSelected}
          emissive
        />
      )}
    </>
  );
}

function CameraRig({ frame, resetCounter }) {
  const { camera, controls } = useThree();
  useEffect(() => {
    if (!frame) return;
    const { center, size } = frame;
    const maxDim = Math.max(size.x, size.y, size.z);
    const dist = maxDim * 1.6;
    // Front-on, slightly above mid-body.
    camera.position.set(center.x, center.y + size.y * 0.05, center.z + dist);
    camera.near = Math.max(0.01, maxDim / 1000);
    camera.far = maxDim * 20;
    camera.lookAt(center);
    camera.updateProjectionMatrix();
    // If OrbitControls have an active target (controls is registered via
    // makeDefault), snap it back to the model centre too.
    if (controls && controls.target && typeof controls.update === 'function') {
      controls.target.set(center.x, center.y, center.z);
      controls.update();
    }
  }, [frame, camera, controls, resetCounter]);
  return null;
}

function Marker({ position, radius, color, emissive = false, label }) {
  return (
    <group position={position}>
      <mesh>
        <sphereGeometry args={[radius, 20, 20]} />
        <meshStandardMaterial
          color={color}
          emissive={emissive ? color : '#000'}
          emissiveIntensity={emissive ? 0.7 : 0}
          roughness={0.4}
        />
      </mesh>
      {label ? (
        <Html
          position={[0, radius * 3, 0]}
          center
          style={{
            color: '#fff',
            fontSize: 11,
            fontWeight: 700,
            letterSpacing: 0.3,
            padding: '1px 5px',
            background: 'rgba(0,0,0,0.55)',
            borderRadius: 4,
            whiteSpace: 'nowrap',
            userSelect: 'none',
            pointerEvents: 'none',
            transform: 'translate(0, -2px)',
          }}
        >
          {label}
        </Html>
      ) : null}
    </group>
  );
}

function Scene({
  modelUrl, morphWeights, dotScale,
  logs, selection, onPick, onReady, frame, now, resetCounter,
}) {
  const maxDim = frame ? Math.max(frame.size.x, frame.size.y, frame.size.z) : 1;
  const dotR = maxDim * 0.006 * dotScale;
  const selR = maxDim * 0.011 * dotScale;
  const target = frame ? [frame.center.x, frame.center.y, frame.center.z] : [0, 0, 0];

  return (
    <>
      <ambientLight intensity={0.55} />
      <directionalLight position={[3, 5, 4]} intensity={1.1} />
      <directionalLight position={[-4, 2, -3]} intensity={0.4} />
      <hemisphereLight args={['#b1e1ff', '#1a1a2e', 0.35]} />

      <Body
        modelUrl={modelUrl}
        morphWeights={morphWeights}
        logs={logs}
        selection={selection}
        dotR={dotR}
        selR={selR}
        now={now}
        onPick={onPick}
        onReady={onReady}
      />

      <CameraRig frame={frame} resetCounter={resetCounter} />
      <OrbitControls
        target={target}
        enablePan={true}
        minDistance={maxDim * 0.18}
        maxDistance={maxDim * 4}
        makeDefault
      />
    </>
  );
}

// ─── App ────────────────────────────────────────────────────────────────────
export default function App() {
  const { width: windowWidth, height: windowHeight } = useWindowDimensions();
  const [logs, setLogs] = useState([]);
  const [now, setNow] = useState(Date.now());
  const [view, setView] = useState('home'); // 'home' | 'map'
  const [aboutOpen, setAboutOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [shapeExpanded, setShapeExpanded] = useState(false);
  const [selection, setSelection] = useState(null); // { vertices: [a,b,c], bary: [u,v,w] } mesh-relative
  const [frame, setFrame] = useState(null); // { center, size } from the model
  const [bodyId, setBodyId] = useState(null); // 'male' | 'female' | null (not chosen yet)
  const [expiryHours, setExpiryHours] = useState(DEFAULT_EXPIRY_HOURS);
  const [morphWeights, setMorphWeights] = useState(DEFAULT_SHAPE);
  const [dotScale, setDotScale] = useState(DEFAULT_DOT_SCALE);
  const [resetCounter, setResetCounter] = useState(0);
  // When non-null, save uses this timestamp instead of `new Date()`. Useful
  // when the user installs an infusion and forgets to log it until later.
  const [customPlacementTs, setCustomPlacementTs] = useState(null);
  const [adjustingTime, setAdjustingTime] = useState(false);
  const [bootLoaded, setBootLoaded] = useState(false);

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(id);
  }, []);

  // Boot: load chosen body and site logs together so we don't flash the
  // picker screen for users who already chose.
  useEffect(() => {
    (async () => {
      try {
        const [storedBody, storedLogs, storedExpiry, storedShape, storedDotScale] =
          await Promise.all([
            AsyncStorage.getItem(BODY_KEY),
            AsyncStorage.getItem(STORAGE_KEY),
            AsyncStorage.getItem(EXPIRY_KEY),
            AsyncStorage.getItem(SHAPE_KEY),
            AsyncStorage.getItem(DOT_SCALE_KEY),
          ]);
        if (storedBody && MODELS[storedBody]) setBodyId(storedBody);
        if (storedLogs) setLogs(JSON.parse(storedLogs));
        const parsedExpiry = parseInt(storedExpiry, 10);
        if (parsedExpiry > 0) setExpiryHours(parsedExpiry);
        if (storedShape) {
          const parsed = JSON.parse(storedShape);
          if (Array.isArray(parsed) && parsed.length === MORPH_COUNT) {
            setMorphWeights(parsed);
          }
        }
        const parsedDotScale = parseFloat(storedDotScale);
        if (!isNaN(parsedDotScale) && parsedDotScale > 0) setDotScale(parsedDotScale);
      } catch (e) {
        console.error('[InfusionTracker] boot load failed', e);
      } finally {
        setBootLoaded(true);
      }
    })();
  }, []);

  const updateDotScale = (value) => {
    setDotScale(value);
    AsyncStorage.setItem(DOT_SCALE_KEY, String(value)).catch(() => {});
  };

  const updateMorphWeight = (idx, value) => {
    setMorphWeights((prev) => {
      const next = prev.slice();
      next[idx] = value;
      AsyncStorage.setItem(SHAPE_KEY, JSON.stringify(next)).catch((e) =>
        console.error('[InfusionTracker] shape save failed', e),
      );
      return next;
    });
  };

  const resetMorphWeights = () => {
    setMorphWeights(DEFAULT_SHAPE);
    AsyncStorage.setItem(SHAPE_KEY, JSON.stringify(DEFAULT_SHAPE)).catch(() => {});
    setDotScale(DEFAULT_DOT_SCALE);
    AsyncStorage.setItem(DOT_SCALE_KEY, String(DEFAULT_DOT_SCALE)).catch(() => {});
  };

  const updateExpiryHours = async (hours) => {
    try {
      await AsyncStorage.setItem(EXPIRY_KEY, String(hours));
      setExpiryHours(hours);
    } catch (e) {
      console.error('[InfusionTracker] expiry save failed', e);
    }
  };

  const completeFirstRun = async ({ bodyId: chosenBody, expiryHours: chosenHours }) => {
    try {
      await AsyncStorage.multiSet([
        [BODY_KEY, chosenBody],
        [EXPIRY_KEY, String(chosenHours)],
      ]);
      setBodyId(chosenBody);
      setExpiryHours(chosenHours);
    } catch (e) {
      console.error('[InfusionTracker] first-run save failed', e);
    }
  };

  const resetBody = async () => {
    try {
      await AsyncStorage.multiRemove([BODY_KEY, STORAGE_KEY, SHAPE_KEY]);
      setBodyId(null);
      setLogs([]);
      setSelection(null);
      setView('home');
      setAboutOpen(false);
      setSettingsOpen(false);
      setMorphWeights(DEFAULT_SHAPE);
    } catch (e) {
      console.error('[InfusionTracker] reset failed', e);
    }
  };

  const applyImportedData = async (data) => {
    // Persist all keys atomically, then update React state to match.
    // Caller has already validated `data`. Older backups missing newer
    // fields fall back to defaults. `reminderOffsetHours` may still be
    // present in older v1 backups; it's ignored (the feature was removed).
    const morphs = Array.isArray(data.morphWeights) && data.morphWeights.length === MORPH_COUNT
      ? data.morphWeights
      : DEFAULT_SHAPE;
    const scale = typeof data.dotScale === 'number' && data.dotScale > 0
      ? data.dotScale
      : DEFAULT_DOT_SCALE;
    await AsyncStorage.multiSet([
      [BODY_KEY, data.bodyId],
      [EXPIRY_KEY, String(data.expiryHours ?? DEFAULT_EXPIRY_HOURS)],
      [SHAPE_KEY, JSON.stringify(morphs)],
      [DOT_SCALE_KEY, String(scale)],
      [STORAGE_KEY, JSON.stringify(data.logs ?? [])],
    ]);
    setBodyId(data.bodyId);
    setExpiryHours(data.expiryHours ?? DEFAULT_EXPIRY_HOURS);
    setMorphWeights(morphs);
    setDotScale(scale);
    setLogs(data.logs ?? []);
    setSelection(null);
    setView('home');
    setSettingsOpen(false);
  };

  const saveSite = async () => {
    if (!selection?.vertices || !selection?.bary || !bodyId) return;
    // Clamp any backdated time to the present-or-past — future placements
    // don't make sense for an infusion timer.
    const now = Date.now();
    const placedMs = customPlacementTs
      ? Math.min(customPlacementTs.getTime(), now)
      : now;
    const ts = new Date(placedMs);
    const entry = {
      // id is stable per save so re-adding to calendar updates the same event.
      id: String(now),
      timestamp: ts.toISOString(),
      vertices: selection.vertices,
      bary: selection.bary,
      bodyId,
      expiresAt: new Date(placedMs + expiryHours * 3_600_000).toISOString(),
    };
    try {
      const updated = [entry, ...logs].slice(0, MAX_HISTORY);
      await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
      setLogs(updated);
      setSelection(null);
      setCustomPlacementTs(null);
      setAdjustingTime(false);
      setView('home');
    } catch (e) {
      console.error('[InfusionTracker] save failed', e);
    }
  };

  const cancelSelection = () => {
    setSelection(null);
    setCustomPlacementTs(null);
    setAdjustingTime(false);
    setView('home');
  };

  // Defensive: only show entries for the currently-selected body. Markers
  // placed on one body don't map to another body's coordinate frame.
  const myLogs = bodyId ? logs.filter((l) => (l.bodyId ?? bodyId) === bodyId) : [];
  const mostRecent = myLogs[0] ?? null;
  const msLeft = mostRecent ? new Date(mostRecent.expiresAt).getTime() - now : null;
  const headerColor = msLeft !== null ? countdownColor(msLeft) : C.textMuted;

  // ─── Boot gates ────────────────────────────────────────────────────────────
  if (!bootLoaded) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <StatusBar style="light" />
      </SafeAreaView>
    );
  }
  if (!bodyId) {
    return <FirstRunSetup initialExpiry={expiryHours} onComplete={completeFirstRun} />;
  }

  // ─── Map view ──────────────────────────────────────────────────────────────
  if (view === 'map') {
    const PAD = 16;
    const canvasW = Math.min(windowWidth - PAD * 2, 460);
    const canvasH = Math.min(windowHeight * 0.55, 580);
    const recentDots = myLogs.slice(0, HISTORY_DOTS);

    const shapeIsDefault = morphWeights.every((w) => w === 0);

    return (
      <SafeAreaView style={styles.safeArea}>
        <StatusBar style="light" />
        <ScrollView
          contentContainerStyle={styles.mapScroll}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.topBar}>
            <Pressable onPress={cancelSelection} style={styles.backBtn}>
              <Text style={styles.backBtnText}>← Back</Text>
            </Pressable>
            <Text style={[styles.sideTitle, { color: C.green }]}>
              PLACE SITE
            </Text>
            <Pressable
              onPress={() => setResetCounter((v) => v + 1)}
              style={[styles.backBtn, { alignItems: 'flex-end' }]}
              hitSlop={6}
            >
              <Text style={styles.backBtnText}>↺ Reset</Text>
            </Pressable>
          </View>

          <View
            style={{
              width: canvasW,
              height: canvasH,
              borderRadius: 16,
              overflow: 'hidden',
              borderWidth: 2,
              borderColor: selection ? C.green : C.border,
              alignSelf: 'center',
              backgroundColor: C.canvasBg,
            }}
          >
            <Canvas
              camera={{ position: [0, 0, 3], fov: 35, near: 0.01, far: 100 }}
              gl={{ antialias: true, preserveDrawingBuffer: false }}
            >
              <Suspense fallback={null}>
                <Scene
                  modelUrl={MODELS[bodyId].url}
                  morphWeights={morphWeights}
                  dotScale={dotScale}
                  logs={recentDots}
                  selection={selection}
                  onPick={setSelection}
                  onReady={setFrame}
                  frame={frame}
                  now={now}
                  resetCounter={resetCounter}
                />
              </Suspense>
            </Canvas>
          </View>

          <Text style={styles.hint}>
            Drag to rotate · scroll to zoom · tap the body to place a marker
          </Text>

          <View style={styles.shapePanel}>
            <Pressable
              onPress={() => setShapeExpanded((v) => !v)}
              style={styles.shapeHeader}
              hitSlop={6}
            >
              <View style={styles.shapeHeaderLeft}>
                <Text style={styles.shapeCaret}>{shapeExpanded ? '▼' : '▶'}</Text>
                <Text style={styles.shapeTitle}>Body Shape</Text>
                {!shapeExpanded && !shapeIsDefault && (
                  <View style={styles.shapeNonDefaultDot} />
                )}
              </View>
              {shapeExpanded && (
                <Pressable
                  onPress={(e) => { e.stopPropagation?.(); resetMorphWeights(); }}
                  hitSlop={8}
                >
                  <Text style={styles.shapeResetText}>Reset</Text>
                </Pressable>
              )}
            </Pressable>

            {shapeExpanded && (
              <>
                {morphWeights.map((v, i) => (
                  <ShapeSlider
                    key={i}
                    label={`Shape ${i + 1}`}
                    value={v}
                    min={0}
                    max={1}
                    step={0.01}
                    onChange={(val) => updateMorphWeight(i, val)}
                  />
                ))}
                <ShapeSlider
                  label="Site Size"
                  value={dotScale}
                  min={0.4}
                  max={2.0}
                  step={0.05}
                  onChange={updateDotScale}
                />
                <Text style={styles.shapeHelp}>
                  Sites stay where placed; older dots may not perfectly track shape changes.
                </Text>
              </>
            )}
          </View>

          {selection ? (
            <View style={styles.actionCard}>
              <Pressable
                style={({ pressed }) => [styles.btnSave, pressed && styles.btnSavePressed]}
                onPress={saveSite}
              >
                <Text style={styles.btnSaveText}>
                  Save New Site & Start {expiryHours} h Timer
                </Text>
              </Pressable>

              {customPlacementTs && (
                <Text style={styles.placementHint}>
                  Will save as placed at {fmtDate(customPlacementTs.toISOString())}
                </Text>
              )}

              {adjustingTime ? (
                <View style={styles.placementAdjust}>
                  <Text style={styles.placementLabel}>Placement time:</Text>
                  {Platform.OS === 'web' ? (
                    <input
                      type="datetime-local"
                      value={dateToLocalInput(customPlacementTs ?? new Date())}
                      max={dateToLocalInput(new Date())}
                      onChange={(e) => {
                        const d = localInputToDate(e.target.value);
                        if (d) setCustomPlacementTs(d);
                      }}
                      style={{
                        padding: '6px 8px',
                        borderRadius: 6,
                        border: `1.5px solid ${C.border}`,
                        background: C.bg,
                        color: C.textPrimary,
                        fontSize: 14,
                        fontWeight: 600,
                        colorScheme: 'dark',
                      }}
                    />
                  ) : null}
                  <Pressable
                    onPress={() => { setAdjustingTime(false); setCustomPlacementTs(null); }}
                    hitSlop={6}
                    style={{ padding: 6 }}
                  >
                    <Text style={styles.placementResetText}>Reset to current time</Text>
                  </Pressable>
                </View>
              ) : (
                <Pressable
                  onPress={() => { setCustomPlacementTs(new Date()); setAdjustingTime(true); }}
                  hitSlop={6}
                  style={{ padding: 6 }}
                >
                  <Text style={styles.placementSetText}>Set a different placement time…</Text>
                </Pressable>
              )}

              <Pressable
                style={({ pressed }) => [styles.btnCancel, pressed && styles.btnCancelPressed]}
                onPress={cancelSelection}
              >
                <Text style={styles.btnCancelText}>Cancel</Text>
              </Pressable>
            </View>
          ) : (
            <View style={styles.legendCard}>
              <View style={styles.legendRow}>
                <View style={[styles.legendDot, { backgroundColor: C.dotHistory }]} />
                <Text style={styles.legendText}>
                  Recent sites ({recentDots.length} shown)
                </Text>
              </View>
              <Text style={styles.legendHelp}>
                Rotate the model and tap to place a new marker.
              </Text>
            </View>
          )}
        </ScrollView>
      </SafeAreaView>
    );
  }

  // ─── Home view ─────────────────────────────────────────────────────────────
  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar style="light" />
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        bounces={false}
      >
        <Text style={styles.heading}>Infusion Site Tracker</Text>

        <View style={[styles.banner, { borderColor: headerColor }]}>
          {mostRecent ? (
            <>
              <Text style={[styles.countdown, { color: headerColor }]}>
                {msToCountdown(msLeft)}
              </Text>
              <Text style={styles.bannerLabel}>until expiry</Text>
              <View style={styles.bannerDivider} />
              <Text style={styles.bannerDetail}>
                Placed: {fmtDate(mostRecent.timestamp)}
              </Text>
              <Text style={styles.bannerDetail}>
                Expires: {fmtDate(mostRecent.expiresAt)}
              </Text>
              {Platform.OS === 'web' && (
                <Pressable
                  style={({ pressed }) => [styles.reminderBtn, pressed && styles.reminderBtnPressed]}
                  onPress={() => downloadSiteIcs(mostRecent)}
                  hitSlop={4}
                >
                  <Text style={styles.reminderBtnText}>
                    🔔  Add reminder to calendar
                  </Text>
                </Pressable>
              )}
            </>
          ) : (
            <Text style={styles.bannerPlaceholder}>
              No sites logged yet.{'\n'}Tap below to begin.
            </Text>
          )}
        </View>

        <Pressable
          style={({ pressed }) => [styles.primaryBtn, pressed && styles.primaryBtnPressed]}
          onPress={() => setView('map')}
        >
          <Text style={styles.primaryBtnText}>+ Add New Site</Text>
          <Text style={styles.primaryBtnSub}>Tap the body model to place</Text>
        </Pressable>

        {myLogs.length > 0 && (
          <View style={styles.historyCard}>
            <Text style={styles.historyTitle}>Recent Sites</Text>
            {myLogs.slice(0, 6).map((log, i) => {
              const isCurrent = i === 0;
              // Only the current site has a live countdown — once a new site
              // is started, prior timers become irrelevant.
              const logMs = isCurrent ? new Date(log.expiresAt).getTime() - now : null;
              const dotColor = isCurrent ? countdownColor(logMs) : C.textMuted;
              const days = ageDays(log.timestamp, now);
              const subtitle = isCurrent
                ? (logMs > 0 ? `${msToCountdown(logMs)} remaining` : 'Expired')
                : (days === 0 ? 'placed <24h ago' : `placed ${days}d ago`);
              return (
                <View key={log.id} style={styles.historyRow}>
                  <View style={[styles.historyDot, { backgroundColor: dotColor }]} />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.historyText}>
                      {isCurrent ? 'Current · ' : ''}{fmtDate(log.timestamp)}
                    </Text>
                    <Text style={[styles.historyExpiry, { color: dotColor }]}>
                      {subtitle}
                    </Text>
                  </View>
                </View>
              );
            })}
          </View>
        )}

        <View style={styles.footerBtnRow}>
          <Pressable
            style={({ pressed }) => [styles.aboutBtn, pressed && styles.aboutBtnPressed]}
            onPress={() => setAboutOpen(true)}
          >
            <Text style={styles.aboutBtnText}>About</Text>
          </Pressable>
          <Pressable
            style={({ pressed }) => [styles.aboutBtn, pressed && styles.aboutBtnPressed]}
            onPress={() => setSettingsOpen(true)}
          >
            <Text style={styles.aboutBtnText}>Settings</Text>
          </Pressable>
        </View>
      </ScrollView>

      <AboutModal
        visible={aboutOpen}
        onClose={() => setAboutOpen(false)}
      />
      <SettingsModal
        visible={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        bodyId={bodyId}
        onResetBody={resetBody}
        expiryHours={expiryHours}
        onSetExpiryHours={updateExpiryHours}
        dotScale={dotScale}
        logs={logs}
        morphWeights={morphWeights}
        onImport={applyImportedData}
      />
    </SafeAreaView>
  );
}

// ─── Shape slider (web-only HTML range input) ──────────────────────────────
function ShapeSlider({ label, value, onChange, min = 0, max = 1, step = 0.01 }) {
  // Percent display: scale value into the slider's range so e.g. min=0.4,
  // max=2.0 reads 0% at 0.4 and 100% at 2.0. For the standard 0-1 morph
  // sliders this collapses to the original Math.round(value * 100).
  const range = max - min;
  const percent = range > 0 ? Math.round(((value - min) / range) * 100) : 0;
  return (
    <View style={styles.shapeRow}>
      <Text style={styles.shapeLabel}>{label}</Text>
      {Platform.OS === 'web' ? (
        <input
          type="range"
          min={min}
          max={max}
          step={step}
          value={value}
          onChange={(e) => onChange(parseFloat(e.target.value))}
          style={{
            flex: 1,
            accentColor: C.green,
            margin: '0 10px',
            cursor: 'pointer',
            background: 'transparent',
          }}
        />
      ) : null}
      <Text style={styles.shapeValue}>{percent}%</Text>
    </View>
  );
}

// ─── First-run setup (body + timer) ────────────────────────────────────────
function FirstRunSetup({ initialExpiry, onComplete }) {
  const [selectedBody, setSelectedBody] = useState(null);
  const [selectedHours, setSelectedHours] = useState(initialExpiry ?? DEFAULT_EXPIRY_HOURS);

  const canSubmit = selectedBody !== null;

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar style="light" />
      <ScrollView contentContainerStyle={styles.scrollContent} bounces={false}>
        <Text style={styles.heading}>Infusion Site Tracker</Text>

        <View style={styles.pickerIntro}>
          <Text style={styles.pickerIntroTitle}>Welcome</Text>
          <Text style={styles.pickerIntroBody}>
            Pick the body model you'd like to use, and the timer that matches
            your infusion set.
          </Text>
          <Text style={styles.pickerIntroHelp}>
            You can change either later via About. Switching body type clears
            your saved site history; switching timer doesn't.
          </Text>
        </View>

        <Text style={styles.sectionLabel}>Body Type</Text>
        {Object.entries(MODELS).map(([id, m]) => {
          const active = selectedBody === id;
          return (
            <Pressable
              key={id}
              style={({ pressed }) => [
                styles.primaryBtn,
                active && styles.primaryBtnActive,
                pressed && styles.primaryBtnPressed,
              ]}
              onPress={() => setSelectedBody(id)}
            >
              <Text style={[styles.primaryBtnText, active && styles.primaryBtnTextActive]}>
                {m.label}
              </Text>
            </Pressable>
          );
        })}

        <Text style={[styles.sectionLabel, { marginTop: 8 }]}>Default Timer</Text>
        <View style={[styles.timerChipRow, { marginBottom: 22 }]}>
          {EXPIRY_PRESETS.map((h) => {
            const active = selectedHours === h;
            return (
              <Pressable
                key={h}
                style={[styles.timerChip, active && styles.timerChipActive]}
                onPress={() => setSelectedHours(h)}
              >
                <Text style={[styles.timerChipText, active && styles.timerChipTextActive]}>
                  {h} h
                </Text>
              </Pressable>
            );
          })}
        </View>

        <Pressable
          disabled={!canSubmit}
          style={({ pressed }) => [
            styles.btnSave,
            !canSubmit && styles.btnSaveDisabled,
            pressed && canSubmit && styles.btnSavePressed,
          ]}
          onPress={() => onComplete({ bodyId: selectedBody, expiryHours: selectedHours })}
        >
          <Text style={styles.btnSaveText}>
            {canSubmit ? 'Continue' : 'Pick a body to continue'}
          </Text>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}

// ─── About modal ────────────────────────────────────────────────────────────
function AboutModal({ visible, onClose }) {
  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <Pressable style={styles.modalBackdrop} onPress={onClose}>
        <Pressable style={styles.modalCard} onPress={() => {}}>
          <ScrollView contentContainerStyle={{ paddingBottom: 4 }} bounces={false}>
            <Text style={styles.modalTitle}>About</Text>

            <Text style={styles.modalBody}>
              Infusion Site Tracker — keep track of your insulin pump infusion
              sites and rotate them on a 3D body model.
            </Text>

            <Text style={[styles.modalTagline]}>Developed in NZ. Free to the world.</Text>
            <Text style={styles.modalCopyright}>© 2026 Conor Keena</Text>

            <View style={styles.modalDivider} />

            <Text style={styles.modalSection}>Contact</Text>
            <Text style={styles.modalBody}>
              Feedback, ideas, or bug reports —{' '}
              <Text style={styles.modalLink} onPress={() => openLink(`mailto:${CONTACT_EMAIL}`)}>
                {CONTACT_EMAIL}
              </Text>
            </Text>

            <View style={styles.modalDivider} />

            <Text style={styles.modalSection}>Support</Text>
            <Text style={[styles.modalBody, { marginBottom: 10 }]}>
              The app is free. If it's useful to you, you can chip in via Ko-fi.
            </Text>
            <Pressable
              style={({ pressed }) => [styles.donateBtn, pressed && styles.donateBtnPressed]}
              onPress={() => openLink(KOFI_URL)}
            >
              <Text style={styles.donateBtnText}>☕  Buy me a coffee on Ko-fi</Text>
            </Pressable>

            <View style={styles.modalDivider} />

            <Text style={styles.modalSection}>3D Model Credits</Text>
            {Object.entries(MODELS).map(([id, m]) => (
              <Text key={id} style={[styles.modalBody, { marginBottom: 8 }]}>
                <Text style={styles.modalLink} onPress={() => openLink(m.creditUrl)}>
                  "{m.creditTitle}"
                </Text>
                {' '}by {m.creditAuthor} is licensed under{' '}
                <Text style={styles.modalLink} onPress={() => openLink(CC_BY_URL)}>
                  CC Attribution 4.0
                </Text>
                .
              </Text>
            ))}

            <Pressable style={styles.modalClose} onPress={onClose}>
              <Text style={styles.modalCloseText}>Close</Text>
            </Pressable>
          </ScrollView>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

// ─── Settings modal ────────────────────────────────────────────────────────
function SettingsModal({
  visible, onClose,
  bodyId, onResetBody,
  expiryHours, onSetExpiryHours,
  dotScale,
  logs, morphWeights, onImport,
}) {
  const [confirmReset, setConfirmReset] = useState(false);
  const [pendingBody, setPendingBody] = useState(null);
  const [importError, setImportError] = useState(null);
  const [pendingImport, setPendingImport] = useState(null); // parsed JSON awaiting confirm
  const fileInputRef = useRef(null);

  const close = () => {
    setConfirmReset(false);
    setPendingBody(null);
    setImportError(null);
    setPendingImport(null);
    onClose();
  };

  const handleBodyChipPress = (id) => {
    if (id === bodyId) return;
    setPendingBody(id);
    setConfirmReset(true);
  };

  const exportBackup = () => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;
    const data = {
      app: 'infusion-tracker',
      version: 1,
      exportedAt: new Date().toISOString(),
      bodyId,
      expiryHours,
      morphWeights,
      dotScale,
      logs,
    };
    const json = JSON.stringify(data, null, 2);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const date = new Date().toISOString().slice(0, 10);
    const a = document.createElement('a');
    a.href = url;
    a.download = `infusion-tracker-backup-${date}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const validateBackup = (data) => {
    if (!data || typeof data !== 'object') return 'File is not valid JSON.';
    if (data.app !== 'infusion-tracker') return 'File is not an Infusion Tracker backup.';
    if (data.version !== 1) return `Backup version ${data.version} is not supported.`;
    if (!data.bodyId || !MODELS[data.bodyId]) return 'Backup has an unknown body type.';
    if (!Array.isArray(data.logs)) return 'Backup logs are missing or invalid.';
    return null;
  };

  const onFilePicked = (event) => {
    const file = event.target.files?.[0];
    event.target.value = ''; // reset so picking the same file again still triggers onChange
    if (!file) return;
    const reader = new FileReader();
    reader.onerror = () => setImportError('Could not read the file.');
    reader.onload = () => {
      let data = null;
      try {
        data = JSON.parse(reader.result);
      } catch {
        setImportError('File is not valid JSON.');
        return;
      }
      const err = validateBackup(data);
      if (err) {
        setImportError(err);
        return;
      }
      setImportError(null);
      setPendingImport(data);
    };
    reader.readAsText(file);
  };

  const confirmImport = async () => {
    if (!pendingImport) return;
    try {
      await onImport(pendingImport);
      setPendingImport(null);
    } catch (e) {
      console.error('[InfusionTracker] import failed', e);
      setImportError('Could not apply the backup.');
      setPendingImport(null);
    }
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={close}
    >
      <Pressable style={styles.modalBackdrop} onPress={close}>
        <Pressable style={styles.modalCard} onPress={() => {}}>
          <ScrollView contentContainerStyle={{ paddingBottom: 4 }} bounces={false}>
            <Text style={styles.modalTitle}>Settings</Text>

            <Text style={styles.modalSection}>Body Type</Text>
            <Text style={[styles.modalBody, { marginBottom: 10 }]}>
              Switching body type clears your site history — markers don't
              translate between models.
            </Text>
            <View style={styles.timerChipRow}>
              {Object.entries(MODELS).map(([id, m]) => {
                const active = bodyId === id;
                return (
                  <Pressable
                    key={id}
                    style={[styles.timerChip, active && styles.timerChipActive]}
                    onPress={() => handleBodyChipPress(id)}
                  >
                    <Text style={[styles.timerChipText, active && styles.timerChipTextActive]}>
                      {m.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            {confirmReset && pendingBody && (
              <View style={{ marginTop: 12 }}>
                <Text style={[styles.modalBody, { color: C.red, marginBottom: 10 }]}>
                  Switching to {MODELS[pendingBody]?.label} will permanently
                  delete all your saved sites. Continue?
                </Text>
                <Pressable
                  style={({ pressed }) => [styles.btnCancel, pressed && styles.btnCancelPressed]}
                  onPress={onResetBody}
                >
                  <Text style={styles.btnCancelText}>Yes, clear history & change body</Text>
                </Pressable>
                <Pressable
                  style={{ marginTop: 8, alignSelf: 'center', padding: 8 }}
                  onPress={() => { setConfirmReset(false); setPendingBody(null); }}
                >
                  <Text style={{ color: C.textMuted, fontSize: 13 }}>Keep current body</Text>
                </Pressable>
              </View>
            )}

            <View style={styles.modalDivider} />

            <Text style={styles.modalSection}>Default Timer</Text>
            <Text style={[styles.modalBody, { marginBottom: 10 }]}>
              How long each new site lasts. Existing sites keep their original
              countdown.
            </Text>
            <View style={styles.timerChipRow}>
              {EXPIRY_PRESETS.map((h) => {
                const active = expiryHours === h;
                return (
                  <Pressable
                    key={h}
                    style={[styles.timerChip, active && styles.timerChipActive]}
                    onPress={() => onSetExpiryHours(h)}
                  >
                    <Text style={[styles.timerChipText, active && styles.timerChipTextActive]}>
                      {h} h
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <View style={styles.modalDivider} />

            <Text style={styles.modalSection}>Backup & Move to a New Phone</Text>
            <Text style={[styles.modalBody, { marginBottom: 10 }]}>
              Tap Export to download a backup file with your sites and settings.
              To move to a new phone, email the file to yourself or use AirDrop,
              open the app on the new phone, and tap Import.
            </Text>

            {Platform.OS === 'web' ? (
              <>
                <View style={styles.dataBtnRow}>
                  <Pressable
                    style={({ pressed }) => [styles.dataBtn, pressed && styles.dataBtnPressed]}
                    onPress={exportBackup}
                  >
                    <Text style={styles.dataBtnText}>Export backup</Text>
                  </Pressable>
                  <Pressable
                    style={({ pressed }) => [styles.dataBtn, pressed && styles.dataBtnPressed]}
                    onPress={() => fileInputRef.current?.click()}
                  >
                    <Text style={styles.dataBtnText}>Import backup</Text>
                  </Pressable>
                </View>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="application/json,.json"
                  onChange={onFilePicked}
                  style={{ display: 'none' }}
                />
              </>
            ) : (
              <Text style={[styles.modalBody, { color: C.textMuted }]}>
                Import/export is currently only available in the web build.
              </Text>
            )}

            {importError && (
              <Text style={[styles.modalBody, { color: C.red, marginTop: 10 }]}>
                {importError}
              </Text>
            )}

            {pendingImport && (
              <View style={{ marginTop: 12 }}>
                <Text style={[styles.modalBody, { color: C.red, marginBottom: 10 }]}>
                  Import will replace your current sites, body type, timer, and
                  shape with the contents of this file. Continue?
                </Text>
                <Pressable
                  style={({ pressed }) => [styles.btnCancel, pressed && styles.btnCancelPressed]}
                  onPress={confirmImport}
                >
                  <Text style={styles.btnCancelText}>Yes, replace my data</Text>
                </Pressable>
                <Pressable
                  style={{ marginTop: 8, alignSelf: 'center', padding: 8 }}
                  onPress={() => setPendingImport(null)}
                >
                  <Text style={{ color: C.textMuted, fontSize: 13 }}>Cancel</Text>
                </Pressable>
              </View>
            )}

            <Pressable style={styles.modalClose} onPress={close}>
              <Text style={styles.modalCloseText}>Close</Text>
            </Pressable>
          </ScrollView>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

// ─── Styles ─────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: C.bg },
  scrollContent: {
    paddingTop: 12,
    paddingBottom: 48,
    paddingHorizontal: 16,
  },

  mapWrap: {
    flex: 1,
    paddingTop: 12,
    paddingBottom: 24,
    paddingHorizontal: 16,
  },
  mapScroll: {
    paddingTop: 12,
    paddingBottom: 32,
    paddingHorizontal: 16,
  },

  heading: {
    color: C.green,
    fontSize: 22,
    fontWeight: '800',
    letterSpacing: 1.8,
    marginBottom: 16,
    textTransform: 'uppercase',
    textAlign: 'center',
  },

  banner: {
    width: '100%',
    backgroundColor: C.surface,
    borderWidth: 2,
    borderRadius: 14,
    padding: 18,
    alignItems: 'center',
    marginBottom: 22,
  },
  countdown: { fontSize: 42, fontWeight: '900', letterSpacing: 2 },
  bannerLabel: {
    color: C.textMuted,
    fontSize: 12,
    letterSpacing: 1.5,
    textTransform: 'uppercase',
    marginTop: 2,
  },
  bannerDivider: {
    width: '60%', height: 1,
    backgroundColor: C.border,
    marginVertical: 10,
  },
  bannerDetail: { color: C.textMuted, fontSize: 13, marginTop: 2 },
  bannerPlaceholder: {
    color: C.textMuted,
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 22,
  },

  primaryBtn: {
    backgroundColor: C.surface,
    borderWidth: 1.5,
    borderColor: C.green,
    borderRadius: 14,
    paddingVertical: 22,
    alignItems: 'center',
    marginBottom: 22,
  },
  primaryBtnPressed: {
    backgroundColor: '#1d2c4f',
    borderColor: '#7bdbb8',
  },
  primaryBtnActive: {
    backgroundColor: C.green,
    borderColor: C.green,
  },
  primaryBtnText: {
    color: C.green,
    fontSize: 20,
    fontWeight: '900',
    letterSpacing: 2,
  },
  primaryBtnTextActive: {
    color: C.bg,
  },
  primaryBtnSub: {
    color: C.textMuted,
    fontSize: 12,
    letterSpacing: 1.2,
    marginTop: 4,
    textTransform: 'uppercase',
  },

  pickerIntro: {
    width: '100%',
    backgroundColor: C.surface,
    borderRadius: 14,
    padding: 18,
    marginBottom: 22,
    borderWidth: 1,
    borderColor: C.border,
  },
  pickerIntroTitle: {
    color: C.green,
    fontSize: 16,
    fontWeight: '800',
    letterSpacing: 2,
    textTransform: 'uppercase',
    marginBottom: 8,
  },
  pickerIntroBody: {
    color: C.textPrimary,
    fontSize: 14,
    lineHeight: 20,
    marginBottom: 8,
  },
  pickerIntroHelp: {
    color: C.textMuted,
    fontSize: 12,
    lineHeight: 18,
  },

  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  backBtn: {
    minWidth: 70,
    paddingVertical: 6,
  },
  backBtnText: {
    color: C.green,
    fontSize: 16,
    fontWeight: '600',
  },
  sideTitle: {
    fontSize: 18,
    fontWeight: '800',
    letterSpacing: 2,
    flex: 1,
    textAlign: 'center',
  },

  hint: {
    color: C.textMuted,
    fontSize: 13,
    textAlign: 'center',
    marginTop: 10,
  },

  actionCard: {
    width: '100%',
    backgroundColor: C.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: C.green,
    padding: 16,
    alignItems: 'center',
    marginTop: 16,
    gap: 10,
  },
  btnSave: {
    backgroundColor: C.green,
    borderRadius: 10,
    paddingVertical: 15,
    width: '100%',
    alignItems: 'center',
  },
  btnSavePressed: { opacity: 0.8 },
  btnSaveDisabled: { opacity: 0.4 },
  btnSaveText: {
    color: C.bg,
    fontWeight: '800',
    fontSize: 15,
    letterSpacing: 0.5,
  },
  btnCancel: {
    borderWidth: 1.5,
    borderColor: C.red,
    borderRadius: 10,
    paddingVertical: 13,
    width: '100%',
    alignItems: 'center',
  },
  btnCancelPressed: { backgroundColor: 'rgba(233,69,96,0.1)' },
  btnCancelText: { color: C.red, fontWeight: '600', fontSize: 14 },

  placementHint: {
    color: C.green,
    fontSize: 12,
    fontWeight: '600',
    textAlign: 'center',
  },
  placementSetText: {
    color: C.green,
    fontSize: 13,
    textDecorationLine: 'underline',
  },
  placementAdjust: {
    width: '100%',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 4,
  },
  placementLabel: {
    color: C.textMuted,
    fontSize: 12,
    letterSpacing: 1.2,
    textTransform: 'uppercase',
  },
  placementResetText: {
    color: C.textMuted,
    fontSize: 12,
    textDecorationLine: 'underline',
  },

  legendCard: {
    width: '100%',
    backgroundColor: C.surface,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: C.border,
    padding: 14,
    marginTop: 14,
  },
  legendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 4,
  },
  legendDot: { width: 12, height: 12, borderRadius: 6 },
  legendText: { color: C.textPrimary, fontSize: 13 },
  legendHelp: {
    color: C.textMuted,
    fontSize: 12,
    marginTop: 4,
  },

  historyCard: {
    width: '100%',
    backgroundColor: C.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: C.border,
    padding: 16,
    marginTop: 6,
    gap: 8,
  },
  historyTitle: {
    color: C.textPrimary,
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: 1.5,
    textTransform: 'uppercase',
    marginBottom: 4,
  },
  historyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 2,
  },
  historyDot: { width: 8, height: 8, borderRadius: 4 },
  historyText: { color: C.textPrimary, fontSize: 13 },
  historyExpiry: { fontSize: 11, marginTop: 1 },

  footerBtnRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 12,
    marginTop: 24,
  },
  aboutBtn: {
    paddingVertical: 10,
    paddingHorizontal: 20,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: C.border,
  },
  aboutBtnPressed: { backgroundColor: C.surface },
  aboutBtnText: {
    color: C.textMuted,
    fontSize: 13,
    letterSpacing: 1.2,
    textTransform: 'uppercase',
  },

  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  modalCard: {
    width: '100%',
    maxWidth: 400,
    maxHeight: '90%',
    backgroundColor: C.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: C.border,
    padding: 22,
  },
  modalTitle: {
    color: C.green,
    fontSize: 20,
    fontWeight: '900',
    letterSpacing: 2,
    textTransform: 'uppercase',
    marginBottom: 12,
  },
  modalSection: {
    color: C.textMuted,
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.5,
    textTransform: 'uppercase',
    marginBottom: 6,
  },
  modalBody: {
    color: C.textPrimary,
    fontSize: 14,
    lineHeight: 21,
  },
  modalLink: {
    color: C.green,
    textDecorationLine: 'underline',
  },
  modalDivider: {
    height: 1,
    backgroundColor: C.border,
    marginVertical: 16,
  },
  timerChipRow: {
    flexDirection: 'row',
    gap: 10,
  },
  timerChip: {
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 8,
    borderWidth: 1.5,
    borderColor: C.border,
    backgroundColor: C.bg,
    minWidth: 72,
    alignItems: 'center',
  },
  timerChipActive: {
    borderColor: C.green,
    backgroundColor: 'rgba(78, 204, 163, 0.12)',
  },
  timerChipText: {
    color: C.textMuted,
    fontSize: 15,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  timerChipTextActive: {
    color: C.green,
  },

  shapePanel: {
    backgroundColor: C.surface,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: C.border,
    padding: 12,
    marginTop: 10,
    marginBottom: 4,
  },
  shapeHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 0,
    paddingVertical: 2,
  },
  shapeHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  shapeCaret: {
    color: C.textMuted,
    fontSize: 10,
    width: 10,
  },
  shapeTitle: {
    color: C.textPrimary,
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.5,
    textTransform: 'uppercase',
  },
  shapeNonDefaultDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: C.green,
    marginLeft: 4,
  },
  shapeResetText: {
    color: C.green,
    fontSize: 12,
    fontWeight: '600',
  },
  shapeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 2,
  },
  shapeLabel: {
    color: C.textMuted,
    fontSize: 12,
    width: 62,
  },
  shapeValue: {
    color: C.textPrimary,
    fontSize: 12,
    width: 42,
    textAlign: 'right',
    fontVariant: ['tabular-nums'],
  },
  shapeHelp: {
    color: C.textMuted,
    fontSize: 10,
    marginTop: 4,
    lineHeight: 14,
  },
  modalClose: {
    marginTop: 18,
    backgroundColor: C.green,
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: 'center',
  },
  modalCloseText: {
    color: C.bg,
    fontWeight: '800',
    fontSize: 14,
    letterSpacing: 1,
  },
  modalTagline: {
    color: C.green,
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: 0.5,
    marginTop: 12,
  },
  modalCopyright: {
    color: C.textMuted,
    fontSize: 11,
    marginTop: 4,
  },
  donateBtn: {
    backgroundColor: '#FF5E5B',
    borderRadius: 10,
    paddingVertical: 12,
    paddingHorizontal: 16,
    alignItems: 'center',
  },
  donateBtnPressed: { opacity: 0.85 },
  donateBtnText: {
    color: '#fff',
    fontWeight: '800',
    fontSize: 14,
    letterSpacing: 0.4,
  },
  dataBtnRow: {
    flexDirection: 'row',
    gap: 10,
  },
  dataBtn: {
    flex: 1,
    backgroundColor: C.bg,
    borderWidth: 1.5,
    borderColor: C.green,
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: 'center',
  },
  dataBtnPressed: { backgroundColor: 'rgba(78,204,163,0.12)' },
  dataBtnText: {
    color: C.green,
    fontSize: 14,
    fontWeight: '700',
    letterSpacing: 0.5,
  },

  reminderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flexWrap: 'wrap',
  },
  reminderLabel: {
    color: C.textPrimary,
    fontSize: 14,
  },

  reminderBtn: {
    marginTop: 12,
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: C.green,
    backgroundColor: 'rgba(78, 204, 163, 0.08)',
  },
  reminderBtnPressed: { backgroundColor: 'rgba(78, 204, 163, 0.18)' },
  reminderBtnText: {
    color: C.green,
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: 0.3,
  },
});
