import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  StyleSheet,
  View,
  Text,
  Image,
  Pressable,
  ScrollView,
  SafeAreaView,
  useWindowDimensions,
  Platform,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { StatusBar } from 'expo-status-bar';

const STORAGE_KEY = '@infusion_sites_v2';
const EXPIRY_MS = 72 * 60 * 60 * 1000;
const MAX_HISTORY = 50;
const HISTORY_DOTS = 10;

const torsoImage = require('./assets/torso_right.jpg');
// Hardcoded: the actual asset is 509x960. Hardcoding avoids the broken
// Image.resolveAssetSource path on react-native-web.
const TORSO_ASPECT = 509 / 960;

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
  dotHistory: 'rgba(150, 150, 180, 0.65)',
  dotSelected: '#4ecca3',
};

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

export default function App() {
  const { width: windowWidth, height: windowHeight } = useWindowDimensions();
  const [logs, setLogs] = useState([]);
  const [now, setNow] = useState(Date.now());
  const [view, setView] = useState('home'); // 'home' | 'left' | 'right'
  const [selection, setSelection] = useState(null); // { x, y } as ratios 0..1
  const mapRef = useRef(null);

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(id);
  }, []);

  const loadLogs = useCallback(async () => {
    try {
      const raw = await AsyncStorage.getItem(STORAGE_KEY);
      setLogs(raw ? JSON.parse(raw) : []);
    } catch (e) {
      console.error('[InfusionTracker] load failed', e);
    }
  }, []);
  useEffect(() => { loadLogs(); }, [loadLogs]);

  const saveSite = async () => {
    if (!selection || (view !== 'left' && view !== 'right')) return;
    const ts = new Date();
    const entry = {
      id: String(ts.getTime()),
      timestamp: ts.toISOString(),
      x: selection.x,
      y: selection.y,
      side: view,
      expiresAt: new Date(ts.getTime() + EXPIRY_MS).toISOString(),
    };
    try {
      const updated = [entry, ...logs].slice(0, MAX_HISTORY);
      await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
      setLogs(updated);
      setSelection(null);
      setView('home');
    } catch (e) {
      console.error('[InfusionTracker] save failed', e);
    }
  };

  const cancelSelection = () => {
    setSelection(null);
    setView('home');
  };

  const mostRecent = logs[0] ?? null;
  const msLeft = mostRecent ? new Date(mostRecent.expiresAt).getTime() - now : null;
  const headerColor = msLeft !== null ? countdownColor(msLeft) : C.textMuted;

  // Image dimensions: cap by both width and height. The image is tall
  // (aspect 0.53). On a desktop browser we let it use up to 75% of viewport
  // height; on a phone, width is the limiting factor.
  const PAD = 16;
  const maxW = Math.min(windowWidth - PAD * 2, 380);
  const maxH = windowHeight * 0.75;
  let IMG_W = maxW;
  let IMG_H = IMG_W / TORSO_ASPECT;
  if (IMG_H > maxH) {
    IMG_H = maxH;
    IMG_W = IMG_H * TORSO_ASPECT;
  }

  // ─── Map view (left or right) ──────────────────────────────────────────
  if (view === 'left' || view === 'right') {
    const sideDots = logs.filter(d => d.side === view).slice(0, HISTORY_DOTS);
    const DOT_R = Math.max(6, Math.round(IMG_W * 0.022));
    const SEL_R = Math.max(11, Math.round(IMG_W * 0.038));

    const handleTap = (evt) => {
      const ne = evt.nativeEvent;
      let lx, ly;

      // On web, Pressable's locationX/Y is unreliable. Use the actual DOM
      // bounding rect of the container element + the click's pageX/Y.
      if (Platform.OS === 'web' && mapRef.current && mapRef.current.getBoundingClientRect) {
        const rect = mapRef.current.getBoundingClientRect();
        lx = (ne.pageX ?? ne.clientX) - rect.left;
        ly = (ne.pageY ?? ne.clientY) - rect.top;
      } else {
        lx = ne.locationX;
        ly = ne.locationY;
      }

      if (lx == null || ly == null) return;
      const x = Math.max(0, Math.min(1, lx / IMG_W));
      const y = Math.max(0, Math.min(1, ly / IMG_H));
      setSelection({ x, y });
    };

    return (
      <SafeAreaView style={styles.safeArea}>
        <StatusBar style="light" />
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          bounces={false}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.topBar}>
            <Pressable onPress={cancelSelection} style={styles.backBtn}>
              <Text style={styles.backBtnText}>← Back</Text>
            </Pressable>
            <Text style={[styles.sideTitle, { color: C.green }]}>
              {view.toUpperCase()} SIDE
            </Text>
            <View style={styles.backBtn} />
          </View>

          <Text style={styles.hint}>
            Tap the location of your new infusion site
          </Text>

          <Pressable
            ref={mapRef}
            onPress={handleTap}
            style={{
              width: IMG_W,
              height: IMG_H,
              borderRadius: 16,
              overflow: 'hidden',
              borderWidth: 2,
              borderColor: selection ? C.green : C.border,
              alignSelf: 'center',
              marginTop: 8,
            }}
          >
            {Platform.OS === 'web' ? (
              // react-native-web doesn't honour resizeMode: 'contain' reliably
              // when the Image is absolutely positioned, so use a plain <img>.
              <img
                src={typeof torsoImage === 'string' ? torsoImage : (torsoImage.uri || torsoImage)}
                alt=""
                draggable={false}
                style={{
                  position: 'absolute',
                  top: 0,
                  left: 0,
                  width: '100%',
                  height: '100%',
                  objectFit: 'contain',
                  transform: view === 'left' ? 'scaleX(-1)' : 'none',
                  pointerEvents: 'none',
                  userSelect: 'none',
                }}
              />
            ) : (
              <Image
                source={torsoImage}
                style={[
                  StyleSheet.absoluteFillObject,
                  view === 'left' && { transform: [{ scaleX: -1 }] },
                ]}
                resizeMode="contain"
              />
            )}

            {sideDots.map((d, i) => (
              <View
                key={d.id}
                pointerEvents="none"
                style={{
                  position: 'absolute',
                  left: d.x * IMG_W - DOT_R,
                  top: d.y * IMG_H - DOT_R,
                  width: DOT_R * 2,
                  height: DOT_R * 2,
                  borderRadius: DOT_R,
                  backgroundColor: C.dotHistory,
                  opacity: Math.max(0.25, 1 - i * 0.08),
                  borderWidth: 1,
                  borderColor: 'rgba(255,255,255,0.3)',
                }}
              />
            ))}

            {selection && (
              <View
                pointerEvents="none"
                style={{
                  position: 'absolute',
                  left: selection.x * IMG_W - SEL_R,
                  top: selection.y * IMG_H - SEL_R,
                  width: SEL_R * 2,
                  height: SEL_R * 2,
                  borderRadius: SEL_R,
                  backgroundColor: C.dotSelected,
                  shadowColor: C.dotSelected,
                  shadowOffset: { width: 0, height: 0 },
                  shadowRadius: 12,
                  shadowOpacity: 1,
                  elevation: 10,
                  borderWidth: 2,
                  borderColor: '#fff',
                }}
              />
            )}
          </Pressable>

          {selection ? (
            <View style={styles.actionCard}>
              <Pressable
                style={({ pressed }) => [
                  styles.btnSave,
                  pressed && styles.btnSavePressed,
                ]}
                onPress={saveSite}
              >
                <Text style={styles.btnSaveText}>
                  Save New Site & Start 72 h Timer
                </Text>
              </Pressable>
              <Pressable
                style={({ pressed }) => [
                  styles.btnCancel,
                  pressed && styles.btnCancelPressed,
                ]}
                onPress={cancelSelection}
              >
                <Text style={styles.btnCancelText}>Cancel</Text>
              </Pressable>
            </View>
          ) : (
            <View style={styles.legendCard}>
              <View style={styles.legendRow}>
                <View style={[styles.legendDot, {
                  backgroundColor: C.dotHistory,
                  borderWidth: 1,
                  borderColor: 'rgba(255,255,255,0.3)',
                }]} />
                <Text style={styles.legendText}>
                  Recent sites ({sideDots.length} shown)
                </Text>
              </View>
              <Text style={styles.legendHelp}>
                Tap anywhere on the body to place a new marker.
              </Text>
            </View>
          )}
        </ScrollView>
      </SafeAreaView>
    );
  }

  // ─── Home view ─────────────────────────────────────────────────────────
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
                Last site: {mostRecent.side.toUpperCase()} side
              </Text>
              <Text style={styles.bannerDetail}>
                Placed: {fmtDate(mostRecent.timestamp)}
              </Text>
              <Text style={styles.bannerDetail}>
                Expires: {fmtDate(mostRecent.expiresAt)}
              </Text>
            </>
          ) : (
            <Text style={styles.bannerPlaceholder}>
              No sites logged yet.{'\n'}Pick a side below to begin.
            </Text>
          )}
        </View>

        <Text style={styles.sectionLabel}>Log a new site</Text>

        <View style={styles.sideButtonRow}>
          <Pressable
            style={({ pressed }) => [
              styles.sideButton,
              pressed && styles.sideButtonPressed,
            ]}
            onPress={() => setView('left')}
          >
            <Text style={styles.sideButtonLabel}>LEFT</Text>
            <Text style={styles.sideButtonSub}>side</Text>
          </Pressable>

          <Pressable
            style={({ pressed }) => [
              styles.sideButton,
              pressed && styles.sideButtonPressed,
            ]}
            onPress={() => setView('right')}
          >
            <Text style={styles.sideButtonLabel}>RIGHT</Text>
            <Text style={styles.sideButtonSub}>side</Text>
          </Pressable>
        </View>

        {logs.length > 0 && (
          <View style={styles.historyCard}>
            <Text style={styles.historyTitle}>Recent Sites</Text>
            {logs.slice(0, 6).map((log, i) => {
              const logMs = new Date(log.expiresAt).getTime() - now;
              const logColor = countdownColor(logMs);
              return (
                <View key={log.id} style={styles.historyRow}>
                  <View style={[styles.historyDot, { backgroundColor: logColor }]} />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.historyText}>
                      {i === 0 ? 'Current · ' : ''}{log.side.toUpperCase()} — {fmtDate(log.timestamp)}
                    </Text>
                    <Text style={[styles.historyExpiry, { color: logColor }]}>
                      {logMs > 0 ? `${msToCountdown(logMs)} remaining` : 'Expired'}
                    </Text>
                  </View>
                </View>
              );
            })}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: C.bg },
  scrollContent: {
    paddingTop: 12,
    paddingBottom: 48,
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

  sectionLabel: {
    color: C.textMuted,
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 2,
    textTransform: 'uppercase',
    marginBottom: 10,
    marginLeft: 4,
  },

  sideButtonRow: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 22,
  },
  sideButton: {
    flex: 1,
    backgroundColor: C.surface,
    borderWidth: 1.5,
    borderColor: C.green,
    borderRadius: 14,
    paddingVertical: 28,
    alignItems: 'center',
  },
  sideButtonPressed: {
    backgroundColor: '#1d2c4f',
    borderColor: '#7bdbb8',
  },
  sideButtonLabel: {
    color: C.green,
    fontSize: 24,
    fontWeight: '900',
    letterSpacing: 3,
  },
  sideButtonSub: {
    color: C.textMuted,
    fontSize: 12,
    letterSpacing: 1.5,
    marginTop: 2,
    textTransform: 'uppercase',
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
    marginBottom: 4,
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
});
