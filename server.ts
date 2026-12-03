import express, { type Request as ExpressRequest, type Response as ExpressResponse } from 'express';
import multer from 'multer';
import { extractDanbooruTags } from './src/extractor.ts';
import { renderHtml4Page } from './src/html4.ts';
import worker from './src/worker.ts';

const app = express();
const port = 3000;

// Setup multer memory storage for file uploads
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 25 * 1024 * 1024 }, // 25MB max
});

// Middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// CORS headers for API calls
app.use((req, res, next) => {
  res.header('Access-Control-Allow-Origin', '*');
  res.header('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.header('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  if (req.method === 'OPTIONS') {
    return res.sendStatus(204);
  }
  next();
});

// GET /health
app.get(['/health', '/api/health'], (req: ExpressRequest, res: ExpressResponse) => {
  res.json({
    status: 'ok',
    service: 'danbooru-tag-extractor',
    upstream: 'https://huggingface.co/spaces/John6666/danbooru-tags-transformer-v2-with-wd-tagger',
    timestamp: new Date().toISOString(),
  });
});

// GET /api/tag?url=...
app.get('/api/tag', async (req: ExpressRequest, res: ExpressResponse) => {
  const targetUrl = (req.query.url || req.query.image_url) as string;
  if (!targetUrl) {
    return res.status(400).json({
      success: false,
      error: 'Missing query parameter ?url=https://example.com/image.png',
    });
  }

  const algorithm = (req.query.algorithm || 'canary') as any;
  const genThresh = req.query.threshold || req.query.general_threshold;
  const charThresh = req.query.character_threshold;

  try {
    const result = await extractDanbooruTags(
      { imageUrl: targetUrl },
      {
        algorithm,
        generalThreshold: genThresh ? parseFloat(String(genThresh)) : 0.3,
        characterThreshold: charThresh ? parseFloat(String(charThresh)) : 0.8,
      }
    );
    res.json(result);
  } catch (err: any) {
    res.status(502).json({
      success: false,
      error: err.message || String(err),
    });
  }
});

// POST /api/tag (JSON or urlencoded)
app.post('/api/tag', upload.single('image_file'), async (req: ExpressRequest, res: ExpressResponse) => {
  try {
    const imageUrl = req.body.image_url || req.body.url;
    const algorithm = req.body.algorithm || 'canary';
    const genThresh = req.body.general_threshold ? parseFloat(req.body.general_threshold) : 0.3;
    const charThresh = req.body.character_threshold ? parseFloat(req.body.character_threshold) : 0.8;

    let imageBytes: Buffer | undefined = undefined;
    let fileName = 'image.png';
    let mimeType = 'image/png';

    if (req.file) {
      imageBytes = req.file.buffer;
      fileName = req.file.originalname;
      mimeType = req.file.mimetype;
    }

    const result = await extractDanbooruTags(
      { imageUrl, imageBytes, fileName, mimeType },
      {
        algorithm,
        generalThreshold: genThresh,
        characterThreshold: charThresh,
      }
    );

    res.json(result);
  } catch (err: any) {
    res.status(502).json({
      success: false,
      error: err.message || String(err),
    });
  }
});

// POST /api/tag/upload
app.post('/api/tag/upload', upload.single('image_file'), async (req: ExpressRequest, res: ExpressResponse) => {
  if (!req.file) {
    return res.status(400).json({
      success: false,
      error: 'Missing file field "image_file" in upload request.',
    });
  }

  try {
    const algorithm = req.body.algorithm || 'canary';
    const genThresh = req.body.general_threshold ? parseFloat(req.body.general_threshold) : 0.3;
    const charThresh = req.body.character_threshold ? parseFloat(req.body.character_threshold) : 0.8;

    const result = await extractDanbooruTags(
      {
        imageBytes: req.file.buffer,
        fileName: req.file.originalname,
        mimeType: req.file.mimetype,
      },
      {
        algorithm,
        generalThreshold: genThresh,
        characterThreshold: charThresh,
      }
    );

    res.json(result);
  } catch (err: any) {
    res.status(502).json({
      success: false,
      error: err.message || String(err),
    });
  }
});

// GET / -> Pure HTML4 UI
app.get('/', (req: ExpressRequest, res: ExpressResponse) => {
  const html = renderHtml4Page();
  res.setHeader('Content-Type', 'text/html; charset=UTF-8');
  res.send(html);
});

// POST / -> Form submission for HTML4 UI
app.post('/', upload.single('image_file'), async (req: ExpressRequest, res: ExpressResponse) => {
  const imageUrl = (req.body.image_url as string) || '';
  const algorithm = (req.body.algorithm as string) || 'canary';
  const genThresh = req.body.general_threshold ? parseFloat(req.body.general_threshold) : 0.3;
  const charThresh = req.body.character_threshold ? parseFloat(req.body.character_threshold) : 0.8;

  let imageBytes: Buffer | undefined = undefined;
  let fileName = 'image.png';
  let mimeType = 'image/png';

  if (req.file && req.file.buffer.length > 0) {
    imageBytes = req.file.buffer;
    fileName = req.file.originalname;
    mimeType = req.file.mimetype;
  }

  if (!imageUrl && !imageBytes) {
    const html = renderHtml4Page({
      error: 'Please enter an image URL or choose a file to upload.',
      currentValues: { imageUrl, algorithm, generalThreshold: genThresh, characterThreshold: charThresh },
    });
    res.setHeader('Content-Type', 'text/html; charset=UTF-8');
    return res.status(400).send(html);
  }

  try {
    const result = await extractDanbooruTags(
      { imageUrl: imageUrl || undefined, imageBytes, fileName, mimeType },
      {
        algorithm: algorithm as any,
        generalThreshold: genThresh,
        characterThreshold: charThresh,
      }
    );

    const html = renderHtml4Page({
      result,
      currentValues: { imageUrl, algorithm, generalThreshold: genThresh, characterThreshold: charThresh },
    });
    res.setHeader('Content-Type', 'text/html; charset=UTF-8');
    res.send(html);
  } catch (err: any) {
    const html = renderHtml4Page({
      error: err.message || String(err),
      currentValues: { imageUrl, algorithm, generalThreshold: genThresh, characterThreshold: charThresh },
    });
    res.setHeader('Content-Type', 'text/html; charset=UTF-8');
    res.status(502).send(html);
  }
});

// Fallback to worker fetch simulation for any unhandled routes
app.use(async (req: ExpressRequest, res: ExpressResponse) => {
  const protocol = req.protocol;
  const host = req.get('host') || `localhost:${port}`;
  const fullUrl = `${protocol}://${host}${req.originalUrl}`;

  const workerReq = new Request(fullUrl, {
    method: req.method,
    headers: req.headers as any,
  });

  const workerRes = await worker.fetch(workerReq);
  res.status(workerRes.status);
  workerRes.headers.forEach((val, key) => {
    res.setHeader(key, val);
  });
  const body = await workerRes.text();
  res.send(body);
});

app.listen(port, '0.0.0.0', () => {
  console.log(`Danbooru Tag Extractor server running on http://0.0.0.0:${port}`);
});
