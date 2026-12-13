import {test} from 'node:test';
import assert from 'node:assert/strict';
import {writeFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
const require=createRequire(new URL('../../../hyppolite-publication-aya/package.json',import.meta.url));
const {chromium}=require('playwright');
const url=process.env.WAM_TEST_URL??'http://127.0.0.1:5190/';
test('shop stage: catalog, creation, rebuild, transform and disposal',{timeout:240000},async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.AYA_CHROME??'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 try{
  const page=await browser.newPage({viewport:{width:1100,height:700}});
  await page.addInitScript(()=>performance.setResourceTimingBufferSize(5000));
  await page.goto(url,{waitUntil:'domcontentloaded',timeout:120000});
  await page.getByRole('button',{name:'Continue as Guest'}).click();
  await page.locator('#wj-new-temp').click();
  const result=await page.evaluate(async()=>{
   let shop;
   const deadline=Date.now()+120000;
   while(!shop&&Date.now()<deadline){
    const sources=performance.getEntriesByType('resource').filter(e=>e.name.includes('/src/app/menu/ShopMenuSystem.ts'));
    for(const source of sources){try{
     const candidate=(await import(source.name)).ShopMenuSystem.getInstance();
     if(candidate.scene&&candidate.nodeManager){shop=candidate;break;}
    }catch{}}
    if(!shop)await new Promise(r=>setTimeout(r,250));
   }
   if(!shop)throw Error('Shop system did not initialize');
   const s=shop.scene.getScene();s.getEngine().maxFPS=5;shop.toggle();
   const menu=shop.menu;
   let category;const categoryDeadline=Date.now()+60000;
   while(!category&&Date.now()<categoryDeadline){category=menu.texture.getDescendants().find(c=>c.text==='Stages');if(!category)await new Promise(r=>setTimeout(r,200));}
   if(!category)throw Error('Missing Stages category');
   category.parent.onPointerUpObservable.notifyObservers({});
   let item;const itemDeadline=Date.now()+30000;
   while(!item&&Date.now()<itemDeadline){item=menu.texture.getDescendants().find(c=>c.text==='Festival · trois écrans');if(!item)await new Promise(r=>setTimeout(r,200));}
   if(!item)throw Error('Missing stage thumbnail');
   const manager=shop.nodeManager;
   const original=manager.addNode3d.bind(manager);let created;
   manager.addNode3d=async(...args)=>{created=await original(...args);return created;};
   try{
    item.parent.onPointerUpObservable.notifyObservers({});
    const end=Date.now()+30000;while(!created&&Date.now()<end)await new Promise(r=>setTimeout(r,100));
    if(!created)throw Error('Stage spawn did not finish');
    await new Promise(r=>setTimeout(r,300));
    const root=created.gui.root;
    const count=root.getChildMeshes().length;
    const floor=created.boundingBoxMesh.getBoundingInfo().boundingBox.minimumWorld.y;
    const initialBounds=root.getHierarchyBoundingVectors();
    created.updateBoundingBox();await new Promise(r=>setTimeout(r,500));
    created.updateBoundingBox();await new Promise(r=>setTimeout(r,500));
    const survived=!root.isDisposed()&&root.getChildMeshes().length===count;
    const rebuiltBounds=root.getHierarchyBoundingVectors();
    const preserved=rebuiltBounds.min.subtract(initialBounds.min).length()<.05;
    const mesh=root.getChildMeshes().find(m=>m.getTotalVertices()>0);
    mesh.computeWorldMatrix(true);const beforeX=mesh.absolutePosition.x;
    created.boundingBoxMesh.position.x+=4;created.boundingBoxMesh.computeWorldMatrix(true);mesh.computeWorldMatrix(true);
    const moved=Math.abs(mesh.absolutePosition.x-beforeX-4)<.05;
    const beforeSize=root.getHierarchyBoundingVectors();
    created.boundingBoxMesh.scaling.setAll(.5);created.boundingBoxMesh.computeWorldMatrix(true);created.updatePosition();
    const afterSize=root.getHierarchyBoundingVectors();
    const ratio=(afterSize.max.x-afterSize.min.x)/(beforeSize.max.x-beforeSize.min.x);
    const resized=Math.abs(ratio-.5)<.01;
    const center=afterSize.min.add(afterSize.max).scale(.5);
    const camera=s.activeCamera;camera.parent=null;camera.position.set(center.x,center.y+12,center.z-45);camera.setTarget(center);
    await s.whenReadyAsync();s.render();
    const capture=s.getEngine().getRenderingCanvas().toDataURL('image/png');
    await created.dispose();
    return {count,floor,survived,preserved,moved,resized,disposed:root.isDisposed(),capture};
   }finally{manager.addNode3d=original;}
  });
  const {capture,...metrics}=result;console.log('STAGE_RESULT',metrics);
  if(process.env.AYA_STAGE_CAPTURE)await writeFile(process.env.AYA_STAGE_CAPTURE,Buffer.from(capture.split(',')[1],'base64'));
  assert.ok(result.count>10&&result.count<150,'Static stage/band meshes must be merged');assert.ok(Math.abs(result.floor+1.5)<.05);
  assert.equal(result.survived,true);assert.equal(result.preserved,true);assert.equal(result.moved,true);assert.equal(result.resized,true);assert.equal(result.disposed,true);
 }finally{await browser.close();}
});
