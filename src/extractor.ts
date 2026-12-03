/**
 * Danbooru Tag Extractor Engine
 * Wraps Hugging Face Space: John6666/danbooru-tags-transformer-v2-with-wd-tagger
 */

export interface ExtractionOptions {
  algorithm?: 'canary' | 'wd' | 'large' | 'flux' | 'sd3';
  generalThreshold?: number;
  characterThreshold?: number;
  timeoutMs?: number;
}

export interface ExtractedTagsResult {
  success: boolean;
  algorithm: string;
  general_threshold: number;
  character_threshold: number;
  copyright_tags: string[];
  character_tags: string[];
  general_tags: string[];
  all_tags: string[];
  danbooru_prompt: string;
  space_separated_prompt: string;
  rating_estimate: 'general' | 'sensitive' | 'questionable' | 'explicit';
  total_tags: number;
  image_source: string;
  error?: string;
}

const HF_SPACE_BASE = 'https://john6666-danbooru-tags-transformer-v2-with-wd-tagger.hf.space';

const ALGO_CONFIG: Record<string, { endpoint: string; algoName: string }> = {
  canary: {
    endpoint: '/gradio_api/call/predict_tags_wd_canary',
    algoName: 'Use WD EVA02 2026 Canary',
  },
  wd: {
    endpoint: '/gradio_api/call/predict_tags_wd',
    algoName: 'Use WD Tagger',
  },
  large: {
    endpoint: '/gradio_api/call/predict_tags_wd_large',
    algoName: 'Use Original WD Tagger',
  },
  flux: {
    endpoint: '/gradio_api/call/predict_tags_fl2_flux',
    algoName: 'Use Florence-2-Flux',
  },
  sd3: {
    endpoint: '/gradio_api/call/predict_tags_fl2_sd3',
    algoName: 'Use Florence-2-SD3-Long-Captioner',
  },
};

/**
 * Uploads an image buffer or blob to the Hugging Face Space Gradio upload endpoint.
 */
export async function uploadImageToHfSpace(
  imageBytes: Uint8Array | ArrayBuffer,
  fileName = 'image.png',
  mimeType = 'image/png'
): Promise<string> {
  const uploadUrl = `${HF_SPACE_BASE}/gradio_api/upload`;
  const boundary = `----DanbooruTagWrapperBoundary${Date.now().toString(16)}`;

  const header = `--${boundary}\r\nContent-Disposition: form-data; name="files"; filename="${fileName}"\r\nContent-Type: ${mimeType}\r\n\r\n`;
  const footer = `\r\n--${boundary}--\r\n`;

  const headerBytes = new TextEncoder().encode(header);
  const footerBytes = new TextEncoder().encode(footer);
  const dataBytes = new Uint8Array(imageBytes);

  const combined = new Uint8Array(headerBytes.length + dataBytes.length + footerBytes.length);
  combined.set(headerBytes, 0);
  combined.set(dataBytes, headerBytes.length);
  combined.set(footerBytes, headerBytes.length + dataBytes.length);

  const response = await fetch(uploadUrl, {
    method: 'POST',
    headers: {
      'Content-Type': `multipart/form-data; boundary=${boundary}`,
    },
    body: combined,
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`HF Space upload failed (status ${response.status}): ${errorText.slice(0, 200)}`);
  }

  const result = (await response.json()) as string[];
  if (!Array.isArray(result) || !result[0]) {
    throw new Error('HF Space upload returned invalid file list response');
  }

  return result[0];
}

/**
 * Estimates rating from tag list.
 */
function estimateRating(tags: string[]): 'general' | 'sensitive' | 'questionable' | 'explicit' {
  const explicitKeywords = [
    'nude', 'completely nude', 'pussy', 'penis', 'sex', 'nipples', 'areola',
    'uncensored', 'masturbation', 'fellatio', 'vaginal', 'anal', 'cum', 'clitoris'
  ];
  const questionableKeywords = [
    'underwear', 'panties', 'bra', 'lingerie', 'cleavage', 'cameltoe', 'swimsuit',
    'bikini', 'bottomless', 'topless', 'sideboob', 'underboob', 'erotic'
  ];
  const sensitiveKeywords = [
    'revealing', 'midriff', 'thighhighs', 'short shorts', 'bare shoulders', 'exposed'
  ];

  const lowerJoined = tags.join(' ').toLowerCase();

  for (const kw of explicitKeywords) {
    if (lowerJoined.includes(kw)) return 'explicit';
  }
  for (const kw of questionableKeywords) {
    if (lowerJoined.includes(kw)) return 'questionable';
  }
  for (const kw of sensitiveKeywords) {
    if (lowerJoined.includes(kw)) return 'sensitive';
  }

  return 'general';
}

/**
 * Normalizes comma-delimited or string tag lists.
 */
