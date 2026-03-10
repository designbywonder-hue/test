const https = require('https');

module.exports = async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) return res.status(500).json({ error: 'ANTHROPIC_API_KEY is not set in environment variables' });

  let body;
  try {
    body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body;
    if (!body) throw new Error('Empty body');
  } catch (e) {
    return res.status(400).json({ error: 'Invalid request body', details: e.message });
  }

  const payload = JSON.stringify(body);

  return new Promise((resolve) => {
    const options = {
      hostname: 'api.anthropic.com',
      path: '/v1/messages',
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(payload),
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01',
      },
    };

    const request = https.request(options, (response) => {
      let data = '';
      response.on('data', (chunk) => { data += chunk; });
      response.on('end', () => {
        try {
          const parsed = JSON.parse(data);
          if (response.statusCode >= 400) {
            console.error('Anthropic error:', response.statusCode, data);
            res.status(response.statusCode).json({ error: 'Anthropic API error', details: parsed });
          } else {
            res.status(200).json(parsed);
          }
        } catch (e) {
          console.error('Parse error:', e.message, data);
          res.status(500).json({ error: 'Failed to parse Anthropic response', details: data.slice(0, 200) });
        }
        resolve();
      });
    });

    request.on('error', (e) => {
      console.error('Request error:', e.message);
      res.status(500).json({ error: 'Network error calling Anthropic', details: e.message });
      resolve();
    });

    request.write(payload);
    request.end();
  });
};
