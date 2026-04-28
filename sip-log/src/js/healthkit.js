/**
 * HealthKit integration via @capacitor-community/health
 *
 * This module replaces the HealthKit stub in app.js when the app is running
 * inside a Capacitor iOS wrapper with the health plugin installed.
 *
 * Install:
 *   npm install @capacitor-community/health
 *   npx cap sync ios
 *
 * Then in Xcode, enable HealthKit capability for the target and add
 * NSHealthShareUsageDescription / NSHealthUpdateUsageDescription to Info.plist
 * (capacitor.config.json already sets the strings for you).
 *
 * Usage:
 *   import { HealthKit } from './healthkit.js';
 *   const data = await HealthKit.prefillRecovery('2025-01-15');
 */

// Detect whether we are running inside Capacitor
const IS_CAPACITOR = typeof window !== 'undefined' && !!window.Capacitor;

let _Health = null;

async function _getPlugin() {
  if (_Health) return _Health;
  if (!IS_CAPACITOR) return null;
  try {
    // Dynamic import so the web bundle doesn't break if the package isn't installed
    const mod = await import('@capacitor-community/health');
    _Health = mod.Health;
    return _Health;
  } catch (e) {
    console.warn('[HealthKit] Plugin not available:', e.message);
    return null;
  }
}

async function requestPermissions() {
  const Health = await _getPlugin();
  if (!Health) return false;
  try {
    const result = await Health.requestAuthorization({
      read: [
        'steps',
        'appleExerciseTime',
        'sleepAnalysis',
        'heartRate',
        'restingHeartRate',
        'heartRateVariabilitySDNN',
        'oxygenSaturation',
        'respiratoryRate',
      ],
      write: [], // we never write to HealthKit
    });
    return result.granted;
  } catch (e) {
    console.error('[HealthKit] Permission error:', e);
    return false;
  }
}

/**
 * Returns total step count for a calendar date string (YYYY-MM-DD).
 */
async function getStepsForDate(dateStr) {
  const Health = await _getPlugin();
  if (!Health) return null;
  try {
    const start = new Date(dateStr + 'T00:00:00');
    const end   = new Date(dateStr + 'T23:59:59');
    const result = await Health.queryAggregated({
      startDate: start.toISOString(),
      endDate:   end.toISOString(),
      dataType:  'steps',
      bucket:    'day',
    });
    const total = result?.reduce((sum, r) => sum + (r.value ?? 0), 0) ?? 0;
    return total > 0 ? total : null;
  } catch (e) {
    console.error('[HealthKit] Steps error:', e);
    return null;
  }
}

/**
 * Returns sleep data for the night that ends on dateStr.
 * Returns { duration_min, quality_score (0-100) } or null.
 * quality_score maps: 1=terrible(20), 2=poor(40), 3=ok(60), 4=good(80), 5=great(100)
 */
async function getSleepForDate(dateStr) {
  const Health = await _getPlugin();
  if (!Health) return null;
  try {
    // Sleep windows that END on dateStr (i.e., previous night → morning)
    const end   = new Date(dateStr + 'T12:00:00');
    const start = new Date(end.getTime() - 24 * 60 * 60 * 1000);
    const result = await Health.query({
      startDate: start.toISOString(),
      endDate:   end.toISOString(),
      dataType:  'sleepAnalysis',
    });
    if (!result?.length) return null;

    // Sum asleep minutes
    const asleepMs = result
      .filter(r => r.value === 'ASLEEP' || r.value === 'ASLEEP_CORE' || r.value === 'ASLEEP_DEEP')
      .reduce((sum, r) => {
        const s = new Date(r.startDate), e = new Date(r.endDate);
        return sum + Math.max(0, e - s);
      }, 0);

    const duration_min = Math.round(asleepMs / 60000);
    if (duration_min < 30) return null; // noise

    // Map duration to 0-100 quality score (7-8hrs = 100)
    const quality_score = Math.min(100, Math.round((duration_min / 450) * 100));
    return { duration_min, quality_score };
  } catch (e) {
    console.error('[HealthKit] Sleep error:', e);
    return null;
  }
}

/**
 * Returns resting heart rate (bpm integer) for a date string, or null.
 */
async function getRestingHRForDate(dateStr) {
  const Health = await _getPlugin();
  if (!Health) return null;
  try {
    const start = new Date(dateStr + 'T00:00:00');
    const end   = new Date(dateStr + 'T23:59:59');
    const result = await Health.query({
      startDate: start.toISOString(),
      endDate:   end.toISOString(),
      dataType:  'restingHeartRate',
    });
    if (!result?.length) return null;
    const values = result.map(r => r.value).filter(v => v > 0);
    return values.length ? Math.round(values.reduce((a, b) => a + b) / values.length) : null;
  } catch (e) {
    console.error('[HealthKit] Resting HR error:', e);
    return null;
  }
}

/**
 * Returns HRV (SDNN in ms, float) for a date string, or null.
 */
