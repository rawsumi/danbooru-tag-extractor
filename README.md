# Danbooru Tag Extractor

A lightweight Danbooru tag extraction API and web wrapper around the Hugging Face Space [`John6666/danbooru-tags-transformer-v2-with-wd-tagger`](https://huggingface.co/spaces/John6666/danbooru-tags-transformer-v2-with-wd-tagger), designed with a pure HTML4 / XHTML interface without external CSS stylesheets, and deployable to Cloudflare Workers or Node.js.

## Live Deployment

- **Cloudflare Worker URL**: [https://danbooru-tag-extractor.dinhdatfrv.workers.dev](https://danbooru-tag-extractor.dinhdatfrv.workers.dev)
- **Healthcheck**: [https://danbooru-tag-extractor.dinhdatfrv.workers.dev/health](https://danbooru-tag-extractor.dinhdatfrv.workers.dev/health)

## Features

- **Hugging Face Space Bridge**: Connects directly to `John6666/danbooru-tags-transformer-v2-with-wd-tagger` via Gradio 6 SSE streaming.
- **Multiple Tagging Models**:
  - `canary`: WD EVA02 2026 Canary (`/predict_tags_wd_canary`)
  - `wd`: Standard WD Tagger (`/predict_tags_wd`)
  - `large`: Original WD Tagger ViT Large (`/predict_tags_wd_large`)
  - `flux`: Florence-2-Flux Captioner (`/predict_tags_fl2_flux`)
  - `sd3`: Florence-2-SD3 Captioner (`/predict_tags_fl2_sd3`)
- **Pure HTML4 / XHTML Interface**: Zero CSS, table-based layout, native form inputs, fully functional in legacy browsers, low-bandwidth connections, text browsers (lynx, w3m), and webviews.
- **Flexible Image Inputs**: Supports publicly accessible image URLs as well as direct image file uploads (`multipart/form-data`).
- **Rating Estimation**: Automatic classification into `general`, `sensitive`, `questionable`, or `explicit`.
- **CORS Enabled**: All REST API endpoints allow cross-origin requests (`*`) for bots and web clients.

---

## REST API Reference

### 1. Extract Tags via Image URL (JSON)

```http
POST /api/tag
Content-Type: application/json
```

**Request Body:**
```json
{
  "image_url": "https://example.com/anime_character.png",
  "algorithm": "canary",
  "general_threshold": 0.30,
  "character_threshold": 0.80
}
```

**Response (`200 OK`):**
```json
{
  "success": true,
  "algorithm": "Use WD EVA02 2026 Canary",
  "general_threshold": 0.3,
  "character_threshold": 0.8,
  "copyright_tags": ["vocaloid"],
  "character_tags": ["hatsune miku"],
  "general_tags": ["1girl", "blue hair", "long hair", "twintails", "looking at viewer", "smile"],
  "all_tags": ["hatsune miku", "vocaloid", "1girl", "blue hair", "long hair", "twintails", "looking at viewer", "smile"],
  "danbooru_prompt": "hatsune miku, vocaloid, 1girl, blue hair, long hair, twintails, looking at viewer, smile",
  "space_separated_prompt": "hatsune_miku vocaloid 1girl blue_hair long_hair twintails looking_at_viewer smile",
  "rating_estimate": "general",
  "total_tags": 8,
  "image_source": "https://example.com/anime_character.png"
}
```

### 2. Extract Tags via File Upload (Multipart)

```http
POST /api/tag/upload
Content-Type: multipart/form-data
```

**cURL Example:**
```bash
curl -X POST https://danbooru-tag-extractor.dinhdatfrv.workers.dev/api/tag/upload \
  -F "image_file=@/path/to/illustration.png" \
  -F "algorithm=canary" \
  -F "general_threshold=0.3"
```

### 3. Quick Query Parameter (GET)

```http
GET /api/tag?url=https://example.com/art.png&algorithm=canary&threshold=0.35
```

### 4. Healthcheck

```http
GET /health
```

---

## Local Development & Deployment

### Install Dependencies

```bash
npm install
```

### Run Locally (Express Server)

```bash
npm run dev
# Server listening on http://localhost:3000
```

### Deploy to Cloudflare Workers

```bash
npx wrangler deploy
```

---

## License

MIT
