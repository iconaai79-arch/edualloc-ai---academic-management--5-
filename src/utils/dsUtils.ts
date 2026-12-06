export interface DSStudentProgressInput {
    theoryCompleted: number;
    theoryRequired: number;
    practicalCompleted: number;
    practicalRequired: number;
    feeBalance: number;
    hasPdl?: boolean;
}

/**
 * Computes theory, practical, and overall Driving School completion percentages.
 */
export function computeDSCompletionProgress(input: DSStudentProgressInput): {
    theoryPct: number;
    practicalPct: number;
    overallPct: number;
} {
    const tReq = Math.max(0, Number(input.theoryRequired) || 0);
    const pReq = Math.max(0, Number(input.practicalRequired) || 0);
    const tDone = Math.max(0, Math.min(tReq, Number(input.theoryCompleted) || 0));
    const pDone = Math.max(0, Math.min(pReq, Number(input.practicalCompleted) || 0));

    const theoryPct = tReq > 0 ? Math.round((tDone / tReq) * 100) : 100;
    const practicalPct = pReq > 0 ? Math.round((pDone / pReq) * 100) : 100;
    const totalReq = tReq + pReq;
    const overallPct = totalReq > 0 ? Math.round(((tDone + pDone) / totalReq) * 100) : 100;
    return { theoryPct, practicalPct, overallPct };
}

/**
 * Evaluates whether a driving school student is ready for NTSA road test booking.
 */
export function assessNTSAReadiness(input: DSStudentProgressInput): {
    ready: boolean;
    blockers: string[];
} {
    const blockers: string[] = [];
    const { theoryPct, practicalPct } = computeDSCompletionProgress(input);
    if (theoryPct < 100) blockers.push('Incomplete theory lessons');
    if (practicalPct < 100) blockers.push('Incomplete practical lessons');
    if ((Number(input.feeBalance) || 0) > 0) blockers.push('Outstanding fee balance');
    if (input.hasPdl === false) blockers.push('Missing Provisional Driving License (PDL)');
    return { ready: blockers.length === 0, blockers };
}
