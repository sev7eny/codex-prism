/* Windows lifecycle for the Codex Prism port, 2026-12-02. GPL-3.0-only. */
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const os = require('node:os');
const {execFileSync} = require('node:child_process');

const id = 'codex-prism', marketName = 'codex-prism-local', pluginId = id + '@' + marketName;
const store = path.join(process.env.LOCALAPPDATA, 'Codex Prism Plugin');
const market = path.join(store,'marketplace'), catalog = path.join(market,'.agents','plugins','marketplace.json');
const stateFile = path.join(store,'installation.json'), inventoryName = 'release-files.json';
const programs = path.join(process.env.APPDATA,'Microsoft','Windows','Start Menu','Programs','Codex Prism Plugin');
const shell = path.join(process.env.SystemRoot,'System32','WindowsPowerShell','v1.0','powershell.exe');
const appQuery = "$p=Get-AppxPackage -Name 'OpenAI.Codex' | Select-Object -First 1; if (!$p) { throw 'Install Codex Desktop for Windows first.' }; ";
const options = {encoding:'utf8',windowsHide:true};
const literal = value => "'" + value.replaceAll("'","''") + "'";
const same = (left,right) => path.resolve(left.replace(/^\\\\\?\\/,'')).toLowerCase() === path.resolve(right.replace(/^\\\\\?\\/,'')).toLowerCase();
const json = file => JSON.parse(fs.readFileSync(file,'utf8').replace(/^\uFEFF/,''));
const digest = data => crypto.createHash('sha256').update(data).digest('hex');
const inRoot = (dir, file) => {
  const abs=path.resolve(dir,file), rel=path.relative(dir,abs);
  if (!rel || rel.startsWith('..') || path.isAbsolute(rel) || rel.includes(':')) throw Error('Unexpected package path: '+file);
  return abs;
};
function ps(script,env={}) {
  return execFileSync(shell,['-NoLogo','-NoProfile','-NonInteractive','-Command',
    "$ErrorActionPreference='Stop';[Console]::OutputEncoding=[Text.UTF8Encoding]::new($false);"+script],
    {...options,env:{...process.env,...env}}).trim();
}
function official() {
  const resources=path.join(ps(appQuery+'$p.InstallLocation'),'app','resources');
  const exe=path.join(resources,'codex.exe');
  return (...args) => JSON.parse(execFileSync(exe,['plugin',...args,'--json'],{...options,cwd:os.homedir()}));
}
function atom(file,data) {
  fs.mkdirSync(path.dirname(file),{recursive:true});
  const tmp=file+'.'+crypto.randomUUID()+'.tmp';
  try { fs.writeFileSync(tmp,data,{flag:'wx'}); fs.renameSync(tmp,file); }
  finally { if(fs.existsSync(tmp)) fs.unlinkSync(tmp); }
}
function equalsFile(file,hash) {
  return fs.existsSync(file) && fs.lstatSync(file).isFile() && digest(fs.readFileSync(file))===hash;
}
function inventory(dir) {
  const files=json(path.join(dir,inventoryName));
  if (!files['plugin.json'] || !files['launcher.cjs'] || !files['windows.cjs']) throw Error('Incomplete Prism package.');
  for (const [rel,hash] of Object.entries(files)) {
    if (!/^[0-9a-f]{64}$/.test(hash) || !equalsFile(inRoot(dir,rel),hash)) throw Error('Package file changed or missing: '+rel);
  }
  return files;
}
function empty(dir) {
  if(fs.existsSync(dir) && fs.lstatSync(dir).isDirectory() && fs.readdirSync(dir).length===0) fs.rmdirSync(dir);
}
function trimRelease(dir,files) {
  const dirs=new Set();
  for (const [rel,hash] of Object.entries(files)) {
    const file=inRoot(dir,rel);
    if(equalsFile(file,hash)) fs.unlinkSync(file);
    for(let p=path.dirname(file);!same(p,dir);p=path.dirname(p)) dirs.add(p);
  }
  for(const item of [...dirs].sort((a,b)=>b.length-a.length)) empty(item);
  empty(dir);
}
function localSource(cli) {
  return cli('marketplace','list').marketplaces.find(entry=>entry.name===marketName);
}
function entry(cli) {
  return cli('list','--marketplace',marketName).installed.find(p=>p.pluginId===pluginId);
}
function shortcutInfo(dir) {
  const script=path.join(dir,'windows.cjs');
  return [['Codex Prism 插件版','open'],['移除 Codex Prism 插件','remove']].map(([name,action])=>{
    const command=appQuery+"$node=Join-Path $p.InstallLocation 'app\\resources\\cua_node\\bin\\node.exe'; & $node "+literal(script)+' '+action+'; exit $LASTEXITCODE';
    return {file:path.join(programs,name+'.lnk'),args:'-NoLogo -NoProfile -NonInteractive -WindowStyle Hidden -Command "'+command+'"'};
  });
}
function shortcuts(nextDir,oldDir,mode) {
  const next=shortcutInfo(nextDir), old=oldDir?shortcutInfo(oldDir):[];
  const script = [
    "$links=ConvertFrom-Json -InputObject $env:PRISM_LINKS; $ws=New-Object -ComObject WScript.Shell",
    "foreach($link in $links) {",
    "  $exists=Test-Path -LiteralPath $link.file; $current=$ws.CreateShortcut($link.file)",
    "  $our=$exists -and ($current.TargetPath -eq $env:PRISM_SHELL) -and (($current.Arguments -ceq $link.args) -or ($link.old -and $current.Arguments -ceq $link.old))",
    "  if($exists -and !$our) { if($env:PRISM_LINK_MODE -in @('check','write')) { throw ('Another shortcut uses '+$link.file) }; continue }",
    "  if($env:PRISM_LINK_MODE -eq 'check') { continue }",
    "  if($env:PRISM_LINK_MODE -eq 'remove' -or ($env:PRISM_LINK_MODE -eq 'undo' -and !$link.old)) { if($our){Remove-Item -LiteralPath $link.file}; continue }",
    "  [void][IO.Directory]::CreateDirectory([IO.Path]::GetDirectoryName($link.file))",
    "  $current.TargetPath=$env:PRISM_SHELL; $current.WorkingDirectory=$env:TEMP",
    "  $current.Arguments=if($env:PRISM_LINK_MODE -eq 'undo'){$link.old}else{$link.args}",
    "  $current.IconLocation=$env:PRISM_ICON; $current.Save()",
    "}"
  ].join('\n');
  const icon=mode==='write'||mode==='undo'?ps(appQuery+"Join-Path $p.InstallLocation 'app\\ChatGPT.exe'")+',0':'';
  ps(script,{PRISM_LINKS:JSON.stringify(next.map((item,i)=>({...item,old:old[i]?.args||''}))),
    PRISM_LINK_MODE:mode,PRISM_SHELL:shell,PRISM_ICON:icon});
}
function popup(message) {
  ps("Add-Type -AssemblyName System.Windows.Forms; [void][System.Windows.Forms.MessageBox]::Show($env:PRISM_MESSAGE,'Codex Prism')",{PRISM_MESSAGE:message});
}
function managedDir(record) {
  if(!record || !/^v[0-9A-Za-z.-]+-[0-9a-f]{12}$/.test(record.release)) throw Error('Unrecognised Prism installation record.');
  return inRoot(path.join(market,'plugins'),record.release);
}
function install(cli) {
  const files=inventory(__dirname), manifest=json(path.join(__dirname,'plugin.json'));
  if(manifest.name!==id || !/^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/.test(manifest.version)) throw Error('Invalid Prism manifest.');
  const release='v'+manifest.version+'-'+digest(fs.readFileSync(path.join(__dirname,inventoryName))).slice(0,12);
  const record=fs.existsSync(stateFile)?json(stateFile):null, oldDir=record?managedDir(record):null;
  const source=localSource(cli);
  if(source && !same(source.root,market)) throw Error('A different marketplace already uses '+marketName+'.');
  const oldCatalog=fs.existsSync(catalog)?fs.readFileSync(catalog):null;
  if(oldCatalog && !record) throw Error('This location already contains a marketplace.');
  const installed=source?entry(cli):null;
  const next={release}, dir=managedDir(next);
  const owned={...files,[inventoryName]:digest(fs.readFileSync(path.join(__dirname,inventoryName)))};
  fs.mkdirSync(path.dirname(dir),{recursive:true});
  shortcuts(dir,oldDir,'check');
  const fresh=!fs.existsSync(dir);
  if(fresh) {
    const stage=fs.mkdtempSync(path.join(path.dirname(dir),'pending-'));
    try {
      for(const rel of Object.keys(owned)) {
        const target=inRoot(stage,rel); fs.mkdirSync(path.dirname(target),{recursive:true});
        fs.copyFileSync(inRoot(__dirname,rel),target,fs.constants.COPYFILE_EXCL);
      }
      inventory(stage); fs.renameSync(stage,dir);
    } finally { if(fs.existsSync(stage)) trimRelease(stage,owned); }
  } else { inventory(dir); }
  const description={name:marketName,interface:{displayName:'Codex Prism'},plugins:[{name:id,
    source:{source:'local',path:'./plugins/'+release},policy:{installation:'AVAILABLE',authentication:'ON_INSTALL'},category:'Productivity'}]};
  let added=false, activated=false;
  try {
    atom(catalog,JSON.stringify(description,null,2));
    if(!source) { cli('marketplace','add',market); added=true; }
    const result=cli('add',pluginId); activated=true;
    if(!result.installedPath || result.version!==manifest.version) throw Error('Codex returned an unexpected plugin version.');
    inventory(result.installedPath);
    if(!entry(cli)?.enabled) throw Error('Codex did not enable this plugin.');
    next.cache=result.installedPath;
    next.files=owned;
    shortcuts(dir,oldDir,'write');
    atom(stateFile,JSON.stringify(next,null,2));
  } catch(error) {
    if(oldCatalog) atom(catalog,oldCatalog);
    if(activated) {
      if(installed && oldCatalog) cli('add',pluginId);
      else cli('remove',pluginId);
    }
    if(added) cli('marketplace','remove',marketName);
    if(!oldCatalog && fs.existsSync(catalog)) fs.unlinkSync(catalog);
    shortcuts(dir,oldDir,'undo');
    if(fresh) trimRelease(dir,owned);
    throw error;
  }
  if(record && !same(oldDir,dir)) trimRelease(oldDir,record.files);
  return '已安裝 Codex Prism '+manifest.version+'。工作完成後退出 Codex，再從開始選單開啟「Codex Prism 插件版」。';
}
function remove(cli) {
  if(!fs.existsSync(stateFile)) return 'Codex Prism 插件已移除。';
  const record=json(stateFile), dir=managedDir(record), source=localSource(cli);
  if(source && !same(source.root,market)) throw Error('The registered marketplace belongs to another installation.');
  if(source && entry(cli)) cli('remove',pluginId);
  if(source) cli('marketplace','remove',marketName);
  shortcuts(dir,null,'remove');
  if(fs.existsSync(catalog)) fs.unlinkSync(catalog);
  trimRelease(dir,record.files);
  fs.unlinkSync(stateFile);
  for(const p of [path.dirname(dir),path.dirname(catalog),path.dirname(path.dirname(catalog)),market,programs]) empty(p);
  return '已移除 Codex Prism 插件。下次從原本的 Codex 圖示開啟即可。';
}
function open(cli) {
  let file;
  try {
    const record=fs.existsSync(stateFile)?json(stateFile):null, source=localSource(cli);
    const home=process.env.CODEX_HOME||path.join(os.homedir(),'.codex');
    if(record && source && same(source.root,market) && entry(cli)?.enabled &&
       same(path.dirname(record.cache),path.join(home,'plugins','cache',marketName,id))) {
      const candidate=path.join(record.cache,'launcher.cjs');
      if(fs.existsSync(candidate)) file=candidate;
    }
  } catch(error) { console.error(error.message); }
  const profileEnv=['CODEX_HOME','CODEX_ELECTRON_USER_DATA_PATH'].filter(k=>process.env[k])
    .map(k=>'$env:'+k+'='+literal(process.env[k])+'; ').join('');
  const start=file ? "$node=Join-Path $p.InstallLocation 'app\\resources\\cua_node\\bin\\node.exe'; & $node "+literal(file)+
    "; if ($LASTEXITCODE -eq 12) { Add-Type -AssemblyName System.Windows.Forms; [void][System.Windows.Forms.MessageBox]::Show('Please fully exit Codex from the system tray, then reopen Codex Prism.','Codex Prism') }" :
    "$exe=Join-Path $p.InstallLocation 'app\\ChatGPT.exe'; if(!(Test-Path -LiteralPath $exe)){$exe=Join-Path $p.InstallLocation 'app\\Codex.exe'}; if($env:CODEX_ELECTRON_USER_DATA_PATH){ & $exe ('--user-data-dir='+$env:CODEX_ELECTRON_USER_DATA_PATH) }else{ & $exe }";
  const run=profileEnv+appQuery+start;
  ps(appQuery+"Invoke-CommandInDesktopPackage -PackageFamilyName $p.PackageFamilyName -AppId 'App' -Command $env:PRISM_SHELL -Args $env:PRISM_PACKAGED_ARGS",
    {PRISM_SHELL:shell,PRISM_PACKAGED_ARGS:'-NoLogo -NoProfile -NonInteractive -WindowStyle Hidden -Command "'+run+'"'});
}
function lock(run) {
  fs.mkdirSync(store,{recursive:true});
  const file=path.join(store,'operation.lock');
  let fd;
  try { fd=fs.openSync(file,'wx'); }
  catch(error) {
    if(error.code!=='EEXIST') throw error;
    const pid=Number(fs.readFileSync(file,'utf8'));
    if(Number.isSafeInteger(pid) && pid>0) {
      try { process.kill(pid,0); } catch(e) { if(e.code==='ESRCH'){fs.unlinkSync(file);return lock(run);} }
    }
    throw Error('Another Prism installation operation is running.');
  }
  try {fs.writeFileSync(fd,String(process.pid));return run();}
  finally {fs.closeSync(fd);fs.unlinkSync(file);empty(store);}
}
if(require.main===module) {
  const action=process.argv[2]||'status', quiet=process.argv.includes('--quiet');
  try {
    const cli=official();
    if(action==='open') open(cli);
    else if(action==='status') console.log(JSON.stringify(localSource(cli)?entry(cli)||null:null));
    else if(action==='install' || action==='remove') {
      const message=lock(()=>action==='install'?install(cli):remove(cli));
      if(quiet) console.log(message); else popup(message);
    } else throw Error('Use install, open, status or remove.');
  } catch(error) {
    const msg=error.stderr?.toString('utf8').trim()||error.message;
    if(quiet) console.error(msg); else popup(msg);
    process.exitCode=1;
  }
}
