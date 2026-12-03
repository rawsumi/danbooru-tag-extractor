/**
 * Cloudflare Worker entry point for Danbooru Tag Extractor
 * Compatible with Cloudflare Workers (V8 Isolates) and standard Fetch APIs.
 */

import { extractDanbooruTags, ExtractedTagsResult } from './extractor.ts';
import { renderHtml4Page } from './html4.ts';

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
};

export default {
  async fetch(request: Request, env?: any, ctx?: any): Promise<Response> {
    const url = new URL(request.url);

    // Handle CORS pre-flight
    if (request.method === 'OPTIONS') {
      return new Response(null, {
        status: 204,
        headers: CORS_HEADERS,
      });
    }

    // Health check endpoint
    if (url.pathname === '/health' || url.pathname === '/api/health') {
      return new Response(
        JSON.stringify({
          status: 'ok',
          service: 'danbooru-tag-extractor',
          platform: 'cloudflare-worker',
          upstream: 'https://huggingface.co/spaces/John6666/danbooru-tags-transformer-v2-with-wd-tagger',
          timestamp: new Date().toISOString(),
        }),
        {
          status: 200,
          headers: {
            'Content-Type': 'application/json',
            ...CORS_HEADERS,
          },
        }
      );
    }

    // GET /api/tag?url=...
    if (url.pathname === '/api/tag' && request.method === 'GET') {
      const targetUrl = url.searchParams.get('url') || url.searchParams.get('image_url');
      if (!targetUrl) {
        return new Response(
          JSON.stringify({
            success: false,
            error: 'Missing query parameter ?url=https://example.com/image.png',
          }),
          {
            status: 400,
            headers: { 'Content-Type': 'application/json', ...CORS_HEADERS },
          }
        );
      }

      const algorithm = (url.searchParams.get('algorithm') || 'canary') as any;
      const genThresh = url.searchParams.get('threshold') || url.searchParams.get('general_threshold');
      const charThresh = url.searchParams.get('character_threshold');

      try {
        const result = await extractDanbooruTags(
          { imageUrl: targetUrl },
          {
            algorithm,
            generalThreshold: genThresh ? parseFloat(genThresh) : 0.3,
            characterThreshold: charThresh ? parseFloat(charThresh) : 0.8,
          }
        );
        return new Response(JSON.stringify(result, null, 2), {
          status: 200,
          headers: { 'Content-Type': 'application/json', ...CORS_HEADERS },
        });
      } catch (err: any) {
        return new Response(
          JSON.stringify({
            success: false,
            error: err.message || String(err),
          }),
          {
            status: 502,
            headers: { 'Content-Type': 'application/json', ...CORS_HEADERS },
          }
        );
      }
    }

    // POST /api/tag (JSON or URL-encoded or FormData)
    if (url.pathname === '/api/tag' && request.method === 'POST') {
      const contentType = request.headers.get('content-type') || '';

      try {
        let imageUrl = '';
        let algorithm = 'canary';
        let generalThreshold = 0.3;
        let characterThreshold = 0.8;
        let imageBytes: ArrayBuffer | undefined = undefined;
        let fileName = 'image.png';
        let mimeType = 'image/png';

        if (contentType.includes('application/json')) {
          const body = (await request.json()) as any;
          imageUrl = body.image_url || body.url || '';
          algorithm = body.algorithm || 'canary';
          if (body.general_threshold != null) generalThreshold = parseFloat(body.general_threshold);
          if (body.character_threshold != null) characterThreshold = parseFloat(body.character_threshold);
        } else if (contentType.includes('multipart/form-data')) {
          const formData = await request.formData();
          imageUrl = (formData.get('image_url') as string) || '';
          algorithm = (formData.get('algorithm') as string) || 'canary';
          const gen = formData.get('general_threshold') as string;
          const char = formData.get('character_threshold') as string;
          if (gen) generalThreshold = parseFloat(gen);
          if (char) characterThreshold = parseFloat(char);

          const file = formData.get('image_file') || formData.get('file');
          if (file && typeof file === 'object' && 'arrayBuffer' in file) {
            const blob = file as File;
            if (blob.size > 0) {
              imageBytes = await blob.arrayBuffer();
              fileName = blob.name || 'image.png';
              mimeType = blob.type || 'image/png';
            }
          }
        } else {
          const text = await request.text();
          const params = new URLSearchParams(text);
          imageUrl = params.get('image_url') || params.get('url') || '';
          algorithm = params.get('algorithm') || 'canary';
          const gen = params.get('general_threshold');
          const char = params.get('character_threshold');
          if (gen) generalThreshold = parseFloat(gen);
          if (char) characterThreshold = parseFloat(char);
        }

        const result = await extractDanbooruTags(
          { imageUrl: imageUrl || undefined, imageBytes, fileName, mimeType },
          {
            algorithm: algorithm as any,
            generalThreshold,
            characterThreshold,
          }
        );

        return new Response(JSON.stringify(result, null, 2), {
          status: 200,
          headers: { 'Content-Type': 'application/json', ...CORS_HEADERS },
        });
      } catch (err: any) {
        return new Response(
          JSON.stringify({
            success: false,
            error: err.message || String(err),
          }),
          {
            status: 502,
            headers: { 'Content-Type': 'application/json', ...CORS_HEADERS },
          }
        );
      }
    }

    // POST /api/tag/upload (Multipart upload endpoint)
    if (url.pathname === '/api/tag/upload' && request.method === 'POST') {
      try {
        const formData = await request.formData();
        const file = formData.get('image_file') || formData.get('file');
        if (!file || typeof file !== 'object' || !('arrayBuffer' in file)) {
          return new Response(
            JSON.stringify({
              success: false,
              error: 'Missing file field "image_file" in multipart form upload.',
            }),
            {
              status: 400,
              headers: { 'Content-Type': 'application/json', ...CORS_HEADERS },
            }
          );
        }

        const blob = file as File;
        const bytes = await blob.arrayBuffer();
        const algorithm = (formData.get('algorithm') as string) || 'canary';
        const genThresh = formData.get('general_threshold') as string;
        const charThresh = formData.get('character_threshold') as string;

        const result = await extractDanbooruTags(
          {
            imageBytes: bytes,
            fileName: blob.name || 'image.png',
            mimeType: blob.type || 'image/png',
          },
          {
            algorithm: algorithm as any,
            generalThreshold: genThresh ? parseFloat(genThresh) : 0.3,
            characterThreshold: charThresh ? parseFloat(charThresh) : 0.8,
          }
        );

        return new Response(JSON.stringify(result, null, 2), {
          status: 200,
          headers: { 'Content-Type': 'application/json', ...CORS_HEADERS },
        });
      } catch (err: any) {
        return new Response(
          JSON.stringify({
            success: false,
            error: err.message || String(err),
          }),
          {
            status: 502,
            headers: { 'Content-Type': 'application/json', ...CORS_HEADERS },
          }
        );
      }
    }

    // Root UI: GET / or POST /
    if (url.pathname === '/' || url.pathname === '') {
      if (request.method === 'POST') {
        let imageUrl = '';
        let algorithm = 'canary';
        let generalThreshold = 0.3;
        let characterThreshold = 0.8;
        let imageBytes: ArrayBuffer | undefined = undefined;
        let fileName = 'image.png';
        let mimeType = 'image/png';

        try {
          const contentType = request.headers.get('content-type') || '';
          if (contentType.includes('multipart/form-data')) {
            const formData = await request.formData();
            imageUrl = (formData.get('image_url') as string) || '';
            algorithm = (formData.get('algorithm') as string) || 'canary';
            const gen = formData.get('general_threshold') as string;
            const char = formData.get('character_threshold') as string;
            if (gen) generalThreshold = parseFloat(gen);
            if (char) characterThreshold = parseFloat(char);

            const file = formData.get('image_file');
            if (file && typeof file === 'object' && 'arrayBuffer' in file) {
              const blob = file as File;
              if (blob.size > 0) {
                imageBytes = await blob.arrayBuffer();
                fileName = blob.name || 'image.png';
                mimeType = blob.type || 'image/png';
              }
            }
          } else {
            const text = await request.text();
            const params = new URLSearchParams(text);
            imageUrl = params.get('image_url') || '';
            algorithm = params.get('algorithm') || 'canary';
            const gen = params.get('general_threshold');
            const char = params.get('character_threshold');
            if (gen) generalThreshold = parseFloat(gen);
            if (char) characterThreshold = parseFloat(char);
          }

          if (!imageUrl && !imageBytes) {
            const html = renderHtml4Page({
              error: 'Please enter an image URL or upload an image file.',
              currentValues: { imageUrl, algorithm, generalThreshold, characterThreshold },
            });
            return new Response(html, {
              status: 400,
              headers: { 'Content-Type': 'text/html; charset=UTF-8' },
            });
          }

          const result = await extractDanbooruTags(
            { imageUrl: imageUrl || undefined, imageBytes, fileName, mimeType },
            {
              algorithm: algorithm as any,
              generalThreshold,
              characterThreshold,
            }
          );

          const html = renderHtml4Page({
            result,
            currentValues: { imageUrl, algorithm, generalThreshold, characterThreshold },
          });

          return new Response(html, {
            status: 200,
            headers: { 'Content-Type': 'text/html; charset=UTF-8' },
          });
        } catch (err: any) {
          const html = renderHtml4Page({
            error: err.message || String(err),
            currentValues: { imageUrl, algorithm, generalThreshold, characterThreshold },
          });
          return new Response(html, {
            status: 200,
            headers: { 'Content-Type': 'text/html; charset=UTF-8' },
          });
        }
      }

      // GET / -> render blank form
      const html = renderHtml4Page();
      return new Response(html, {
        status: 200,
        headers: {
          'Content-Type': 'text/html; charset=UTF-8',
          'Cache-Control': 'no-cache',
        },
      });
    }

    // 404
    return new Response(
      `<!DOCTYPE HTML PUBLIC "-//W3C//DTD HTML 4.01 Transitional//EN">
<html>
<head><title>404 Not Found</title></head>
<body>
  <h1>404 Not Found</h1>
  <p>The requested URL was not found on this server.</p>
  <hr>
  <p><a href="/">Return to Danbooru Tag Extractor</a></p>
</body>
</html>`,
      {
        status: 404,
        headers: { 'Content-Type': 'text/html; charset=UTF-8' },
      }
    );
  },
};
