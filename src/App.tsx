import React, { useState } from 'react';

interface TagResult {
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

export default function App() {
  const [imageUrl, setImageUrl] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [algorithm, setAlgorithm] = useState('canary');
  const [generalThreshold, setGeneralThreshold] = useState('0.30');
  const [characterThreshold, setCharacterThreshold] = useState('0.80');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<TagResult | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!imageUrl && !file) {
      setError('Please provide an image URL or choose a file to upload.');
      return;
    }

    setLoading(true);
    setError(null);

    try {
      let res: Response;
      if (file) {
        const formData = new FormData();
        formData.append('image_file', file);
        formData.append('algorithm', algorithm);
        formData.append('general_threshold', generalThreshold);
        formData.append('character_threshold', characterThreshold);
        res = await fetch('/api/tag/upload', {
          method: 'POST',
          body: formData,
        });
      } else {
        res = await fetch('/api/tag', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            image_url: imageUrl,
            algorithm,
            general_threshold: parseFloat(generalThreshold),
            character_threshold: parseFloat(characterThreshold),
          }),
        });
      }

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Failed to extract tags.');
      }
      setResult(data);
    } catch (err: any) {
      setError(err.message || String(err));
    } finally {
      setLoading(false);
    }
  };

  const handleReset = () => {
    setImageUrl('');
    setFile(null);
    setError(null);
    setResult(null);
  };

  return (
    <div style={{ padding: '16px', fontFamily: 'serif', maxWidth: '960px', margin: '0 auto' }}>
      <table border={0} cellPadding={0} cellSpacing={0} width="100%">
        <tbody>
          <tr>
            <td>
              <h2>Danbooru Tag Extractor Wrapper</h2>
              <small>Powered by HF Space: <i>John6666/danbooru-tags-transformer-v2-with-wd-tagger</i></small>
              <hr />
            </td>
          </tr>
        </tbody>
      </table>

      {error && (
        <>
          <table border={1} cellPadding={6} cellSpacing={0} width="100%" style={{ backgroundColor: '#FFF0F0' }}>
            <tbody>
              <tr>
                <td>
                  <b><span style={{ color: '#CC0000' }}>ERROR:</span></b> {error}
                </td>
              </tr>
            </tbody>
          </table>
          <br />
        </>
      )}

      {loading && (
        <>
          <table border={1} cellPadding={8} cellSpacing={0} width="100%" style={{ backgroundColor: '#FFFFEE' }}>
            <tbody>
              <tr>
                <td align="center">
                  <b>Extracting Danbooru tags via Hugging Face Space... Please wait.</b>
                </td>
              </tr>
            </tbody>
          </table>
          <br />
        </>
      )}

      {result && result.success && (
        <>
          <table border={1} cellPadding={5} cellSpacing={0} width="100%" style={{ backgroundColor: '#F4F4F4' }}>
            <tbody>
              <tr style={{ backgroundColor: '#DDDDDD' }}>
                <th colSpan={2} align="left">
                  Extraction Results ({result.total_tags} tags found)
                </th>
              </tr>
              <tr>
                <td width={260} align="center" valign="top">
                  {result.image_source.startsWith('http') ? (
                    <>
                      <a href={result.image_source} target="_blank" rel="noreferrer">
                        <img src={result.image_source} width={240} alt="Analyzed" />
                      </a>
                      <br />
                      <small><a href={result.image_source} target="_blank" rel="noreferrer">[View Source]</a></small>
                    </>
                  ) : (
                    <>
                      <b>[Local Uploaded Image]</b>
                      <br />
                      <small>{result.image_source}</small>
                    </>
                  )}
                </td>
                <td valign="top">
                  <table border={1} cellPadding={4} cellSpacing={0} width="100%">
                    <tbody>
                      <tr>
                        <td width={150} style={{ backgroundColor: '#EAEAEA' }}><b>Algorithm:</b></td>
                        <td><code>{result.algorithm}</code></td>
                      </tr>
                      <tr>
                        <td style={{ backgroundColor: '#EAEAEA' }}><b>Rating Estimate:</b></td>
                        <td>
                          <b>
                            <span style={{
                              color: result.rating_estimate === 'explicit' ? '#CC0000' :
                                result.rating_estimate === 'questionable' ? '#CC6600' :
                                result.rating_estimate === 'sensitive' ? '#886600' : '#006600'
                            }}>
                              {result.rating_estimate.toUpperCase()}
                            </span>
                          </b>
                        </td>
                      </tr>
                      <tr>
                        <td style={{ backgroundColor: '#EAEAEA' }}><b>Thresholds:</b></td>
                        <td>General: <code>{result.general_threshold}</code> | Character: <code>{result.character_threshold}</code></td>
                      </tr>
                      <tr>
                        <td style={{ backgroundColor: '#EAEAEA' }}><b>Character Tags:</b></td>
                        <td>
                          {result.character_tags.length > 0
                            ? result.character_tags.map(t => <code key={t}>{t}&nbsp; </code>)
                            : <i>(none detected)</i>}
                        </td>
                      </tr>
                      <tr>
                        <td style={{ backgroundColor: '#EAEAEA' }}><b>Copyright Tags:</b></td>
                        <td>
                          {result.copyright_tags.length > 0
                            ? result.copyright_tags.map(t => <code key={t}>{t}&nbsp; </code>)
                            : <i>(none detected)</i>}
                        </td>
                      </tr>
                      <tr>
                        <td style={{ backgroundColor: '#EAEAEA' }}><b>General Tags:</b></td>
                        <td>
                          {result.general_tags.length > 0
                            ? result.general_tags.map(t => <code key={t}>{t}&nbsp; </code>)
                            : <i>(none detected)</i>}
                        </td>
                      </tr>
                    </tbody>
                  </table>

                  <br />
                  <b>Danbooru Prompt (Comma Separated):</b><br />
                  <textarea rows={4} cols={75} readOnly value={result.danbooru_prompt} />
                  <br /><br />
                  <b>Booru Tags (Space Separated):</b><br />
                  <textarea rows={4} cols={75} readOnly value={result.space_separated_prompt} />
                </td>
              </tr>
            </tbody>
          </table>
          <br />
        </>
      )}

      <table border={1} cellPadding={6} cellSpacing={0} width="100%" style={{ backgroundColor: '#FAFAFA' }}>
        <tbody>
          <tr style={{ backgroundColor: '#EEEEEE' }}>
            <th>Extract Tags from Image</th>
          </tr>
          <tr>
            <td>
              <form onSubmit={handleSubmit}>
                <table border={0} cellPadding={4} cellSpacing={0} width="100%">
                  <tbody>
                    <tr>
                      <td width={160} align="right" valign="top"><b>Image URL:</b></td>
                      <td>
                        <input
                          type="text"
                          size={65}
                          value={imageUrl}
                          onChange={e => setImageUrl(e.target.value)}
                          placeholder="https://example.com/artwork.png"
                        />
                        <br />
                        <small>Enter a publicly accessible direct image link (.jpg, .png, .webp)</small>
                      </td>
                    </tr>
                    <tr>
                      <td align="right" valign="top"><b>Or Upload File:</b></td>
                      <td>
                        <input
                          type="file"
                          accept="image/*"
                          onChange={e => {
                            if (e.target.files && e.target.files[0]) {
                              setFile(e.target.files[0]);
                            }
                          }}
                        />
                        <br />
                        <small>Upload an anime illustration directly from your computer</small>
                      </td>
                    </tr>
                    <tr>
                      <td align="right"><b>Tagger Algorithm:</b></td>
                      <td>
                        <select value={algorithm} onChange={e => setAlgorithm(e.target.value)}>
                          <option value="canary">WD EVA02 2026 Canary (SmilingWolf)</option>
                          <option value="wd">WD Tagger (Standard)</option>
                          <option value="large">WD Tagger ViT Large</option>
                          <option value="flux">Florence-2-Flux Captioner</option>
                          <option value="sd3">Florence-2-SD3 Captioner</option>
                        </select>
                      </td>
                    </tr>
                    <tr>
                      <td align="right"><b>Thresholds:</b></td>
                      <td>
                        General: <input
                          type="text"
                          size={5}
                          value={generalThreshold}
                          onChange={e => setGeneralThreshold(e.target.value)}
                        />
                        &nbsp;&nbsp;
                        Character: <input
                          type="text"
                          size={5}
                          value={characterThreshold}
                          onChange={e => setCharacterThreshold(e.target.value)}
                        />
                        &nbsp;
                        <small>(Range 0.0 - 1.0)</small>
                      </td>
                    </tr>
                    <tr>
                      <td>&nbsp;</td>
                      <td>
                        <input type="submit" value={loading ? "Extracting..." : "Extract Danbooru Tags"} disabled={loading} />
                        &nbsp;
                        <input type="button" value="Reset Form" onClick={handleReset} />
                      </td>
                    </tr>
                  </tbody>
                </table>
              </form>
            </td>
          </tr>
        </tbody>
      </table>

      <br />

      <table border={1} cellPadding={6} cellSpacing={0} width="100%">
        <tbody>
          <tr style={{ backgroundColor: '#EAEAEA' }}>
            <th>REST API Reference</th>
          </tr>
          <tr>
            <td>
              <table border={1} cellPadding={4} cellSpacing={0} width="100%">
                <tbody>
                  <tr style={{ backgroundColor: '#F5F5F5' }}>
                    <th align="left" style={{ width: '150px' }}>Endpoint</th>
                    <th align="left" style={{ width: '80px' }}>Method</th>
                    <th align="left">Description &amp; Parameters</th>
                  </tr>
                  <tr>
                    <td><code>/api/tag</code></td>
                    <td><code>POST</code></td>
                    <td>
                      JSON: <code>{'{"image_url": "https://...", "algorithm": "canary", "general_threshold": 0.3}'}</code><br />
                      Returns complete JSON array of tags, prompt string, and estimated rating.
                    </td>
                  </tr>
                  <tr>
                    <td><code>/api/tag/upload</code></td>
                    <td><code>POST</code></td>
                    <td>
                      Multipart Form upload with field <code>image_file</code>.
                    </td>
                  </tr>
                  <tr>
                    <td><code>/api/tag?url=...</code></td>
                    <td><code>GET</code></td>
                    <td>
                      Direct query parameter for scripts and bot integrations.
                    </td>
                  </tr>
                  <tr>
                    <td><code>/health</code></td>
                    <td><code>GET</code></td>
                    <td>
                      Healthcheck endpoint returning JSON <code>{'{"status": "ok"}'}</code>.
                    </td>
                  </tr>
                </tbody>
              </table>
            </td>
          </tr>
        </tbody>
      </table>

      <hr />
      <table border={0} cellPadding={0} cellSpacing={0} width="100%">
        <tbody>
          <tr>
            <td><small>Danbooru Tag Extractor &copy; 2026. Clean HTML4 Interface.</small></td>
            <td align="right"><small><a href="/health">[API Health]</a></small></td>
          </tr>
        </tbody>
      </table>
    </div>
  );
}
