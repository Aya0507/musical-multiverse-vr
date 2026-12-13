import { readdir, readFile, writeFile, access } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
const folder = new URL('../public/assets/stages/', import.meta.url);
const entries = [];
for (const file of (await readdir(folder)).sort()) {
    if (!file.endsWith('.json') || file === 'index.json') continue;
    const id = file.slice(0, -5);
    if (!/^[a-z0-9_-]{1,80}$/.test(id)) throw new Error('Invalid stage filename: ' + file);
    const asset = JSON.parse(await readFile(new URL(file, folder), 'utf8'));
    if (asset.format !== 'wam-stage' || ![1,2].includes(asset.version) || !asset.name || !asset.thumbnail) {
        throw new Error('Invalid stage asset: ' + file);
    }
    const hasImage=await access(new URL(id+'.png',folder)).then(()=>true,()=>false);
    entries.push({ id, name: asset.name, source: `/assets/stages/${file}`, thumbnail: hasImage?`/assets/stages/${id}.png`:asset.thumbnail });
}
await writeFile(new URL('index.json', folder), JSON.stringify(entries, null, 2) + '\n');
console.log(`${entries.length} stages indexed in ${fileURLToPath(folder)}`);
