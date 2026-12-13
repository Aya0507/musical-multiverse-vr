import {renderStageAsset,validateStageAsset,serializeStageAsset} from '@aya/stage-kit';
import type {StageAsset} from '@aya/stage-kit';
import type {AbstractMesh} from '@babylonjs/core';
import type {Node3D,Node3DFactory,Node3DGUI} from '../node3d/Node3D';
import type {Node3DGUIContext} from '../node3d/Node3DGUIContext';
import {loadStage,type StageCatalogEntry} from './stageCatalog';

interface StageGUI extends Node3DGUI {
    asset?:StageAsset;
    hitbox:AbstractMesh;
    replace(asset:StageAsset):{previous:AbstractMesh;next:AbstractMesh};
}
function createGUI(context:Node3DGUIContext,initial:StageAsset|undefined):StageGUI {
    const root=new context.babylon.TransformNode('concert-model-root',context.scene);
    let stage:ReturnType<typeof renderStageAsset>|undefined,disposed=false;
    function construct(asset:StageAsset|undefined){
        const model=asset?renderStageAsset(context.scene,asset):undefined;
        const bounds=model?.root.getHierarchyBoundingVectors();
        const size=bounds?bounds.max.subtract(bounds.min):new context.babylon.Vector3(.2,.2,.2);
        const box=context.babylon.MeshBuilder.CreateBox('stage-manipulation-bounds',{width:Math.max(size.x,.05),height:Math.max(size.y,.05),depth:Math.max(size.z,.05)},context.scene);
        box.parent=root;box.isVisible=false;box.isPickable=false;
        if(bounds)box.position.copyFrom(bounds.min.add(bounds.max).scale(.5));
        if(model)model.root.parent=root;
        return {model,box};
    }
    const first=construct(initial);stage=first.model;
    const gui:StageGUI={root,worldSize:5,asset:initial,hitbox:first.box,
        replace(value){
            const asset=validateStageAsset(value),next=construct(asset),previous=gui.hitbox;
            stage?.dispose();stage=next.model;gui.asset=asset;gui.hitbox=next.box;
            return {previous,next:next.box};
        },
        async dispose(){if(disposed)return;disposed=true;stage?.dispose();root.dispose();},
    };
    return gui;
}
/** Payload is part of the node state; snapshots do not depend on a mutable catalog file. */
export function createStageFactory(entry:StageCatalogEntry):Node3DFactory<StageGUI,Node3D> {
    return {
        label:entry.name,description:'Décor de concert · position, rotation et taille avec les poignées existantes.',tags:['stage','decor'],
        async createGUI(context){
            const asset=entry.source||entry.embedded?await loadStage(entry.id):undefined;
            return createGUI(context,asset);
        },
        async create(context,gui){
            context.addToBoundingBox(gui.hitbox);
            return {
                async getState(key){if(key==='stageAsset'&&gui.asset)return JSON.parse(serializeStageAsset(gui.asset));},
                getStateKeys(){return ['stageAsset'];},
                async setState(key,value){
                    if(key!=='stageAsset')return;
                    const asset=validateStageAsset(value);
                    if(gui.asset&&serializeStageAsset(asset)===serializeStageAsset(gui.asset))return;
                    const boxes=gui.replace(asset);
                    context.addToBoundingBox(boxes.next);context.removeFromBoundingBox(boxes.previous);boxes.previous.dispose();
                },
                async dispose(){},
            };
        },
    };
}
