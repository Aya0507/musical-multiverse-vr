import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {createRequire} from 'node:module';
const require=createRequire(new URL('../../../hyppolite-publication-aya/package.json',import.meta.url));
const {chromium,expect}=require('@playwright/test');
const url=process.env.WAM_TEST_URL??'http://127.0.0.1:5190/';
const output=new URL('./results/',import.meta.url);

async function enter(page){
 await page.goto(url,{waitUntil:'domcontentloaded',timeout:120000});
 await page.getByRole('button',{name:'Continue as Guest'}).click();await page.locator('#wj-new-temp').click();
 await page.evaluate(async()=>{
  const until=Date.now()+150000;
  while(Date.now()<until){
  for(const r of performance.getEntriesByType('resource').filter(e=>e.name.includes('/src/app/menu/ShopMenuSystem.ts'))){try{
   const shop=(await import(r.name)).ShopMenuSystem.getInstance();if(shop.scene&&shop.nodeManager){globalThis.ayaTestShop=shop;shop.scene.getScene().getEngine().maxFPS=5;return true;}
  }catch{}}
   await new Promise(resolve=>setTimeout(resolve,200));
  }
  throw new Error('Shop system did not initialize');
 });
 await page.locator('#aya-stage-panel').waitFor({timeout:60000}).catch(async error=>{console.log('APP_DIAGNOSTIC',await page.evaluate(()=>({body:document.body.innerText.slice(0,800),scripts:performance.getEntriesByType('resource').filter(e=>e.name.includes('attachStage')||e.name.includes('stagePersistence')).map(e=>e.name)})));throw error;});
 await page.locator('#aya-stage-panel summary').click();
}
async function capture(page){
 return page.evaluate(async()=>{
  const resource=performance.getEntriesByType('resource').find(e=>e.name.includes('/src/stages/stagePersistence.ts'));
  return (await import(resource.name)).captureStageWorld('Concert de recette');
 });
}

test('import réel, pose, sauvegarde locale et restauration dans une nouvelle session WAM',{timeout:360000},async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.AYA_CHROME??'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 try{
  const context=await browser.newContext({viewport:{width:1360,height:850}});let page=await context.newPage();
  const errors=[];
  const observe=()=>{page.on('pageerror',e=>errors.push(e.message));page.on('dialog',d=>d.accept());page.on('console',m=>{if(m.type()==='error'&&!m.text().includes('WebSocket'))console.log('WAM_CONSOLE',m.text().slice(0,1000));});};observe();
  await page.addInitScript(()=>performance.setResourceTimingBufferSize(5000));await enter(page);
  const fixture=process.env.AYA_WAM_FIXTURE??new URL('../../public/assets/stages/arena.json',import.meta.url);
  const asset=JSON.parse(await readFile(fixture,'utf8'));
  await page.locator('#aya-world-file').setInputFiles({name:'orbit.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(asset))});
  await expect(page.locator('#aya-world-status')).toContainText('Modèle importé',{timeout:60000});
  let world=await capture(page);assert.equal(world.models.length,1);assert.deepEqual(world.models[0].asset,asset);
  const initial=await page.evaluate(async()=>{
   const manager=globalThis.ayaTestShop.nodeManager;
   const node=[...manager.getRegistry().nodes.entries()].map(([,n])=>n).find(n=>n.factory.tags.includes('stage'));
   const box=node.boundingBoxMesh;box.computeWorldMatrix(true);const floor=box.getBoundingInfo().boundingBox.minimumWorld.y;
   box.position.x+=3;box.position.z+=2;box.scaling.setAll(.65);box.rotationQuaternion.set(0,Math.sin(.35),0,Math.cos(.35));box.computeWorldMatrix(true);node.updatePosition();
   const music=await manager.addNode3d('oscillator',box.position.clone().set(0,2,0));
   globalThis.ayaMusicId=manager.getRegistry().nodes.getId(music);
   return {floor,stageKeys:node.node.getStateKeys()};
  });
  assert.ok(Math.abs(initial.floor+1.5)<.05);assert.ok(initial.stageKeys.includes('stageAsset'));
  world=await capture(page);assert.equal(world.models[0].scale,.65);
  await page.locator('#aya-world-name').fill('Concert de recette');await page.locator('#aya-world-save').click();
  await expect(page.locator('#aya-world-status')).toContainText('enregistrés localement');
  const pending=page.waitForEvent('download');await page.locator('#aya-world-export').click();const download=await pending;
  await mkdir(output,{recursive:true});await download.saveAs(fileURLToPath(new URL('wam-world.json',output)));
  await page.locator('#aya-world-restore').click();await expect(page.locator('#aya-world-status')).toContainText('restaurés',{timeout:60000});
  assert.deepEqual(await capture(page),world);
  assert.equal(await page.evaluate(()=>!!globalThis.ayaTestShop.nodeManager.getRegistry().nodes.getNow(globalThis.ayaMusicId)),true);
  const invalid=structuredClone(world);
  if(invalid.models[0].asset.content.textures?.length)invalid.models[0].asset.content.textures[0].dataUrl='data:image/png;base64,aGVsbG8=';
  else invalid.models[0].asset.content.textures=[{id:'bad',name:'image corrompue',dataUrl:'data:image/png;base64,aGVsbG8=',width:8,height:8}];
  await page.locator('#aya-world-file').setInputFiles({name:'invalide.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(invalid))});
  await expect(page.locator('#aya-world-status')).toContainText('illisible');assert.deepEqual(await capture(page),world);
  await page.close();page=await context.newPage();observe();await page.addInitScript(()=>performance.setResourceTimingBufferSize(5000));await enter(page);
  await expect(page.locator('#aya-world-list option')).toContainText('Concert de recette');
  assert.equal((await capture(page)).models.length,0);
  await page.locator('#aya-world-restore').click();await expect(page.locator('#aya-world-status')).toContainText('restaurés',{timeout:60000});
  assert.deepEqual(await capture(page),world);
  const image=await page.evaluate(async()=>{
   const scene=globalThis.ayaTestShop.scene.getScene();const node=[...globalThis.ayaTestShop.nodeManager.getRegistry().nodes.entries()][0][1];
   const bounds=node.gui.root.getHierarchyBoundingVectors(),center=bounds.min.add(bounds.max).scale(.5),camera=scene.activeCamera;
   camera.parent=null;camera.position.set(center.x,center.y+12,center.z-42);camera.setTarget(center);
   // A clean capture only: hide the hover box and close the hand menu in this test session.
   node.boundingBoxMesh.isVisible=false;
   const hand=performance.getEntriesByType('resource').find(e=>e.name.includes('/src/app/menu/HandMenuSystem.ts'));
   if(hand)(await import(hand.name)).HandMenuSystem.getInstance().menu.hide();
   await scene.whenReadyAsync();scene.render();return scene.getEngine().getRenderingCanvas().toDataURL('image/png');
  });
  if(process.env.AYA_STAGE_CAPTURE)await writeFile(process.env.AYA_STAGE_CAPTURE,Buffer.from(image.split(',')[1],'base64'));
  assert.deepEqual(errors,[]);console.log('PERSISTENCE_RESULT',{models:world.models.length,localRestore:true,newTemporarySession:true,musicPreserved:true,corruptionRejected:true,textures:asset.content.textures?.length??0});
 }finally{await browser.close();}
});
