import { useEffect, useState } from 'react';
import { Platform } from 'react-native';
import { GoogleSignin } from '@react-native-google-signin/google-signin';

/**
 * Whether "Continue with Google" can work on this device.
 *
 * - iOS: always (Google Sign-In does not depend on Play Services there).
 * - Android: only when Google Play Services are installed and usable. Huawei/Honor
 *   phones without GMS and other de-Googled devices fail this check, so the button
 *   is hidden instead of erroring on tap.
 * - Web / anything else: no (native Google Sign-In is not available).
 *
 * Returns false while the Android check is running so the button never flashes in
 * and out on devices without Google.
 */
export function useGoogleSignInAvailable(): boolean {
  const [available, setAvailable] = useState(Platform.OS === 'ios');

  useEffect(() => {
    if (Platform.OS !== 'android') return;

    // Checking Play Services (not the brand) covers newer Huawei/Honor phones without
    // GMS while still allowing older Huawei phones that do have it.
    let cancelled = false;
    (async () => {
      try {
        // No update dialog: this is only a probe, not a user action.
        const ok = await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: false });
        if (!cancelled) setAvailable(ok === true);
      } catch {
        if (!cancelled) setAvailable(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  return available;
}
