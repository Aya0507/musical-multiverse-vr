import type {StageAsset} from '@aya/stage-kit';
/** Validate embedded image bytes before replacing any existing world model. */
export async function verifyStageImages(asset:StageAsset){
    for(const texture of asset.content.textures??[]){
        await new Promise<void>((resolve,reject)=>{
            const image=new Image(),timer=setTimeout(()=>{image.src='';reject(new Error('Texture trop longue à décoder.'));},8000);
            image.onload=()=>{clearTimeout(timer);if(image.naturalWidth!==texture.width||image.naturalHeight!==texture.height)reject(new Error('Dimensions de texture incohérentes.'));else resolve();};
            image.onerror=()=>{clearTimeout(timer);reject(new Error('Texture embarquée illisible.'));};image.src=texture.dataUrl;
        });
    }
}
