import {Quaternion} from '@babylonjs/core';
import type {Scene} from '@babylonjs/core';
import type {Node3DInstance} from '../node3d/instance/Node3DInstance';
import {GROUND_HEIGHT} from '../app/SceneManager';
export function placeStageOnGround(node:Node3DInstance,scene:Scene,forward=false){
    const box=node.boundingBoxMesh;
    box.rotationQuaternion=Quaternion.Identity();box.rotation.setAll(0);box.computeWorldMatrix(true);
    const position=box.absolutePosition.clone();
    if(forward&&scene.activeCamera){
        const camera=scene.activeCamera,direction=camera.getForwardRay().direction.clone();direction.y=0;
        if(direction.lengthSquared()<.001)direction.copyFromFloats(0,0,1);direction.normalize();
        box.rotationQuaternion=Quaternion.FromEulerAngles(0,Math.atan2(direction.x,direction.z),0);box.computeWorldMatrix(true);
        const ext=box.getBoundingInfo().boundingBox.extendSizeWorld;
        const target=camera.globalPosition.add(direction.scale(Math.max(ext.x,ext.z)*1.5+5));position.x=target.x;position.z=target.z;
    }
    position.y+=GROUND_HEIGHT-box.getBoundingInfo().boundingBox.minimumWorld.y;
    box.setAbsolutePosition(position);box.computeWorldMatrix(true);node.updatePosition();
}
