import { parseStageAsset } from '@aya/stage-kit';
import type { StageAsset } from '@aya/stage-kit';

export interface StageCatalogEntry { id: string; name: string; source: string; thumbnail: string; embedded?:StageAsset }
export function validateStageCatalog(value: unknown): StageCatalogEntry[] {
    if (!Array.isArray(value) || value.length > 100) throw new Error('Invalid stage catalog');
    const ids = new Set<string>();
    return value.map(entry => {
        if (!entry || !/^[a-z0-9_-]{1,80}$/.test(entry.id) || ids.has(entry.id) ||
            typeof entry.name !== 'string' || !entry.name.trim() ||
            entry.source !== `/assets/stages/${entry.id}.json` || typeof entry.thumbnail !== 'string') {
            throw new Error('Invalid stage catalog entry');
        }
        ids.add(entry.id);
        return { id: entry.id, name: entry.name, source: entry.source, thumbnail: entry.thumbnail };
    });
}

export const stageCatalog: StageCatalogEntry[] = await fetch('/assets/stages/index.json')
    .then(response => { if (!response.ok) throw new Error('Stage catalog unavailable'); return response.json(); })
    .then(validateStageCatalog).catch(error => { console.error('Stages:', error); return []; });

const loaded = new Map<string, Promise<StageAsset>>();
export function loadStage(id: string): Promise<StageAsset> {
    const entry = stageCatalog.find(item => item.id === id);
    if (!entry) return Promise.reject(new Error('Unknown stage: ' + id));
    if(entry.embedded)return Promise.resolve(structuredClone(entry.embedded));
    let promise = loaded.get(id);
    if (!promise) {
        promise = fetch(entry.source).then(async response => {
            if (!response.ok) throw new Error('Stage unavailable: ' + entry.name);
            return parseStageAsset(await response.text());
        }).catch(error => { loaded.delete(id); throw error; });
        loaded.set(id, promise);
    }
    return promise;
}

export function registerStageAsset(id:string,asset:StageAsset):StageCatalogEntry {
    if(!/^[a-z0-9_-]{1,80}$/.test(id))throw new Error('Identifiant de modèle invalide.');
    const entry={id,name:asset.name,source:'',thumbnail:asset.thumbnail,embedded:structuredClone(asset)};
    const index=stageCatalog.findIndex(item=>item.id===id);
    if(index>=0)stageCatalog[index]=entry;else stageCatalog.push(entry);
    loaded.delete(id);return entry;
}
