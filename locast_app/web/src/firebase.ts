import { initializeApp, type FirebaseOptions } from 'firebase/app';
import { connectFunctionsEmulator, getFunctions } from 'firebase/functions';

// projectId MUST match `.firebaserc` so the emulator URL path resolves to a
// registered function. These are client identifiers, not secrets — safe to
// commit. From console → Project settings → Your apps → "Locast web".
// (measurementId omitted — no Analytics in Phase 0.)
const firebaseConfig: FirebaseOptions = {
  apiKey: 'AIzaSyCYdx9eVDtGoj1Pt5pByzP2oQgccMw0KZA',
  authDomain: 'locast-e3f87.firebaseapp.com',
  projectId: 'locast-e3f87',
  storageBucket: 'locast-e3f87.firebasestorage.app',
  messagingSenderId: '663887940549',
  appId: '1:663887940549:web:44da636fda1959a55819ac',
};

export const firebaseApp = initializeApp(firebaseConfig);

export const functions = getFunctions(firebaseApp);

// Use whatever host served the page so a phone on the same Wi-Fi can reach the
// emulator too (run `npm run dev -- --host` and start the emulator with
// host 0.0.0.0, then open http://<laptop-LAN-IP>:5173 on the phone).
const useEmulator = import.meta.env.DEV;
if (useEmulator) {
  connectFunctionsEmulator(functions, window.location.hostname, 5001);
}