function cleanTags(raw: string | undefined): string[] {
  if (!raw || typeof raw !== 'string') return [];
  return raw
    .split(',')
    .map(t => t.trim())
    .filter(t => t.length > 0 && t !== '""');
}

/**
 * Extracts Danbooru tags given an image source (URL, uploaded path, or image bytes).
 */
export async function extractDanbooruTags(
  input: {
    imageUrl?: string;
    imageBytes?: Uint8Array | ArrayBuffer;
    fileName?: string;
    mimeType?: string;
  },
  options: ExtractionOptions = {}
): Promise<ExtractedTagsResult> {
  const algoKey = options.algorithm || 'canary';
  const cfg = ALGO_CONFIG[algoKey] || ALGO_CONFIG.canary;
  const generalThresh = options.generalThreshold ?? 0.3;
  const charThresh = options.characterThreshold ?? 0.8;
  const timeoutMs = options.timeoutMs ?? 45000;

  let imagePath = '';
  let imageSourceDesc = '';

  if (input.imageBytes && input.imageBytes.byteLength > 0) {
    const uploadedPath = await uploadImageToHfSpace(
      input.imageBytes,
      input.fileName || 'image.png',
      input.mimeType || 'image/png'
    );
    imagePath = uploadedPath;
    imageSourceDesc = `Uploaded file (${input.fileName || 'image'})`;
  } else if (input.imageUrl && input.imageUrl.trim()) {
    imagePath = input.imageUrl.trim();
    imageSourceDesc = input.imageUrl.trim();
  } else {
    throw new Error('No valid image provided. Please specify an imageUrl or upload imageBytes.');
  }

  // Payload for Gradio call
  const callPayload = {
    data: [
      {
        path: imagePath,
        url: imagePath.startsWith('http') ? imagePath : undefined,
        meta: { _type: 'gradio.FileData' },
      },
      '', // input_tags
      [cfg.algoName],
      generalThresh,
      charThresh,
      '', // input_series (copyright)
      '', // input_character
    ],
  };

  const callUrl = `${HF_SPACE_BASE}${cfg.endpoint}`;

  const callRes = await fetch(callUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(callPayload),
  });

  if (!callRes.ok) {
    const errText = await callRes.text();
    throw new Error(`HF Space API error at ${cfg.endpoint} (status ${callRes.status}): ${errText.slice(0, 200)}`);
  }

  const callData = (await callRes.json()) as { event_id?: string };
  if (!callData.event_id) {
    throw new Error('HF Space did not return an event_id for prediction.');
  }

  const eventId = callData.event_id;
  const streamUrl = `${callUrl}/${eventId}`;

  // Poll SSE event stream with timeout
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const streamRes = await fetch(streamUrl, {
      method: 'GET',
      headers: { Accept: 'text/event-stream' },
      signal: controller.signal,
    });

    if (!streamRes.ok) {
      throw new Error(`Failed to read event stream (status ${streamRes.status})`);
    }

    const text = await streamRes.text();
    clearTimeout(timer);

    // Look for data payload in SSE stream
    const lines = text.split('\n');
    let rawOutputData: any[] | null = null;

    for (const line of lines) {
      const trimmed = line.trim();
      if (trimmed.startsWith('data:')) {
        const jsonPart = trimmed.substring(5).trim();
        try {
          const parsed = JSON.parse(jsonPart);
          if (Array.isArray(parsed)) {
            rawOutputData = parsed;
          }
        } catch {
          // ignore heartbeat / unparseable chunks
        }
      }
    }

    if (!rawOutputData) {
      throw new Error('HF Space stream closed without returning prediction data.');
    }

    // Output is typically [copyright_tags, character_tags, general_tags, ...]
    const copyrightTags = cleanTags(rawOutputData[0]);
    const characterTags = cleanTags(rawOutputData[1]);
    const generalTags = cleanTags(rawOutputData[2]);

    const allTags = [...characterTags, ...copyrightTags, ...generalTags];
    const danbooruPrompt = allTags.join(', ');
    const spaceSeparated = allTags.map(t => t.replace(/\s+/g, '_')).join(' ');
    const rating = estimateRating(allTags);

    return {
      success: true,
      algorithm: cfg.algoName,
      general_threshold: generalThresh,
      character_threshold: charThresh,
      copyright_tags: copyrightTags,
      character_tags: characterTags,
      general_tags: generalTags,
      all_tags: allTags,
      danbooru_prompt: danbooruPrompt,
      space_separated_prompt: spaceSeparated,
      rating_estimate: rating,
      total_tags: allTags.length,
      image_source: imageSourceDesc,
    };
  } catch (err: any) {
    clearTimeout(timer);
    throw new Error(`Danbooru tag extraction failed: ${err.message || String(err)}`);
  }
}
