import { renderStageAsset } from '@aya/stage-kit';
import type { AbstractMesh } from '@babylonjs/core';
import type { Node3D, Node3DFactory, Node3DGUI } from '../node3d/Node3D';
import { loadStage, type StageCatalogEntry } from './stageCatalog';

interface StageGUI extends Node3DGUI { stage: ReturnType<typeof renderStageAsset>; hitbox: AbstractMesh }

/** A static stage using the existing Node3D mouse/VR handles and network transform. */
export function createStageFactory(entry: StageCatalogEntry): Node3DFactory<StageGUI, Node3D> {
    return {
        label: entry.name,
        description: 'Concert stage · drag, rotate and resize with the existing object handles.',
        tags: ['stage', 'decor'],
        async createGUI(context) {
            const stage = renderStageAsset(context.scene, await loadStage(entry.id));
            const bounds=stage.root.getHierarchyBoundingVectors();
            const size=bounds.max.subtract(bounds.min);
            const hitbox=context.babylon.MeshBuilder.CreateBox('stage-manipulation-bounds',{
                width:size.x,height:size.y,depth:size.z,
            },context.scene);
            hitbox.parent=stage.root;
            hitbox.position.copyFrom(bounds.min.add(bounds.max).scale(.5));
            hitbox.isVisible=false;hitbox.isPickable=false;
            return {
                // Node3DInstance multiplies worldSize by 0.2: preserve authored meters.
                worldSize: 5, root: stage.root, stage, hitbox,
                async dispose() { stage.dispose(); },
            };
        },
        async create(context, gui) {
            context.addToBoundingBox(gui.hitbox);
            return {
                async setState() {}, async getState() {}, getStateKeys() { return []; }, async dispose() {},
            };
        },
    };
}
