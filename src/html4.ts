/**
 * Pure HTML4 / XHTML 1.0 Generator for Danbooru Tag Extractor
 * Zero CSS - relies strictly on standard HTML4 presentation tags and browser defaults.
 */

import { ExtractedTagsResult } from './extractor.ts';

export interface RenderPageOptions {
  result?: ExtractedTagsResult | null;
  error?: string | null;
  currentValues?: {
    imageUrl?: string;
    algorithm?: string;
    generalThreshold?: number;
    characterThreshold?: number;
  };
}

function escapeHtml(str: string | undefined | null): string {
  if (!str) return '';
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function renderHtml4Page(options: RenderPageOptions = {}): string {
  const { result, error, currentValues } = options;

  const currentUrl = escapeHtml(currentValues?.imageUrl || '');
  const currentAlgo = currentValues?.algorithm || 'canary';
  const currentGenThresh = currentValues?.generalThreshold ?? 0.3;
  const currentCharThresh = currentValues?.characterThreshold ?? 0.8;

  let resultHtml = '';

  if (error) {
    resultHtml = `
      <table border="1" cellpadding="6" cellspacing="0" width="100%" bgcolor="#FFF0F0">
        <tr>
          <td>
            <b><font color="#CC0000">ERROR:</font></b> ${escapeHtml(error)}
          </td>
        </tr>
      </table>
      <br>
    `;
  } else if (result && result.success) {
    const charList = result.character_tags.length > 0
      ? result.character_tags.map(t => `<tt>${escapeHtml(t)}</tt>`).join(', ')
      : '<i>(none detected)</i>';

    const copyList = result.copyright_tags.length > 0
      ? result.copyright_tags.map(t => `<tt>${escapeHtml(t)}</tt>`).join(', ')
      : '<i>(none detected)</i>';

    const genList = result.general_tags.length > 0
      ? result.general_tags.map(t => `<tt>${escapeHtml(t)}</tt>`).join(', ')
      : '<i>(none detected)</i>';

    let ratingColor = '#006600';
    if (result.rating_estimate === 'sensitive') ratingColor = '#886600';
    if (result.rating_estimate === 'questionable') ratingColor = '#CC6600';
    if (result.rating_estimate === 'explicit') ratingColor = '#CC0000';

    resultHtml = `
      <table border="1" cellpadding="5" cellspacing="0" width="100%" bgcolor="#F4F4F4">
        <tr bgcolor="#DDDDDD">
          <th colspan="2" align="left">
            Extraction Results (${result.total_tags} tags found)
          </th>
        </tr>
        <tr>
          <td width="260" align="center" valign="top">
            ${
              result.image_source.startsWith('http')
                ? `<a href="${escapeHtml(result.image_source)}" target="_blank"><img src="${escapeHtml(result.image_source)}" width="240" border="1" alt="Analyzed Image"></a><br><small><a href="${escapeHtml(result.image_source)}" target="_blank">[View Source Image]</a></small>`
                : `<b>[Local Uploaded Image]</b><br><small>${escapeHtml(result.image_source)}</small>`
            }
          </td>
          <td valign="top">
            <table border="1" cellpadding="4" cellspacing="0" width="100%">
              <tr>
                <td width="150" bgcolor="#EAEAEA"><b>Algorithm:</b></td>
                <td><tt>${escapeHtml(result.algorithm)}</tt></td>
              </tr>
              <tr>
                <td bgcolor="#EAEAEA"><b>Rating Estimate:</b></td>
                <td><b><font color="${ratingColor}">${escapeHtml(result.rating_estimate.toUpperCase())}</font></b></td>
              </tr>
              <tr>
                <td bgcolor="#EAEAEA"><b>Thresholds:</b></td>
                <td>General: <tt>${result.general_threshold}</tt> | Character: <tt>${result.character_threshold}</tt></td>
              </tr>
              <tr>
                <td bgcolor="#EAEAEA"><b>Character Tags:</b></td>
                <td>${charList}</td>
              </tr>
              <tr>
                <td bgcolor="#EAEAEA"><b>Copyright Tags:</b></td>
                <td>${copyList}</td>
              </tr>
              <tr>
                <td bgcolor="#EAEAEA"><b>General Tags:</b></td>
                <td>${genList}</td>
              </tr>
            </table>

            <br>
            <b>Danbooru Prompt (Comma Separated):</b><br>
            <textarea rows="4" cols="75" readonly>${escapeHtml(result.danbooru_prompt)}</textarea>
            <br><br>
            <b>Booru Tags (Space Separated):</b><br>
            <textarea rows="4" cols="75" readonly>${escapeHtml(result.space_separated_prompt)}</textarea>
          </td>
        </tr>
      </table>
      <br>
    `;
  }

  return `<!DOCTYPE HTML PUBLIC "-//W3C//DTD HTML 4.01 Transitional//EN" "http://www.w3.org/TR/html4/loose.dtd">
<html>
<head>
  <meta http-equiv="Content-Type" content="text/html; charset=UTF-8">
  <title>Danbooru Tag Extractor</title>
</head>
<body bgcolor="#FFFFFF" text="#000000" link="#0000CC" vlink="#660099" alink="#FF0000">

<table border="0" cellpadding="0" cellspacing="0" width="100%">
  <tr>
    <td>
      <h2>Danbooru Tag Extractor Wrapper</h2>
      <small>Powered by HF Space: <i>John6666/danbooru-tags-transformer-v2-with-wd-tagger</i></small>
      <hr>
    </td>
  </tr>
</table>

${resultHtml}

<table border="1" cellpadding="6" cellspacing="0" width="100%" bgcolor="#FAFAFA">
  <tr bgcolor="#EEEEEE">
    <th>Extract Tags from Image</th>
  </tr>
  <tr>
    <td>
      <form method="POST" action="/" enctype="multipart/form-data">
        <table border="0" cellpadding="4" cellspacing="0" width="100%">
          <tr>
            <td width="160" align="right" valign="top"><b>Image URL:</b></td>
            <td>
              <input type="text" name="image_url" size="65" value="${currentUrl}">
              <br>
              <small>Enter a publicly accessible direct image link (.jpg, .png, .webp)</small>
            </td>
          </tr>
          <tr>
            <td align="right" valign="top"><b>Or Upload File:</b></td>
            <td>
              <input type="file" name="image_file">
              <br>
              <small>Upload an anime illustration directly from your computer</small>
            </td>
          </tr>
          <tr>
            <td align="right"><b>Tagger Algorithm:</b></td>
            <td>
              <select name="algorithm">
                <option value="canary" ${currentAlgo === 'canary' ? 'selected' : ''}>WD EVA02 2026 Canary (SmilingWolf)</option>
                <option value="wd" ${currentAlgo === 'wd' ? 'selected' : ''}>WD Tagger (Standard)</option>
                <option value="large" ${currentAlgo === 'large' ? 'selected' : ''}>WD Tagger ViT Large</option>
                <option value="flux" ${currentAlgo === 'flux' ? 'selected' : ''}>Florence-2-Flux Captioner</option>
                <option value="sd3" ${currentAlgo === 'sd3' ? 'selected' : ''}>Florence-2-SD3 Captioner</option>
              </select>
            </td>
          </tr>
          <tr>
            <td align="right"><b>Thresholds:</b></td>
            <td>
              General: <input type="text" name="general_threshold" size="5" value="${currentGenThresh}">
              &nbsp;&nbsp;
              Character: <input type="text" name="character_threshold" size="5" value="${currentCharThresh}">
              <small>(Range 0.0 - 1.0)</small>
            </td>
          </tr>
          <tr>
            <td>&nbsp;</td>
            <td>
              <input type="submit" value="Extract Danbooru Tags">
              &nbsp;
              <input type="reset" value="Reset Form">
            </td>
          </tr>
        </table>
      </form>
    </td>
  </tr>
</table>

<br>

<table border="1" cellpadding="6" cellspacing="0" width="100%">
  <tr bgcolor="#EAEAEA">
    <th>REST API Reference</th>
  </tr>
  <tr>
    <td>
      <table border="1" cellpadding="4" cellspacing="0" width="100%">
        <tr bgcolor="#F5F5F5">
          <th width="150" align="left">Endpoint</th>
          <th width="80" align="left">Method</th>
          <th align="left">Description &amp; Parameters</th>
        </tr>
        <tr>
          <td><tt>/api/tag</tt></td>
          <td><tt>POST</tt></td>
          <td>
            JSON or Form Body: <tt>{"image_url": "https://...", "algorithm": "canary", "general_threshold": 0.3}</tt><br>
            Returns complete JSON array of tags, prompt string, and estimated rating.
          </td>
        </tr>
        <tr>
          <td><tt>/api/tag/upload</tt></td>
          <td><tt>POST</tt></td>
          <td>
            Multipart Form upload with field <tt>image_file</tt>.
          </td>
        </tr>
        <tr>
          <td><tt>/api/tag?url=...</tt></td>
          <td><tt>GET</tt></td>
          <td>
            Query parameter for bot and script integrations: <tt>/api/tag?url=https://example.com/art.png</tt>
          </td>
        </tr>
        <tr>
          <td><tt>/health</tt></td>
          <td><tt>GET</tt></td>
          <td>
            Healthcheck endpoint returning JSON <tt>{"status": "ok"}</tt>.
          </td>
        </tr>
      </table>
    </td>
  </tr>
</table>

<hr>
<table border="0" cellpadding="0" cellspacing="0" width="100%">
  <tr>
    <td><small>Danbooru Tag Extractor &copy; 2026. Clean HTML4 Interface.</small></td>
    <td align="right"><small><a href="/health">[API Health]</a></small></td>
  </tr>
</table>

</body>
</html>
`;
}
