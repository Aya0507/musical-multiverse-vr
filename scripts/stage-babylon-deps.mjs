import fs from 'node:fs';
import path from 'node:path';

/** Prebundle the linked library's Babylon entries together with the host barrel.
 * Mixing raw builders with optimized Mesh/Material classes breaks instanceof and static merging. */
export function stageBabylonDependencies(root){
    const dependencies=new Set(['@babylonjs/core']);
    function visit(folder){
        for(const entry of fs.readdirSync(folder,{withFileTypes:true})){
            const file=path.join(folder,entry.name);
            if(entry.isDirectory())visit(file);
            else if(entry.name.endsWith('.ts')){
                const text=fs.readFileSync(file,'utf8');
                for(const match of text.matchAll(/(?:from\s+|import\s*)['"](@babylonjs\/(?:core|gui)(?:\/[^'"]*)?)['"]/g))dependencies.add(match[1]);
            }
        }
    }
    visit(path.join(root,'node_modules/@aya/stage-kit/src'));
    return [...dependencies].sort();
}