async function getHRVForDate(dateStr) {
  const Health = await _getPlugin();
  if (!Health) return null;
  try {
    const start = new Date(dateStr + 'T00:00:00');
    const end   = new Date(dateStr + 'T23:59:59');
    const result = await Health.query({
      startDate: start.toISOString(),
      endDate:   end.toISOString(),
      dataType:  'heartRateVariabilitySDNN',
    });
    if (!result?.length) return null;
    const values = result.map(r => r.value * 1000).filter(v => v > 0); // convert s → ms
    return values.length ? Math.round(values.reduce((a, b) => a + b) / values.length) : null;
  } catch (e) {
    console.error('[HealthKit] HRV error:', e);
    return null;
  }
}

/**
 * Returns blood oxygen saturation (SpO2 %) for a date string, or null.
 */
async function getBloodOxygenForDate(dateStr) {
  const Health = await _getPlugin();
  if (!Health) return null;
  try {
    const start = new Date(dateStr + 'T00:00:00');
    const end   = new Date(dateStr + 'T23:59:59');
    const result = await Health.query({
      startDate: start.toISOString(),
      endDate:   end.toISOString(),
      dataType:  'oxygenSaturation',
    });
    if (!result?.length) return null;
    const values = result.map(r => r.value * 100).filter(v => v > 0); // 0-1 → 0-100
    return values.length ? Math.round(values.reduce((a, b) => a + b) / values.length * 10) / 10 : null;
  } catch (e) {
    console.error('[HealthKit] SpO2 error:', e);
    return null;
  }
}

/**
 * Returns respiratory rate (breaths/min, float) for a date string, or null.
 */
async function getRespiratoryRateForDate(dateStr) {
  const Health = await _getPlugin();
  if (!Health) return null;
  try {
    const start = new Date(dateStr + 'T00:00:00');
    const end   = new Date(dateStr + 'T23:59:59');
    const result = await Health.query({
      startDate: start.toISOString(),
      endDate:   end.toISOString(),
      dataType:  'respiratoryRate',
    });
    if (!result?.length) return null;
    const values = result.map(r => r.value).filter(v => v > 0);
    return values.length ? Math.round(values.reduce((a, b) => a + b) / values.length * 10) / 10 : null;
  } catch (e) {
    console.error('[HealthKit] Respiratory rate error:', e);
    return null;
  }
}

/**
 * Auto-fills the recovery tab from HealthKit on the morning after a session.
 * Pass the session date string (YYYY-MM-DD).
 * Returns { hr, hrv, steps, sleep } with the values that were found.
 *
 * This function directly mutates the DOM and `rec` global from app.js —
 * the same contract as the original stub.
 */
async function prefillRecovery(sessionDate) {
  const permitted = await requestPermissions();
  if (!permitted) {
    console.warn('[HealthKit] Permissions not granted — skipping prefill');
    return {};
  }

  // Recovery data lives on the day AFTER the session
  const nextDay = new Date(sessionDate + 'T12:00:00');
  nextDay.setDate(nextDay.getDate() + 1);
  const d = nextDay.toISOString().split('T')[0];

  const [hr, hrv, steps, sleep] = await Promise.all([
    getRestingHRForDate(d),
    getHRVForDate(d),
    getStepsForDate(d),
    getSleepForDate(d),
  ]);

  // Resting HR → recovery input
  if (hr) {
    const hrEl = document.getElementById('v-rec-hr');
    if (hrEl) {
      hrEl.value = hr;
      // Also persist to global rec object (accessible in app.js global scope)
      if (typeof rec !== 'undefined') rec.recHR = hr;
    }
  }

  // Steps → recovery steps counter
  if (steps) {
    const stepsEl = document.getElementById('v-rsteps');
    if (stepsEl) {
      stepsEl.textContent = steps.toLocaleString();
      if (typeof rec !== 'undefined') rec.rsteps = steps;
    }
  }

  // Sleep quality → sleep quality buttons (0-100 → 1-5 scale)
  if (sleep?.quality_score && typeof selSleep === 'function') {
    selSleep(Math.max(1, Math.round(sleep.quality_score / 20)));
  }

  // Store extras on session for correlation
  if (hrv || sleep?.duration_min) {
    if (typeof rec !== 'undefined') {
      if (hrv) rec.hrv = hrv;
      if (sleep?.duration_min) rec.sleep_duration_min = sleep.duration_min;
    }
  }

  // Toast feedback
  const filled = [hr && 'HR', steps && 'steps', sleep && 'sleep'].filter(Boolean);
  if (filled.length && typeof toast === 'function') {
    toast(`📱 HealthKit: filled ${filled.join(', ')}`, 2500);
  }

  return { hr, hrv, steps, sleep };
}

// Export as named object (mirrors the original HealthKit stub interface)
export const HealthKit = {
  requestPermissions,
  getStepsForDate,
  getSleepForDate,
  getRestingHRForDate,
  getHRVForDate,
  getBloodOxygenForDate,
  getRespiratoryRateForDate,
  prefillRecovery,
};
