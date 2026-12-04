export interface VitalsReading {
    systolicBp?: number | null;
    diastolicBp?: number | null;
    heartRate?: number | null;
    respiratoryRate?: number | null;
    temperatureC?: number | null;
    spo2?: number | null;
}

export type TriageUrgency = 'emergency' | 'urgent' | 'routine';

/**
 * Computes Body Mass Index (kg/m^2) rounded to 1 decimal place.
 */
export function computeBmi(weightKg: number, heightCm: number): number | null {
    const w = Number(weightKg);
    const hCm = Number(heightCm);
    if (!Number.isFinite(w) || !Number.isFinite(hCm) || w <= 0 || hCm <= 0) {
        return null;
    }
    const hM = hCm / 100;
    return Math.round((w / (hM * hM)) * 10) / 10;
}

/**
 * Computes Mean Arterial Pressure (MAP) = DBP + (SBP - DBP) / 3.
 */
export function computeMeanArterialPressure(systolicBp: number, diastolicBp: number): number | null {
    const sbp = Number(systolicBp);
    const dbp = Number(diastolicBp);
    if (!Number.isFinite(sbp) || !Number.isFinite(dbp) || sbp <= 0 || dbp <= 0 || sbp < dbp) {
        return null;
    }
    return Math.round(dbp + (sbp - dbp) / 3);
}

/**
 * Classifies adult blood pressure reading.
 */
export function classifyBloodPressure(systolicBp: number, diastolicBp: number): string {
    const sbp = Number(systolicBp);
    const dbp = Number(diastolicBp);
    if (!Number.isFinite(sbp) || !Number.isFinite(dbp) || sbp <= 0 || dbp <= 0) return 'Unknown';
    if (sbp >= 180 || dbp >= 120) return 'Hypertensive Crisis';
    if (sbp >= 140 || dbp >= 90) return 'Stage 2 Hypertension';
    if (sbp >= 130 || dbp >= 80) return 'Stage 1 Hypertension';
    if (sbp >= 120 && dbp < 80) return 'Elevated';
    if (sbp < 90 || dbp < 60) return 'Hypotension';
    return 'Normal';
}

/**
 * Assesses clinical triage urgency from vital signs.
 */
export function assessVitalsTriageLevel(vitals: VitalsReading): TriageUrgency {
    const spo2 = vitals.spo2 != null ? Number(vitals.spo2) : null;
    const sbp = vitals.systolicBp != null ? Number(vitals.systolicBp) : null;
    const hr = vitals.heartRate != null ? Number(vitals.heartRate) : null;
    const temp = vitals.temperatureC != null ? Number(vitals.temperatureC) : null;
    const rr = vitals.respiratoryRate != null ? Number(vitals.respiratoryRate) : null;

    if (
        (spo2 !== null && spo2 < 90) ||
        (sbp !== null && (sbp < 85 || sbp >= 180)) ||
        (hr !== null && (hr < 40 || hr > 130)) ||
        (temp !== null && temp >= 40.0) ||
        (rr !== null && (rr < 9 || rr > 30))
    ) {
        return 'emergency';
    }

    if (
        (spo2 !== null && spo2 < 94) ||
        (sbp !== null && (sbp < 95 || sbp >= 150)) ||
        (hr !== null && (hr < 50 || hr > 110)) ||
        (temp !== null && (temp >= 38.5 || temp < 35.5)) ||
        (rr !== null && rr > 22)
    ) {
        return 'urgent';
    }

    return 'routine';
}
