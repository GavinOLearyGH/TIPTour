import {cpSync,mkdirSync,readFileSync,rmSync,writeFileSync} from 'node:fs';
import {resolve,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('../',import.meta.url));
const engine='vendor/tipwars-engine-0.1.0';
const core='vendor/tipcore-0.7.0/golf-symbols/1.0.0';
const design='vendor/tipcore-design-1.1.0';
export const previewFiles=Object.freeze([
  "rotation/course.mjs","rotation/director.mjs",
  ...["rotation-model.mjs","activation.mjs", "app.mjs", "broadcast.css", "commentary.mjs", "director.mjs", "drills.mjs", "facilities.mjs", "index.html", "model.mjs", "news.mjs", "play.html", "play.mjs", "precision.mjs", "storage.mjs", "stories.mjs", "style.css", "training.css", "training.html", "training.mjs", "validate-news.mjs", "world.mjs"].map(f=>"press-room/"+f),
  ...["activation.mjs", "app.mjs", "broadcast.css", "commentary.mjs", "director.mjs", "drills.mjs", "facilities.mjs", "index.html", "model.mjs", "play.html", "play.mjs", "precision.mjs", "storage.mjs", "stories.mjs", "style.css", "training.css", "training.html", "training.mjs", "world.mjs"].map(f=>"practice-standard/"+f),
  ...["activation.mjs", "app.mjs", "broadcast.css", "commentary.mjs", "director.mjs", "drills.mjs", "facilities.mjs", "index.html", "model.mjs", "play.html", "play.mjs", "precision.mjs", "storage.mjs", "stories.mjs", "style.css", "training.css", "training.html", "training.mjs", "world.mjs"].map(f=>"career-director/"+f),
  ...["activation.mjs", "app.mjs", "broadcast.css", "commentary.mjs", "director.mjs", "drills.mjs", "facilities.mjs", "index.html", "insights.mjs", "model.mjs", "play.html", "play.mjs", "precision.mjs", "storage.mjs", "style.css", "training.css", "training.html", "training.mjs", "world.mjs"].map(f=>"player-journey/"+f),
  ...["activation.mjs", "app.mjs", "broadcast.css", "commentary.mjs", "director.mjs", "drills.mjs", "facilities.mjs", "index.html", "model.mjs", "play.html", "play.mjs", "precision.mjs", "storage.mjs", "style.css", "training-director.mjs", "training.css", "training.html", "training.mjs", "world.mjs"].map(f=>"training-ground/"+f),
  ...["index.html","style.css","app.mjs","model.mjs","storage.mjs","life.mjs","career-director.mjs","commentary.mjs","director.mjs","world.mjs","broadcast.css","play.html","play.mjs","training.html","training.mjs","training.css","precision.mjs","facilities.mjs","activation.mjs"].map(f=>"golfer-life/"+f),
  ...["index.html","style.css","app.mjs","model.mjs","storage.mjs","director.mjs","world.mjs","scoring.mjs","journal.mjs","broadcast.css","play.html","play.mjs","training.html","training.mjs","training.css","precision.mjs","facilities.mjs","activation.mjs"].map(f=>"career-ladder/"+f),
  ...["index.html","style.css","app.mjs","model.mjs","storage.mjs","director.mjs","world.mjs","scoring.mjs","journal.mjs","broadcast.css","play.html","play.mjs","training.html","training.mjs","training.css","precision.mjs","facilities.mjs","activation.mjs"].map(f=>"sweet-spot/"+f),
  ...["index.html","style.css","app.mjs","model.mjs","storage.mjs","director.mjs","world.mjs","scoring.mjs","journal.mjs","broadcast.css","play.html","play.mjs","training.html","training.mjs","training.css"].map(f=>"season-rhythm/"+f),
  ...["index.html","style.css","app.mjs","model.mjs","storage.mjs","director.mjs","broadcast.css","play.html","play.mjs","training.html","training.mjs","training.css"].map(f=>"tournament-director/"+f),
  ...["index.html","style.css","app.mjs","model.mjs","storage.mjs","world.mjs","course.mjs","director.mjs","journal.mjs","scene.mjs","play.html","play.mjs","training.html","training.mjs","training.css"].map(f=>"collection/"+f),
  ...["index.html","style.css","app.mjs","model.mjs","storage.mjs","world.mjs","course.mjs","director.mjs","journal.mjs","scene.mjs","play.html","play.mjs","training.html","training.mjs","training.css"].map(f=>"regional/"+f),
  ...["index.html","style.css","app.mjs","model.mjs","storage.mjs","facilities.mjs","director.mjs","play.html","play.mjs","training.html","training.mjs","training.css"].map(f=>"broadcast/"+f),
  ...["index.html","style.css","app.mjs","model.mjs","storage.mjs","facilities.mjs","director.mjs","play.html","play.mjs","training.html","training.mjs","training.css"].map(f=>"balance/"+f),
  ...["index.html","style.css","app.mjs","model.mjs","storage.mjs","facilities.mjs","play.html","play.mjs","training.html","training.mjs","training.css"].map(f=>"development/"+f),
  ...['index.html','style.css','app.mjs','model.mjs','storage.mjs','rhythm.mjs','world.mjs','round.mjs','play.html','play.mjs'].map(f=>'connection/'+f),
  ...['index.html','style.css','app.mjs','round.mjs','scene.mjs','course.mjs'].map(f=>'ropes/'+f),
  ...['index.html','style.css','app.mjs','model.mjs','scene.mjs','course.mjs'].map(f=>'rhythm/'+f),
  ...['index.html','style.css','app.mjs','model.mjs','scene.mjs'].map(f=>'timing/'+f),
  ...['index.html','style.css','app.mjs','course.mjs','physics.mjs','scene.mjs'].map(f=>'playground/'+f),
  ...['index.html','style.css','app.mjs','model.mjs','storage.mjs','rhythm.mjs'].map(f=>'golfer/'+f),
  ...['index.html','style.css','app.mjs','model.mjs','calendar.mjs','round.mjs','storage.mjs','controls.mjs'].map(f=>'career/'+f),
  ...['index.html','style.css','app.mjs','camera.mjs','putting.mjs','scene.mjs'].map(f=>'moment/'+f),
  ...['index.html','style.css','app.mjs','camera.mjs','presentation.mjs','scene.mjs'].map(f=>'theatre/'+f),
  ...['index.html','style.css','app.mjs','controls.mjs','scene.mjs'].map(f=>'arena/'+f),
  ...['index.html','style.css','app.mjs','shots.mjs','engine.mjs','commentary.mjs','map.mjs','feedback.mjs'].map(f=>'impact/'+f),
  ...['index.html','style.css','app.mjs','course.mjs','shots.mjs','engine.mjs','map.mjs'].map(f=>'tournament/'+f),
  ...['index.html','lab.css','app.mjs','course.mjs','engine.mjs','map.mjs'].map(f=>'lab/'+f),
  'index.html','assets/first-tee.webp',...['app.mjs','first-tee.mjs','career.mjs','career-storage.mjs','tour-calendar.mjs','tour-simulation.mjs','identity.mjs','engine.mjs','styles.css'].map(f=>'src/'+f),
  ...JSON.parse(readFileSync(resolve(root,engine,'PIN.json'))).files.filter(f=>f.role==='simulation').map(f=>engine+'/'+f.path),
  ...['catalog.mjs','index.mjs','vectors.mjs','symbols.css'].map(f=>core+'/'+f),
  ...JSON.parse(readFileSync(resolve(root,design,'PIN.json'))).files.map(f=>design+'/'+f.path)
]);
export function buildPreview(destination=resolve(root,'dist')){
  const target=resolve(destination);
  // Only remove TIPTour's own generated output (tests use newly created temp directories).
  if(target===root||root.startsWith(target+'/'))throw Error('Invalid preview output');
  mkdirSync(target,{recursive:true});
  for(const path of previewFiles){const dest=resolve(target,path);mkdirSync(dirname(dest),{recursive:true});cpSync(resolve(root,path),dest);}
  writeFileSync(resolve(target,'.nojekyll'),'');
  return target;
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const dest=resolve(root,'dist');rmSync(dest,{recursive:true,force:true});buildPreview(dest);
  console.log('Built TIPTour preview from '+previewFiles.length+' allowlisted files.');
}
