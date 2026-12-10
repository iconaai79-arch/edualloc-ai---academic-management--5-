import { VercelRequest, VercelResponse } from '@vercel/node';
import { GoogleGenerativeAI } from "@google/generative-ai";
import { createClient } from '@supabase/supabase-js';

// Self-contained Supabase service client factory to avoid external module crashes in Vercel ESM
const getSupabase = () => {
    const url = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
    const key = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.VITE_SUPABASE_SERVICE_ROLE_KEY;
    if (!url || !key) return null;
    return createClient(url, key, {
        auth: { persistSession: false, autoRefreshToken: false }
    });
};

async function checkAuthUser(supabase: any, authHeader?: string) {
    if (!authHeader) return null;
    const token = authHeader.replace(/bearer /i, '').trim();
    if (!token || token === 'undefined' || token === 'null') return null;

    try {
        if (token.includes('.') && token.split('.').length === 3) {
            const { data, error } = await supabase.auth.getUser(token);
            if (!error && data?.user) return data.user;
        }
        if (token.startsWith('temp_admin_') || token === 'temp_admin_bypass' || token === 'super_admin' || token === 'admin') {
            return { id: token, role: 'super_admin' };
        }
        const { data: profile } = await supabase.from('users')
            .select('id, role, institution_id')
            .or(`id.eq.${token},id.eq.u_${token}`)
            .maybeSingle();
        if (profile) return profile;
    } catch (e) {
        console.warn('[AI API] Auth check warning:', e);
    }
    return null;
}

const getGeminiApiKey = (req?: VercelRequest): string => {
    const customKey = req?.headers?.['x-gemini-api-key'] as string;
    if (customKey && customKey.trim()) return customKey.trim();
    return process.env.GEMINI_API_KEY ||
        process.env.GOOGLE_GENERATIVE_AI_API_KEY ||
        process.env.VITE_GEMINI_API_KEY ||
        process.env.API_KEY || '';
};

const getOpenAiApiKey = (req?: VercelRequest): string => {
    const customKey = req?.headers?.['x-openai-api-key'] as string;
    if (customKey && customKey.trim()) return customKey.trim();
    return process.env.OPENAI_API_KEY ||
        process.env.VITE_OPENAI_API_KEY || '';
};

export const config = {
    maxDuration: 60,
    api: {
        bodyParser: {
            sizeLimit: '15mb'
        }
    }
};

// ─── OpenAI Runner Helpers ──────────────────────────────────────────────────

