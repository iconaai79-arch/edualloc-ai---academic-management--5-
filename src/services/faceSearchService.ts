/**
 * Privacy-first, zero-API-cost In-Browser Face Recognition for Event Photo Marketplace.
 * Uses @vladmandic/face-api loaded lazily on demand from jsDelivr CDN so the main ERP bundle stays light.
 *
 * - Photographers: extracts 128-dim face descriptors for each face in an uploaded event photo.
 * - Guests: computes their selfie descriptor locally on their phone (selfie is NEVER uploaded)
 *   and ranks matching event photos by Euclidean distance.
 */

const FACE_API_SCRIPT = 'https://cdn.jsdelivr.net/npm/@vladmandic/face-api@1.7.14/dist/face-api.js';
const FACE_API_MODELS = 'https://cdn.jsdelivr.net/npm/@vladmandic/face-api@1.7.14/model/';

let _loadPromise: Promise<any> | null = null;

const loadFaceApi = async (): Promise<any> => {
    if (typeof window === 'undefined') throw new Error('Face search requires a browser.');
    if ((window as any).faceapi && _loadPromise) return _loadPromise;
    if (_loadPromise) return _loadPromise;

    _loadPromise = (async () => {
        if (!(window as any).faceapi) {
            await new Promise<void>((resolve, reject) => {
                const existing = document.querySelector(`script[src="${FACE_API_SCRIPT}"]`) as HTMLScriptElement | null;
                if (existing) {
                    existing.addEventListener('load', () => resolve(), { once: true });
                    existing.addEventListener('error', () => reject(new Error('Could not load face recognition library.')), { once: true });
                    return;
                }
                const script = document.createElement('script');
                script.src = FACE_API_SCRIPT;
                script.async = true;
                script.onload = () => resolve();
                script.onerror = () => reject(new Error('Could not load face recognition library.'));
                document.head.appendChild(script);
            });
        }
        const faceapi = (window as any).faceapi;
        if (!faceapi) throw new Error('Face recognition library failed to initialize.');

        await Promise.all([
            faceapi.nets.tinyFaceDetector.loadFromUri(FACE_API_MODELS),
            faceapi.nets.faceLandmark68Net.loadFromUri(FACE_API_MODELS),
            faceapi.nets.faceRecognitionNet.loadFromUri(FACE_API_MODELS),
        ]);
        return faceapi;
    })().catch(err => {
        _loadPromise = null;
        throw err;
    });

    return _loadPromise;
};

const loadHtmlImage = (src: string): Promise<HTMLImageElement> =>
    new Promise((resolve, reject) => {
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = () => resolve(img);
        img.onerror = () => reject(new Error('Could not load image for face scanning.'));
        img.src = src;
    });

/** Compact 4-decimal rounding keeps JSONB descriptors small (~1 KB per face) with zero accuracy loss. */
const roundDescriptor = (arr: Float32Array | number[]): number[] =>
    Array.from(arr, v => Math.round(v * 10000) / 10000);

export const euclideanDistance = (a: number[], b: number[]): number => {
    if (!a || !b || a.length !== b.length) return 999;
    let sum = 0;
    for (let i = 0; i < a.length; i++) {
        const d = a[i] - b[i];
        sum += d * d;
    }
    return Math.sqrt(sum);
};

class FaceSearchService {
    /** Pre-warms the face detection models (downloads ~6 MB once and caches in browser). */
    async warmup(): Promise<void> {
        await loadFaceApi();
    }

    /** Detects all faces in a File or image URL and returns an array of 128-number descriptors. */
    async extractFaceDescriptors(source: File | string): Promise<number[][]> {
        const faceapi = await loadFaceApi();
        const isFile = typeof source !== 'string';
        const url = isFile ? URL.createObjectURL(source) : source;
        try {
            const img = await loadHtmlImage(url);
            const opts = new faceapi.TinyFaceDetectorOptions({ inputSize: 416, scoreThreshold: 0.45 });
            const detections = await faceapi
                .detectAllFaces(img, opts)
                .withFaceLandmarks()
                .withFaceDescriptors();
            return (detections || []).map((d: any) => roundDescriptor(d.descriptor));
        } finally {
            if (isFile) URL.revokeObjectURL(url);
        }
    }

    /** Extracts the single primary face descriptor from a guest selfie. */
    async extractSelfieDescriptor(file: File): Promise<number[]> {
        const descriptors = await this.extractFaceDescriptors(file);
        if (!descriptors.length) {
            throw new Error('No clear face detected in your selfie. Try taking a well-lit front-facing photo.');
        }
        return descriptors[0];
    }

    /** Matches a guest selfie descriptor against event photos with stored `face_descriptors`. */
    matchPhotos<T extends { id: string; face_descriptors?: number[][] | null }>(
        selfieDescriptor: number[],
        photos: T[],
        threshold: number = 0.56
    ): Array<{ photo: T; distance: number; confidencePct: number }> {
        const matches: Array<{ photo: T; distance: number; confidencePct: number }> = [];
        for (const photo of photos) {
            const list = Array.isArray(photo.face_descriptors) ? photo.face_descriptors : [];
            let bestDist = 999;
            for (const desc of list) {
                const dist = euclideanDistance(selfieDescriptor, desc);
                if (dist < bestDist) bestDist = dist;
            }
            if (bestDist <= threshold) {
                const confidencePct = Math.max(50, Math.min(99, Math.round((1 - bestDist) * 100 + 20)));
                matches.push({ photo, distance: bestDist, confidencePct });
            }
        }
        return matches.sort((a, b) => a.distance - b.distance);
    }
}

export const faceSearchService = new FaceSearchService();
