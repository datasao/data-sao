const { readFile } = require('node:fs/promises');
const { join } = require('node:path');

const types = new Map([
  ['worker.js', 'application/javascript'],
  ['rawconvert-core.js', 'application/javascript'],
  ['rawconvert-core.wasm', 'application/wasm'],
]);

module.exports = async function handler(req, res) {
  const asset = req.query.asset;
  const type = types.get(asset);
  if (!type) return res.status(404).end();
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    return res.setHeader('Allow', 'GET, HEAD').status(405).end();
  }
  const bytes = await readFile(join(process.cwd(), 'node_modules', 'rawconvert-wasm', 'dist', asset));
  res.setHeader('Content-Type', type);
  res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
  res.setHeader('Content-Length', bytes.length);
  return res.status(200).end(req.method === 'HEAD' ? undefined : bytes);
};