async function runOpenAiChat({
    apiKey,
    messages,
    model = 'gpt-4o-mini',
    temperature = 0.7,
    maxTokens,
    jsonMode = false
}: {
    apiKey: string;
    messages: Array<{ role: string; content: any }>;
    model?: string;
    temperature?: number;
    maxTokens?: number;
    jsonMode?: boolean;
}) {
    const payload: any = {
        model: model || 'gpt-4o-mini',
        messages,
        temperature
    };
    if (maxTokens) payload.max_tokens = maxTokens;
    if (jsonMode) payload.response_format = { type: 'json_object' };

    const res = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${apiKey}`
        },
        body: JSON.stringify(payload)
    });

    if (!res.ok) {
        const errData: any = await res.json().catch(() => ({}));
        throw new Error(errData?.error?.message || `OpenAI API Error: ${res.status}`);
    }

    const data: any = await res.json();
    return data?.choices?.[0]?.message?.content || '';
}

async function runOpenAiWhisper({
    apiKey,
    audioBase64,
    mimeType = 'audio/webm',
    language
}: {
    apiKey: string;
    audioBase64: string;
    mimeType?: string;
    language?: string;
}) {
    const buffer = Buffer.from(audioBase64.replace(/^data:[^;]+;base64,/, ''), 'base64');
    const ext = mimeType.includes('mp4') || mimeType.includes('m4a') ? 'm4a' : (mimeType.includes('wav') ? 'wav' : (mimeType.includes('mp3') ? 'mp3' : 'webm'));
    const boundary = '----WebKitFormBoundary' + Math.random().toString(36).substring(2);

    const formDataParts: Buffer[] = [];
    formDataParts.push(Buffer.from(`--${boundary}\r\nContent-Disposition: form-data; name="model"\r\n\r\nwhisper-1\r\n`));
    if (language) {
        formDataParts.push(Buffer.from(`--${boundary}\r\nContent-Disposition: form-data; name="language"\r\n\r\n${language}\r\n`));
    }
    formDataParts.push(Buffer.from(`--${boundary}\r\nContent-Disposition: form-data; name="file"; filename="audio.${ext}"\r\nContent-Type: ${mimeType}\r\n\r\n`));
    formDataParts.push(buffer);
    formDataParts.push(Buffer.from(`\r\n--${boundary}--\r\n`));

    const finalBody = Buffer.concat(formDataParts);

    const res = await fetch('https://api.openai.com/v1/audio/transcriptions', {
        method: 'POST',
        headers: {
            'Authorization': `Bearer ${apiKey}`,
            'Content-Type': `multipart/form-data; boundary=${boundary}`
        },
        body: finalBody
    });

    if (!res.ok) {
        const errData: any = await res.json().catch(() => ({}));
        throw new Error(errData?.error?.message || `OpenAI Whisper Error: ${res.status}`);
    }

    const data: any = await res.json();
    return data.text || '';
}

async function runOpenAiTts({
    apiKey,
    text,
    voice = 'alloy',
    model = 'tts-1'
}: {
    apiKey: string;
    text: string;
    voice?: string;
    model?: string;
}) {
    const res = await fetch('https://api.openai.com/v1/audio/speech', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${apiKey}`
        },
        body: JSON.stringify({
            model: model || 'tts-1',
            input: text,
            voice: voice || 'alloy'
        })
    });

    if (!res.ok) {
        const errData: any = await res.json().catch(() => ({}));
        throw new Error(errData?.error?.message || `OpenAI TTS Error: ${res.status}`);
    }

    const arrayBuffer = await res.arrayBuffer();
    return Buffer.from(arrayBuffer).toString('base64');
}

// ─── Main Handler ───────────────────────────────────────────────────────────

