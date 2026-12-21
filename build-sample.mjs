// Copies sample-class.json into src/sample.js so the page needs no fetch.
import fs from 'node:fs';
const j = fs.readFileSync(new URL('./sample-class.json', import.meta.url), 'utf8');
fs.writeFileSync(new URL('./sample.js', import.meta.url), '// Generated from sample-class.json. Made-up data, no real students.\nexport default ' + j.trim() + ';\n');
