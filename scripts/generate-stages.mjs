import { readdir, readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
const folder = new URL('../public/assets/stages/', import.meta.url);
const entries = [];
for (const file of (await readdir(folder)).sort()) {
    if (!file.endsWith('.json') || file === 'index.json') continue;
    const id = file.slice(0, -5);
    if (!/^[a-z0-9_-]{1,80}$/.test(id)) throw new Error('Invalid stage filename: ' + file);
    const asset = JSON.parse(await readFile(new URL(file, folder), 'utf8'));
    if (asset.format !== 'wam-stage' || asset.version !== 1 || !asset.name || !asset.thumbnail) {
        throw new Error('Invalid stage asset: ' + file);
    }
    entries.push({ id, name: asset.name, source: `/assets/stages/${file}`, thumbnail: asset.thumbnail });
}
await writeFile(new URL('index.json', folder), JSON.stringify(entries, null, 2) + '\n');
console.log(`${entries.length} stages indexed in ${fileURLToPath(folder)}`);
