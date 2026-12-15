const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const DEFAULT_FILE = path.join(__dirname, '..', 'content.default.json');
const defaultContent = () => JSON.parse(fs.readFileSync(DEFAULT_FILE, 'utf8'));
const tempDir = () => fs.mkdtempSync(path.join(os.tmpdir(), 'tarkeeb-'));

module.exports = { DEFAULT_FILE, defaultContent, tempDir };