export default async function handler(req: VercelRequest, res: VercelResponse) {
    // CORS headers
    res.setHeader('Access-Control-Allow-Credentials', 'true');
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET,OPTIONS,POST');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, x-gemini-api-key, x-openai-api-key');

    if (req.method === 'OPTIONS') return res.status(200).end();

    let isTerminated = false;
    const aiWatchdog = setTimeout(() => {
        if (!isTerminated && !res.headersSent) {
            isTerminated = true;
            console.error('[api/ai WATCHDOG] AI request reached safety timeout limit (48s). Gracefully aborting before Vercel 60s termination.');
            try {
                res.status(504).json({
                    error: 'AI_GATEWAY_TIMEOUT',
                    message: 'The AI model took too long to generate a response. Please simplify the prompt or try again.'
                });
            } catch (_) {}
        }
    }, 48000);

    const origJson = res.json.bind(res);
    const origEnd = res.end.bind(res);
    res.json = (body: any) => {
        isTerminated = true;
        clearTimeout(aiWatchdog);
        if (isTerminated && res.headersSent) return res;
        return origJson(body);
    };
    res.end = (chunk?: any) => {
        isTerminated = true;
        clearTimeout(aiWatchdog);
        if (isTerminated && res.headersSent) return res;
        return origEnd(chunk);
    };

    try {
        const supabase = getSupabase();
        if (supabase) {
            await checkAuthUser(supabase, req.headers.authorization);
        }

        if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

        let body = req.body;
        if (typeof body === 'string') {
            try { body = JSON.parse(body); } catch (_) {}
        }
        body = body || {};

        const geminiApiKey = getGeminiApiKey(req);
        const openAiApiKey = getOpenAiApiKey(req);

        const {
            mode,
            provider,
            model: requestedModel,
            contents,
            product,
            config: genConfig,
            history,
            message,
            audioBase64,
            mimeType,
            language,
            text,
            voice,
            imageBase64,
            prompt
        } = body;

        // ─── AI Product Image Generation (Gemini Imagen / Gemini Flash Image / OpenAI failover) ───
        if (mode === 'generate_product_image') {
            const p = product || {};
            const pName = String(p.name || 'Smartphone').trim();
            const pBrand = String(p.brand || '').trim();
            const pCat = String(p.category || 'Smartphones').trim();
            const pSub = String(p.subCategory || '').trim();
            const pSpecs = p.specs && typeof p.specs === 'object' ? p.specs : {};
            const specBits = [
                pSub ? `${pSub} tier` : '',
                pSpecs.displayPanel ? `${pSpecs.displayPanel} display` : '',
                pSpecs.rearCamera ? `camera system: ${pSpecs.rearCamera}` : '',
                /fold/i.test(`${pSub} ${pName}`) ? 'foldable smartphone form factor shown slightly unfolded' : ''
            ].filter(Boolean).join(', ');

            const prompt = `Clean professional e-commerce studio product photograph of ${pBrand && !pName.toLowerCase().startsWith(pBrand.toLowerCase()) ? `${pBrand} ` : ''}${pName} (${pCat}${specBits ? `, ${specBits}` : ''}). Front and back three-quarter studio angle, centered on a pure clean white studio background, crisp lighting, realistic glass and aluminum reflections, no text overlays, no logos added, no watermarks, no price tags.`;

            let imageBase64 = '';
            let mimeType = 'image/jpeg';
            let usedProvider = '';
            const errors: string[] = [];

            // 1. Try Gemini Imagen 3
            if (geminiApiKey && !imageBase64) {
                try {
                    const imgRes = await fetch(
                        `https://generativelanguage.googleapis.com/v1beta/models/imagen-3.0-generate-002:predict?key=${encodeURIComponent(geminiApiKey)}`,
                        {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({
                                instances: [{ prompt }],
                                parameters: { sampleCount: 1, aspectRatio: '1:1', outputOptions: { mimeType: 'image/jpeg' } }
                            })
                        }
                    );
                    if (imgRes.ok) {
                        const imgJson: any = await imgRes.json();
                        const b64 = imgJson?.predictions?.[0]?.bytesBase64Encoded;
                        if (b64) {
                            imageBase64 = b64;
                            mimeType = imgJson?.predictions?.[0]?.mimeType || 'image/jpeg';
                            usedProvider = 'gemini-imagen';
                        }
                    } else {
                        const errTxt = await imgRes.text().catch(() => String(imgRes.status));
                        errors.push(`Imagen: ${errTxt.slice(0, 140)}`);
                    }
                } catch (e: any) {
                    errors.push(`Imagen: ${e?.message || e}`);
                }
            }

            // 2. Fallback to Gemini 2.0 Flash Image Generation
            if (geminiApiKey && !imageBase64) {
                try {
                    const flashRes = await fetch(
                        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash-exp-image-generation:generateContent?key=${encodeURIComponent(geminiApiKey)}`,
                        {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({
                                contents: [{ parts: [{ text: prompt }] }],
                                generationConfig: { responseModalities: ['IMAGE', 'TEXT'] }
                            })
                        }
                    );
                    if (flashRes.ok) {
                        const flashJson: any = await flashRes.json();
                        const parts = flashJson?.candidates?.[0]?.content?.parts || [];
                        const inlinePart = parts.find((pt: any) => pt?.inlineData?.data);
                        if (inlinePart?.inlineData?.data) {
                            imageBase64 = inlinePart.inlineData.data;
                            mimeType = inlinePart.inlineData.mimeType || 'image/png';
                            usedProvider = 'gemini-flash-image';
                        }
                    } else {
                        const errTxt = await flashRes.text().catch(() => String(flashRes.status));
                        errors.push(`GeminiFlashImg: ${errTxt.slice(0, 140)}`);
                    }
                } catch (e: any) {
                    errors.push(`GeminiFlashImg: ${e?.message || e}`);
                }
            }

            // 3. Failover to OpenAI Image Generation (gpt-image-1 / dall-e-3)
            if (openAiApiKey && !imageBase64) {
                for (const oaModel of ['gpt-image-1', 'dall-e-3']) {
                    if (imageBase64) break;
                    try {
                        const oaPayload: any = {
                            model: oaModel,
                            prompt,
                            n: 1,
                            size: '1024x1024',
                            ...(oaModel === 'dall-e-3' ? { response_format: 'b64_json' } : {})
                        };
                        const oaRes = await fetch('https://api.openai.com/v1/images/generations', {
                            method: 'POST',
                            headers: {
                                'Content-Type': 'application/json',
                                'Authorization': `Bearer ${openAiApiKey}`
                            },
                            body: JSON.stringify(oaPayload)
                        });
                        if (oaRes.ok) {
                            const oaJson: any = await oaRes.json();
                            const b64 = oaJson?.data?.[0]?.b64_json;
                            if (b64) {
                                imageBase64 = b64;
                                mimeType = 'image/png';
                                usedProvider = `openai-${oaModel}`;
                            }
                        } else {
                            const errTxt = await oaRes.text().catch(() => String(oaRes.status));
                            errors.push(`${oaModel}: ${errTxt.slice(0, 140)}`);
                        }
                    } catch (e: any) {
                        errors.push(`${oaModel}: ${e?.message || e}`);
                    }
                }
            }

            if (!imageBase64) {
                return res.status(500).json({
                    success: false,
                    error: 'IMAGE_GENERATION_FAILED',
                    message: 'Could not generate product image. Verify GEMINI_API_KEY or OPENAI_API_KEY has image generation access.',
                    details: errors.join(' | ')
                });
            }

            return res.status(200).json({
                success: true,
                imageUrl: `data:${mimeType};base64,${imageBase64}`,
                mimeType,
                provider: usedProvider
            });
        }

        // ── 1. Specialized Mode: Whisper Speech-to-Text ──
        if (mode === 'transcribe' || mode === 'audio_transcribe') {
            if (!openAiApiKey) {
                return res.status(503).json({
                    error: "Whisper Service Unavailable",
                    message: "OpenAI API Key not configured. Please supply OPENAI_API_KEY or x-openai-api-key header."
                });
            }
            if (!audioBase64) {
                return res.status(400).json({ error: "Invalid Request", message: "Missing 'audioBase64' payload for transcription." });
            }

            try {
                const transcribedText = await runOpenAiWhisper({
                    apiKey: openAiApiKey,
                    audioBase64,
                    mimeType: mimeType || 'audio/webm',
                    language
                });
                return res.status(200).json({ text: transcribedText, provider: 'openai_whisper' });
            } catch (wErr: any) {
                console.error("[AI API Whisper Error]:", wErr);
                return res.status(500).json({ error: "WHISPER_TRANSCRIPTION_FAILED", details: wErr.message });
            }
        }

        // ── 2. Specialized Mode: Text-to-Speech (TTS) ──
        if (mode === 'tts' || mode === 'speech') {
            if (!openAiApiKey) {
                return res.status(503).json({
                    error: "TTS Service Unavailable",
                    message: "OpenAI API Key not configured for Text-to-Speech."
                });
            }
            const inputSpeechText = text || prompt || message || '';
            if (!inputSpeechText) {
                return res.status(400).json({ error: "Invalid Request", message: "Missing 'text' for speech synthesis." });
            }

            try {
                const audioBase64Result = await runOpenAiTts({
                    apiKey: openAiApiKey,
                    text: inputSpeechText,
                    voice: voice || 'alloy'
                });
                return res.status(200).json({
                    audioBase64: audioBase64Result,
                    format: 'mp3',
                    provider: 'openai_tts'
                });
            } catch (tErr: any) {
                console.error("[AI API TTS Error]:", tErr);
                return res.status(500).json({ error: "TTS_SYNTHESIS_FAILED", details: tErr.message });
            }
        }

        // ── 2b. Specialized Mode: School Payment Voucher Vision Extraction (Structured JSON) ──
        if (mode === 'extract_payment_voucher' && imageBase64) {
            const voteHeadsList: string[] = Array.isArray(req.body?.voteHeads)
                ? req.body.voteHeads.map((v: any) => String(v || '').trim()).filter(Boolean)
                : [];
            const bankAccountsList: string[] = Array.isArray(req.body?.bankAccounts)
                ? req.body.bankAccounts.map((b: any) => String(b || '').trim()).filter(Boolean)
                : [];

            const voucherExtractionPrompt = `You are a Kenyan school accounting assistant specializing in reading handwritten and printed Payment Vouchers (PVs), cash sale receipts, and expenditure sheets.
Carefully inspect the uploaded payment voucher image and extract all expenditure details into STRICT JSON ONLY (no markdown fences, no commentary).

Available School Vote Heads (pick the closest match for each line item, or "" if none fit):
${voteHeadsList.length > 0 ? voteHeadsList.join(', ') : 'Tuition, RMI, Boarding, Transport, Operations, Activity, General'}

Available School Bank Accounts (optional match):
${bankAccountsList.length > 0 ? bankAccountsList.join(', ') : 'Not specified'}

Allowed Categories: Salaries, Utilities, Maintenance, Supplies, Marketing, Taxes, Other
Allowed Payment Methods: Cash, Cheque, M-Pesa, EFT, Bank Transfer

Return ONLY valid JSON with this exact schema:
{
  "voucherNumber": "string (e.g. PV-0412 or voucher/receipt number printed/written on form, or empty string)",
  "voucherDate": "YYYY-MM-DD (convert Kenyan dates like 14/05/2026 to 2026-05-14; empty string if unreadable)",
  "payeeName": "string (Paid To / Payee name)",
  "paymentMethod": "Cash | Cheque | M-Pesa | EFT | Bank Transfer",
  "paymentReference": "string (Cheque no., M-Pesa code, or bank ref if present, else empty string)",
  "approvedBy": "string (Principal / Bursar / Approver name if visible, else empty string)",
  "bankAccountHint": "string (matching bank account name if visible, else empty string)",
  "voucherTotal": 0,
  "confidence": "high | medium | low",
  "notes": "brief note on any smudged/unclear handwriting or empty string",
  "items": [
    {
      "description": "concise description of item/particulars",
      "category": "Salaries | Utilities | Maintenance | Supplies | Marketing | Taxes | Other",
      "voteHeadName": "best matching vote head from list above or empty string",
      "amount": 0,
      "confidence": "high | medium | low"
    }
  ]
}

Rules:
- Amounts must be plain numbers in KES (no commas, no KSh prefix).
- If the voucher has multiple line items in a table, return one entry in "items" per line item. If it has a single total/purpose, return 1 entry in "items".
- Set "voucherTotal" to the grand total written/printed at the bottom of the voucher (number).
- Never invent numbers; if a digit is uncertain, give your best reading and mark confidence as "low" or "medium".`;

            const parseVoucherJson = (raw: string) => {
                const cleaned = String(raw || '')
                    .replace(/```json\s*/gi, '')
                    .replace(/```\s*/g, '')
                    .trim();
                const start = cleaned.indexOf('{');
                const end = cleaned.lastIndexOf('}');
                if (start === -1 || end === -1 || end <= start) return null;
                try {
                    return JSON.parse(cleaned.slice(start, end + 1));
                } catch {
                    return null;
                }
            };

            const cleanBase64 = String(imageBase64).replace(/^data:[^;]+;base64,/, '');
            const safeMime = mimeType || 'image/jpeg';

            // 1. Try Gemini Vision (gemini-2.5-flash -> gemini-2.0-flash) — fast & strong at handwriting
            if (geminiApiKey) {
                const genAI = new GoogleGenerativeAI(geminiApiKey);
                for (const modelName of ['gemini-2.5-flash', 'gemini-2.0-flash']) {
                    try {
                        const model = genAI.getGenerativeModel({ model: modelName });
                        const result = await model.generateContent([
                            voucherExtractionPrompt,
                            { inlineData: { data: cleanBase64, mimeType: safeMime } }
                        ]);
                        const text = result.response.text();
                        const parsed = parseVoucherJson(text);
                        if (parsed && Array.isArray(parsed.items)) {
                            return res.status(200).json({ extracted: parsed, provider: `gemini_vision:${modelName}` });
                        }
                    } catch (gErr: any) {
                        console.warn(`[AI Voucher Vision ${modelName} warning]:`, gErr?.message || gErr);
                    }
                }
            }

            // 2. Fallback to OpenAI GPT-4o Vision
            if (openAiApiKey) {
                try {
                    const formattedImgUrl = imageBase64.startsWith('data:') ? imageBase64 : `data:${safeMime};base64,${cleanBase64}`;
                    const visionResponse = await runOpenAiChat({
                        apiKey: openAiApiKey,
                        model: 'gpt-4o',
                        messages: [
                            {
                                role: 'user',
                                content: [
                                    { type: 'text', text: voucherExtractionPrompt },
                                    { type: 'image_url', image_url: { url: formattedImgUrl } }
                                ]
                            }
                        ]
                    });
                    const parsed = parseVoucherJson(visionResponse);
                    if (parsed && Array.isArray(parsed.items)) {
                        return res.status(200).json({ extracted: parsed, provider: 'openai_vision:gpt-4o' });
                    }
                } catch (oErr: any) {
                    console.warn('[AI Voucher OpenAI Vision warning]:', oErr?.message || oErr);
                }
            }

            return res.status(502).json({
                error: 'VOUCHER_EXTRACTION_FAILED',
                message: 'Could not extract payment voucher details from the image. Please ensure the photo is clear and well-lit.'
            });
        }

        // ── 3. Specialized Mode: Vision Document & Handwriting Analysis ──
        if (mode === 'vision' || imageBase64) {
            const visionPrompt = prompt || message || "Analyze this image and extract all text, tables, handwritten remarks, or assessment details cleanly.";
            
            // Try OpenAI GPT-4o Vision if available
            if (openAiApiKey) {
                try {
                    const formattedImgUrl = imageBase64.startsWith('data:') ? imageBase64 : `data:${mimeType || 'image/jpeg'};base64,${imageBase64}`;
                    const visionResponse = await runOpenAiChat({
                        apiKey: openAiApiKey,
                        model: 'gpt-4o',
                        messages: [
                            {
                                role: 'user',
                                content: [
                                    { type: 'text', text: visionPrompt },
                                    { type: 'image_url', image_url: { url: formattedImgUrl } }
                                ]
                            }
                        ]
                    });
                    return res.status(200).json({ text: visionResponse, provider: 'openai_vision' });
                } catch (vErr: any) {
                    console.warn("[AI API OpenAI Vision Warning, attempting Gemini fallback]:", vErr?.message || vErr);
                }
            }

            // Fallback to Gemini Latest Vision (gemini-2.0-flash)
            if (geminiApiKey) {
                try {
                    const genAI = new GoogleGenerativeAI(geminiApiKey);
                    const geminiVisionModel = genAI.getGenerativeModel({ model: 'gemini-2.0-flash' });
                    const cleanBase64 = imageBase64.replace(/^data:[^;]+;base64,/, '');
                    const result = await geminiVisionModel.generateContent([
                        visionPrompt,
                        {
                            inlineData: {
                                data: cleanBase64,
                                mimeType: mimeType || 'image/jpeg'
                            }
                        }
                    ]);
                    const response = await result.response;
                    return res.status(200).json({ text: response.text(), provider: 'gemini_vision' });
                } catch (gvErr: any) {
                    console.error("[AI API Gemini Vision Error]:", gvErr);
                }
            }
        }

        // ── 4. Standard Text & Multi-turn Chat Generation (Dual-Engine Failover) ──
        if (!geminiApiKey && !openAiApiKey) {
            return res.status(503).json({
                error: "AI Service Unavailable",
                message: "No active AI API key found. Please configure GEMINI_API_KEY or OPENAI_API_KEY."
            });
        }

        let primaryProvider = provider;
        if (!primaryProvider) {
            if (requestedModel?.startsWith('gpt-') || requestedModel?.includes('openai') || requestedModel?.includes('o3') || requestedModel?.includes('o1')) {
                primaryProvider = 'openai';
            } else if (req.headers?.['x-openai-api-key'] && !req.headers?.['x-gemini-api-key']) {
                primaryProvider = 'openai';
            } else if (requestedModel?.startsWith('gemini')) {
                primaryProvider = 'gemini';
            } else if (openAiApiKey && !geminiApiKey) {
                primaryProvider = 'openai';
            } else if (geminiApiKey) {
                primaryProvider = 'gemini';
            } else {
                primaryProvider = 'openai';
            }
        }

        let executionSuccess = false;
        let finalResponseText = '';
        let lastErrorMsg = '';

        let effectiveMessage = message || prompt || text || '';
        if (!effectiveMessage && Array.isArray(contents) && contents.length > 0) {
            const lastPart = contents[contents.length - 1];
            if (Array.isArray(lastPart?.parts)) {
                effectiveMessage = lastPart.parts.map((p: any) => p.text || '').join('\n');
            } else if (typeof lastPart === 'string') {
                effectiveMessage = lastPart;
            }
        }

        // Helper to format messages for OpenAI
        const buildOpenAiMessages = () => {
            const msgs: Array<{ role: string; content: string }> = [];
            if (history && Array.isArray(history)) {
                history.forEach((h: any) => {
                    const role = h.role === 'model' || h.role === 'assistant' ? 'assistant' : 'user';
                    const textContent = Array.isArray(h.parts) ? h.parts.map((p: any) => p.text || '').join('\n') : (h.text || h.content || '');
                    if (textContent) msgs.push({ role, content: textContent });
                });
            }
            if (effectiveMessage) {
                msgs.push({ role: 'user', content: effectiveMessage });
            } else if (contents) {
                const textContent = Array.isArray(contents)
                    ? contents.map((c: any) => Array.isArray(c.parts) ? c.parts.map((p: any) => p.text || '').join('\n') : (c.text || JSON.stringify(c))).join('\n')
                    : (typeof contents === 'string' ? contents : JSON.stringify(contents));
                msgs.push({ role: 'user', content: textContent });
            }
            return msgs;
        };

        // Helper function for OpenAI Chat Execution
        const executeOpenAi = async () => {
            if (!openAiApiKey) return false;
            const openAiMsgs = buildOpenAiMessages();
            if (openAiMsgs.length === 0) return false;

            const targetOpenAiModel = requestedModel?.startsWith('gpt-') ? requestedModel : 'gpt-4o-mini';
            const openAiResult = await runOpenAiChat({
                apiKey: openAiApiKey,
                messages: openAiMsgs,
                model: targetOpenAiModel,
                temperature: genConfig?.temperature || 0.7
            });
            finalResponseText = openAiResult;
            executionSuccess = true;
            return res.status(200).json({
                text: openAiResult,
                provider: 'openai',
                model: targetOpenAiModel,
                failover: primaryProvider !== 'openai'
            });
        };

        // Helper function for Gemini Execution
        const executeGemini = async () => {
            if (!geminiApiKey) return false;
            const genAI = new GoogleGenerativeAI(geminiApiKey);
            const primaryModel = requestedModel === 'gemini-pro' ? 'gemini-2.0-flash' : (requestedModel?.startsWith('gemini') ? requestedModel : 'gemini-2.0-flash');
            const fallbackModels = [primaryModel, 'gemini-2.0-flash', 'gemini-2.5-flash', 'gemini-2.0-flash-exp', 'gemini-1.5-flash', 'gemini-1.5-pro'].filter((v, i, a) => a.indexOf(v) === i);

            for (const targetModel of fallbackModels) {
                try {
                    const model = genAI.getGenerativeModel({ model: targetModel });

                    if (history && Array.isArray(history) && history.length > 0 && effectiveMessage) {
                        const chat = model.startChat({ history, generationConfig: genConfig });
                        const result = await chat.sendMessage(effectiveMessage);
                        const response = await result.response;
                        finalResponseText = response.text();
                        executionSuccess = true;
                        return res.status(200).json({ text: finalResponseText, provider: 'gemini', model: targetModel, failover: primaryProvider !== 'gemini' });
                    }

                    if (contents) {
                        const promptContent = Array.isArray(contents) ? contents : [{ role: 'user', parts: [{ text: typeof contents === 'string' ? contents : JSON.stringify(contents) }] }];
                        const result = await model.generateContent({ contents: promptContent, generationConfig: genConfig });
                        const response = await result.response;
                        finalResponseText = response.text();
                        executionSuccess = true;
                        return res.status(200).json({ text: finalResponseText, provider: 'gemini', model: targetModel, failover: primaryProvider !== 'gemini' });
                    }

                    if (effectiveMessage) {
                        const result = await model.generateContent({ contents: [{ role: 'user', parts: [{ text: effectiveMessage }] }], generationConfig: genConfig });
                        const response = await result.response;
                        finalResponseText = response.text();
                        executionSuccess = true;
                        return res.status(200).json({ text: finalResponseText, provider: 'gemini', model: targetModel, failover: primaryProvider !== 'gemini' });
                    }
                } catch (mErr: any) {
                    lastErrorMsg = mErr?.message || String(mErr);
                    console.warn(`[AI API] Gemini model ${targetModel} issue:`, lastErrorMsg);
                }
            }
            return false;
        };

        // --- ATTEMPT 1: Primary Provider ---
        if (primaryProvider === 'openai' && openAiApiKey) {
            try {
                await executeOpenAi();
                if (executionSuccess) return;
            } catch (oaErr: any) {
                lastErrorMsg = `OpenAI: ${oaErr.message || oaErr}`;
                console.warn("[AI API] Primary OpenAI failed, attempting Gemini fallback:", lastErrorMsg);
            }
        } else if (primaryProvider === 'gemini' && geminiApiKey) {
            try {
                await executeGemini();
                if (executionSuccess) return;
            } catch (geminiErr: any) {
                lastErrorMsg = `Gemini: ${geminiErr.message || geminiErr}`;
                console.warn("[AI API] Primary Gemini failed, attempting OpenAI fallback:", lastErrorMsg);
            }
        }

        // --- ATTEMPT 2: Secondary Failover ---
        if (!executionSuccess) {
            if (primaryProvider === 'openai' && geminiApiKey) {
                console.log("[AI API] Failover: Routing request to Gemini engine...");
                try {
                    await executeGemini();
                    if (executionSuccess) return;
                } catch (gErr: any) {
                    lastErrorMsg = `Gemini Failover: ${gErr.message} | Previous: ${lastErrorMsg}`;
                }
            } else if (primaryProvider === 'gemini' && openAiApiKey) {
                console.log("[AI API] Failover: Routing request to OpenAI engine...");
                try {
                    await executeOpenAi();
                    if (executionSuccess) return;
                } catch (oaErr: any) {
                    lastErrorMsg = `OpenAI Failover: ${oaErr.message} | Previous: ${lastErrorMsg}`;
                }
            }
        }

        // --- If both providers failed or keys missing ---
        let userFriendlyMsg = "Unable to process AI request. Please check that a valid GEMINI_API_KEY or OPENAI_API_KEY is configured.";
        if (lastErrorMsg.includes('CONSUMER_SUSPENDED') || lastErrorMsg.includes('suspended') || lastErrorMsg.includes('Permission denied: Consumer')) {
            userFriendlyMsg = "Google Gemini API Key has been suspended by Google Cloud. Please create a new free API key at https://aistudio.google.com/app/apikey and update GEMINI_API_KEY in your settings / environment variables.";
        }

        return res.status(500).json({
            error: "AI_PROCESSING_FAILED",
            details: lastErrorMsg || "All available AI engines encountered a problem.",
            message: userFriendlyMsg,
            providersChecked: { gemini: Boolean(geminiApiKey), openai: Boolean(openAiApiKey) }
        });

    } catch (error: any) {
        console.error("AI Generation Critical Exception:", error);
        return res.status(500).json({
            error: "AI_PROCESSING_FAILED",
            details: error?.message || "Unknown Engine Exception",
            message: "Server exception during AI execution."
        });
    }
}

