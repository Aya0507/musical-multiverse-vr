import {captureStageWorld,restoreStageWorld,importStageModel,stageWorldStore} from './stagePersistence';
import {parseStageWorld,MAX_WORLD_BYTES} from '@aya/stage-kit';

/** Desktop controls for explicit local backups; temporary session semantics stay unchanged. */
export function attachStagePanel(){
    document.getElementById('aya-stage-panel')?.remove();
    const panel=document.createElement('details');panel.id='aya-stage-panel';
    panel.style.cssText='position:fixed;top:66px;right:14px;z-index:1500;width:275px;max-height:75vh;overflow:auto;background:#111b2beF;border:1px solid #53697f;border-radius:12px;padding:12px;color:#e8f4ff;font:13px system-ui;pointer-events:auto;box-shadow:0 12px 40px #0005';
    panel.innerHTML=`<summary style="cursor:pointer;font-weight:650">✦ Mes décors · sauvegardes locales</summary><p style="font-size:11px;color:#a8bed2">Conservez les modèles, textures et positions sur cet ordinateur, même après la fin d’une session temporaire.</p><label>Nom <input id="aya-world-name" value="Mon concert" maxlength="100"></label><button id="aya-world-save">Enregistrer les décors</button><label>Sauvegarde <select id="aya-world-list"></select></label><button id="aya-world-restore">Restaurer les décors</button><button id="aya-world-export">Exporter la sauvegarde JSON</button><label style="display:block;margin-top:12px">Importer un modèle / une sauvegarde<input id="aya-world-file" type="file" accept=".json,application/json"></label><p id="aya-world-status" role="status" style="font-size:11px;line-height:1.5;color:#a8d7ba"></p>`;
    for(const el of panel.querySelectorAll<HTMLElement>('button,input,select'))el.style.cssText='display:block;width:100%;margin:7px 0;padding:8px;background:#23384b;color:#eff8ff;border:1px solid #446075;border-radius:5px;font:inherit;box-sizing:border-box';
    document.body.append(panel);const abort=new AbortController();
    for(const event of ['keydown','keyup','pointerdown','pointerup','pointermove','wheel'])panel.addEventListener(event,e=>e.stopPropagation(),{signal:abort.signal});
    const dispose=()=>{abort.abort();panel.remove();};
    window.addEventListener('hashchange',()=>{if(!location.hash.startsWith('#app'))dispose();},{signal:abort.signal});
    const find=<T extends HTMLElement>(id:string)=>panel.querySelector<T>('#'+id)!;
    const status=(text:string)=>{find('aya-world-status').textContent=text;};
    const run=(task:()=>Promise<void>)=>{
        panel.querySelectorAll<HTMLButtonElement>('button').forEach(b=>b.disabled=true);status('Chargement…');
        void task().catch(error=>status(error instanceof Error?error.message:String(error))).finally(()=>panel.querySelectorAll<HTMLButtonElement>('button').forEach(b=>b.disabled=false));
    };
    async function refresh(selected?:string){
        const select=find<HTMLSelectElement>('aya-world-list');select.replaceChildren(...(await stageWorldStore.list()).map(r=>new Option(r.value.name,r.key)));
        if(selected)select.value=selected;
    }
    const confirmRestore=()=>window.confirm('Remplacer les décors actuels par cette sauvegarde ? Les instruments et connexions musicales restent en place.');
    find('aya-world-save').addEventListener('click',()=>run(async()=>{
        const world=await captureStageWorld(find<HTMLInputElement>('aya-world-name').value);
        await stageWorldStore.put(world.name,world);await refresh(world.name);status(world.models.length+' modèle(s) et leurs textures enregistrés localement.');
    }),{signal:abort.signal});
    find('aya-world-restore').addEventListener('click',()=>{if(!confirmRestore())return;run(async()=>{
        const world=await stageWorldStore.get(find<HTMLSelectElement>('aya-world-list').value);if(!world)throw new Error('Choisissez une sauvegarde.');
        await restoreStageWorld(world);status(world.models.length+' modèle(s) restaurés avec leurs positions, rotations et tailles.');
    });},{signal:abort.signal});
    find('aya-world-export').addEventListener('click',()=>run(async()=>{
        const world=await captureStageWorld(find<HTMLInputElement>('aya-world-name').value);
        const url=URL.createObjectURL(new Blob([JSON.stringify(world,null,2)],{type:'application/json'}));
        const anchor=document.createElement('a');anchor.href=url;anchor.download='aya-wam-world.json';anchor.click();setTimeout(()=>URL.revokeObjectURL(url),1000);status('Sauvegarde autonome exportée.');
    }),{signal:abort.signal});
    find('aya-world-file').addEventListener('change',()=>run(async()=>{
        const input=find<HTMLInputElement>('aya-world-file'),file=input.files?.[0];if(!file)return;
        try{
            if(file.size>MAX_WORLD_BYTES)throw new Error('Fichier trop volumineux (20 Mo maximum).');
            const text=await file.text();
            if((JSON.parse(text) as {format?:string}).format==='aya-wam-world'){
                const world=parseStageWorld(text);if(!confirmRestore()){status('Import annulé.');return;}await restoreStageWorld(world);status('Décors de la sauvegarde restaurés.');
            }else{await importStageModel(text);status('Modèle importé et posé sur le sol, devant vous.');}
        }finally{input.value='';}
    }),{signal:abort.signal});
    void refresh().catch(error=>status(String(error)));
    return dispose;
}
