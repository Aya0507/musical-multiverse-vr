import {Quaternion,Vector3} from '@babylonjs/core';
import {parseStageAsset,validateStageAsset,validateStageWorld} from '@aya/stage-kit';
import type {StageAsset,StageWorldDocument} from '@aya/stage-kit';
import {createLocalStore} from '@aya/stage-kit/storage';
import {Node3dManager} from '../app/node3d/Node3dManager';
import {registerStageAsset} from './stageCatalog';
import {placeStageOnGround} from './placeStage';
import {SceneManager} from '../app/SceneManager';
import {verifyStageImages} from './verifyStageImages';
export const stageWorldStore=createLocalStore('aya-wam-saved-decors',validateStageWorld);
export async function captureStageWorld(name='Mon concert'):Promise<StageWorldDocument>{
    const models=[];
    for(const [,node] of Node3dManager.getInstance().getRegistry().nodes.entries()){
        if(!node.factory.tags.includes('stage')||node.isDisposed)continue;
        const asset=validateStageAsset(await node.getState('stageAsset'));
        const box=node.boundingBoxMesh;box.computeWorldMatrix(true);
        models.push({asset,position:box.position.asArray(),rotation:(box.rotationQuaternion??Quaternion.Identity()).asArray(),scale:box.scaling.x});
    }
    return validateStageWorld({format:'aya-wam-world',version:1,name,models});
}
async function addAsset(asset:StageAsset){
    const id='local-'+crypto.randomUUID();registerStageAsset(id,asset);
    const node=await Node3dManager.getInstance().addNode3d('stage:'+id,Vector3.Zero());
    if(!node)throw new Error('Création du décor impossible.');
    await node.setState('stageAsset',JSON.parse(JSON.stringify(asset)));return node;
}
export async function importStageModel(text:string){
    const asset=parseStageAsset(text);await verifyStageImages(asset);const node=await addAsset(asset);
    placeStageOnGround(node,SceneManager.getInstance().getScene(),true);return node;
}
/** Prepare all new models before removing the old decors; music nodes are never removed. */
export async function restoreStageWorld(value:StageWorldDocument){
    const world=validateStageWorld(value),manager=Node3dManager.getInstance(),registry=manager.getRegistry().nodes;
    const previous=[...registry.entries()].filter(([,n])=>n.factory.tags.includes('stage'));
    for(const entry of world.models)await verifyStageImages(entry.asset);
    const created=[];
    try{
        for(const entry of world.models){
            const node=await addAsset(entry.asset);created.push(node);
            const box=node.boundingBoxMesh;box.position.fromArray(entry.position);box.rotationQuaternion=Quaternion.FromArray(entry.rotation);box.scaling.setAll(entry.scale);box.computeWorldMatrix(true);node.updatePosition();
        }
    }catch(error){
        for(const node of created){const id=registry.getId(node);if(id)await registry.remove(id);}
        throw error;
    }
    for(const [id] of previous)await registry.remove(id);
    return created;
}
