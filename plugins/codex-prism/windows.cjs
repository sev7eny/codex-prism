/* Windows lifecycle for the Codex Prism port, 2026-12-02. GPL-3.0-only. */
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const os = require('node:os');
const {execFileSync} = require('node:child_process');
const {setTimeout: delay} = require('node:timers/promises');
const { appendLaunchLog, processError } = require('./launcher.cjs');

const id = 'codex-prism', marketName = 'codex-prism-local', pluginId = id + '@' + marketName;
const store = path.join(process.env.LOCALAPPDATA, 'Codex Prism Plugin');
const market = path.join(store,'marketplace'), catalog = path.join(market,'.agents','plugins','marketplace.json');
const stateFile = path.join(store,'installation.json'), inventoryName = 'release-files.json';
const programs = path.join(process.env.APPDATA,'Microsoft','Windows','Start Menu','Programs','Codex Prism Plugin');
const shell = path.join(process.env.SystemRoot,'System32','WindowsPowerShell','v1.0','powershell.exe');
const wscript = path.join(process.env.SystemRoot,'System32','wscript.exe');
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
function encodePowerShell(script) {
  return Buffer.from(script, 'utf16le').toString('base64');
}
function ps(script,env={}) {
  const command = "$ErrorActionPreference='Stop';$ProgressPreference='SilentlyContinue';[Console]::OutputEncoding=[Text.UTF8Encoding]::new($false);"+
    "try {\n"+script+"\n} catch { [Console]::Error.WriteLine($_.Exception.Message); exit 1 }";
  return execFileSync(shell,['-NoLogo','-NoProfile','-NonInteractive','-EncodedCommand',encodePowerShell(command)],
    {...options,env:{...process.env,...env},stdio:['ignore','pipe','pipe']}).trim();
}
function appLocation() {
  return ps(appQuery+'$p.InstallLocation');
}
function official(location) {
  const resources=path.join(location,'app','resources');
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
  if (!files['plugin.json'] || !files['launcher.cjs'] || !files['windows.cjs'] || !files['prism-host.vbs']) throw Error('Incomplete Prism package.');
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
function shortcutPlan(dir, oldDir, folder = programs) {
  return [['Codex Prism 插件版','open'],['移除 Codex Prism 插件','remove']].map(([name,action])=>{
    const formats = release => {
      const script=path.join(release,'windows.cjs');
      const command=appQuery+"$node=Join-Path $p.InstallLocation 'app\\resources\\cua_node\\bin\\node.exe'; & $node "+literal(script)+' '+action+'; exit $LASTEXITCODE';
      return [
        { target: wscript, args: '//NoLogo "'+path.join(release,'prism-host.vbs')+'" '+action },
        { target: shell, args: '-NoLogo -NoProfile -NonInteractive -WindowStyle Hidden -Command "'+command+'"' }
      ];
    };
    const current = formats(dir);
    return {
      file: path.join(folder,name+'.lnk'),
      next: current[0],
      owned: oldDir ? current.concat(formats(oldDir)) : current
    };
  });
}

function applyShortcuts(links, mode, previous = [], icon = '') {
  const script = [
    "$links=ConvertFrom-Json -InputObject $env:PRISM_LINKS",
    "$previous=ConvertFrom-Json -InputObject $env:PRISM_PREVIOUS",
    "$mode=$env:PRISM_LINK_MODE; $ws=New-Object -ComObject WScript.Shell",
    "$snapshot=@()",
    "foreach($link in $links) {",
    "  $exists=Test-Path -LiteralPath $link.file; $current=$ws.CreateShortcut($link.file)",
    "  $our=$exists -and (@($link.owned | Where-Object {$_.target -eq $current.TargetPath -and $_.args -ceq $current.Arguments}).Count -gt 0)",
    "  if($exists -and !$our) { if($mode -in @('check','write')) { throw ('Another shortcut uses '+$link.file) }; continue }",
    "  if($mode -eq 'check') {",
    "    if($our) { $snapshot+=@{file=$link.file; target=$current.TargetPath; args=$current.Arguments; icon=$current.IconLocation; cwd=$current.WorkingDirectory; description=$current.Description; style=$current.WindowStyle; hotkey=$current.Hotkey} }",
    "    continue",
    "  }",
    "  $saved=$previous | Where-Object {$_.file -eq $link.file} | Select-Object -First 1",
    "  if($mode -eq 'remove' -or ($mode -eq 'undo' -and !$saved)) { if($our){Remove-Item -LiteralPath $link.file}; continue }",
    "  if($mode -eq 'undo') {",
    "    if(!$our) { continue }",
    "    $current.TargetPath=$saved.target; $current.Arguments=$saved.args; $current.IconLocation=$saved.icon",
    "    $current.WorkingDirectory=$saved.cwd; $current.Description=$saved.description; $current.WindowStyle=$saved.style; $current.Hotkey=$saved.hotkey",
    "  } else {",
    "    [void][IO.Directory]::CreateDirectory([IO.Path]::GetDirectoryName($link.file))",
    "    $current.TargetPath=$link.next.target; $current.Arguments=$link.next.args",
    "    $current.WorkingDirectory=$env:TEMP; $current.IconLocation=$env:PRISM_ICON",
    "  }",
    "  $current.Save()",
    "}",
    "ConvertTo-Json -InputObject @($snapshot) -Compress"
  ].join('\n');
  return JSON.parse(ps(script,{
    PRISM_LINKS:JSON.stringify(links), PRISM_PREVIOUS:JSON.stringify(previous),
    PRISM_LINK_MODE:mode, PRISM_ICON:icon
  }));
}

function shortcuts(nextDir, oldDir, mode, previous) {
  const icon=mode==='write'?ps(appQuery+"Join-Path $p.InstallLocation 'app\\ChatGPT.exe'")+',0':'';
  return applyShortcuts(shortcutPlan(nextDir,oldDir), mode, previous, icon);
}
function popup(message) {
  ps("Add-Type -AssemblyName System.Windows.Forms; [void][System.Windows.Forms.MessageBox]::Show($env:PRISM_MESSAGE,'Codex Prism')",{PRISM_MESSAGE:message});
}
function managedDir(record) {
  if(!record || !/^v[0-9A-Za-z.-]+-[0-9a-f]{12}$/.test(record.release)) throw Error('Unrecognised Prism installation record.');
  return inRoot(path.join(market,'plugins'),record.release);
}
function rollbackInstall(error, steps, trim) {
  const errors = [error];
  const attempt = (stage, undo) => {
    try { undo(); }
    catch (cause) { errors.push(new Error(stage+' failed '+processError(cause), { cause })); }
  };
  for (const [stage, undo] of Object.entries(steps)) attempt(stage,undo);
  if (errors.length===1 && trim) attempt('remove new release',trim);
  return errors.length===1 ? error :
    new AggregateError(errors, errors.map(processError).join(' | '));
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
  const previousShortcuts=shortcuts(dir,oldDir,'check');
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
    throw rollbackInstall(error, {
      'restore previous catalog': () => { if(oldCatalog) atom(catalog,oldCatalog); },
      'restore previous plugin': () => {
        if(activated) {
          if(installed && oldCatalog) cli('add',pluginId);
          else cli('remove',pluginId);
        }
      },
      'unregister new catalog': () => { if(added) cli('marketplace','remove',marketName); },
      'remove new catalog file': () => { if(!oldCatalog && fs.existsSync(catalog)) fs.unlinkSync(catalog); },
      'restore shortcuts': () => shortcuts(dir,oldDir,'undo',previousShortcuts)
    }, fresh ? () => trimRelease(dir,owned) : undefined);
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
function quoteWindowsArg(value) {
  return '"' + value.replace(/(\\*)"/g, '$1$1\\"').replace(/\\+$/, '$&$&') + '"';
}

function encodeProfile(value) {
  return value ? Buffer.from(value,'utf16le').swap16().toString('hex') : '-';
}

function packagedArguments(host, request, env = process.env) {
  const paths = [host, request.logFile, request.node, request.launcher, request.executable];
  if (!paths.every(value => typeof value === 'string' && path.isAbsolute(value))) {
    throw new Error('Prism packaged launch requires absolute paths.');
  }
  return [
    '//NoLogo', quoteWindowsArg(host), 'packaged',
    ...paths.slice(1).map(quoteWindowsArg),
    encodeProfile(env.CODEX_HOME),
    encodeProfile(env.CODEX_ELECTRON_USER_DATA_PATH)
  ].join(' ');
}

async function waitForPackagedLaunch(logFile, timeoutMs = 12000) {
  const deadline = Date.now()+timeoutMs;
  let hostStarted = false;
  for (;;) {
    let contents = '';
    try { contents = fs.readFileSync(logFile,'utf8'); }
    catch (error) { if (!['ENOENT','EBUSY'].includes(error.code)) throw error; }
    hostStarted ||= contents.includes('[GUI host] packaged host started');
    if (hostStarted && contents.includes('[launcher] entry reached')) return;
    const failure = contents.match(/\[GUI host\] packaged (?:child exit|host exception) code=(-?\d+)/);
    if (failure) {
      throw Object.assign(new Error('Packaged host exited before the launcher started (code '+failure[1]+').'),
        {code:'PRISM_PACKAGED_EARLY_EXIT'});
    }
    const remaining = deadline-Date.now();
    if (remaining<=0) {
      const stage = hostStarted?'launcher Node':'packaged GUI host';
      throw Object.assign(new Error('Timed out waiting for the '+stage+' to start.'), {code:'PRISM_PACKAGED_START_TIMEOUT'});
    }
    await delay(Math.min(100,remaining));
  }
}

async function open(cli, location) {
  const logFile = process.env.CODEX_PRISM_LAUNCH_LOG;
  let stage = 'read plugin installation';
  try {
    const record=fs.existsSync(stateFile)?json(stateFile):null, source=localSource(cli);
    const home=process.env.CODEX_HOME||path.join(os.homedir(),'.codex');
    if (!record || !source || !same(source.root,market)) {
      throw Object.assign(new Error('Prism installation was not found.'), {code:'PRISM_NOT_INSTALLED'});
    }
    if (!entry(cli)?.enabled) {
      throw Object.assign(new Error('Prism plugin is disabled.'), {code:'PRISM_NOT_ENABLED'});
    }
    if (typeof record.cache !== 'string' || !same(path.dirname(record.cache),path.join(home,'plugins','cache',marketName,id))) {
      throw Object.assign(new Error('Prism cache location is invalid.'), {code:'PRISM_BAD_CACHE'});
    }
    const file=path.join(record.cache,'launcher.cjs');
    if(!fs.existsSync(file)) {
      throw Object.assign(new Error('Prism launcher is missing.'), {code:'PRISM_NO_LAUNCHER'});
    }
    const appDir = path.join(location,'app');
    const executable = ['ChatGPT.exe','Codex.exe'].map(name => path.join(appDir,name)).find(name => fs.existsSync(name));
    const request = { logFile, launcher: file, executable, node: path.join(appDir,'resources','cua_node','bin','node.exe') };
    stage = 'request desktop package activation';
    appendLaunchLog('outer Node', stage);
    ps(appQuery+"Invoke-CommandInDesktopPackage -PackageFamilyName $p.PackageFamilyName -AppId 'App' -Command $env:PRISM_WSCRIPT -Args $env:PRISM_PACKAGED_ARGS",
      {PRISM_WSCRIPT:wscript, PRISM_PACKAGED_ARGS:packagedArguments(path.join(__dirname,'prism-host.vbs'),request)});
    appendLaunchLog('outer Node', 'desktop package request accepted');
    stage = 'confirm packaged launcher startup';
    await waitForPackagedLaunch(logFile);
    appendLaunchLog('outer Node', 'packaged launcher entry confirmed');
  } catch (error) {
    appendLaunchLog('outer Node', stage+' failed '+processError(error));
    throw error;
  }
}

function ensureOpenLog() {
  if (path.isAbsolute(process.env.CODEX_PRISM_LAUNCH_LOG || '')) return;
  const dir = path.join(store,'logs');
  fs.mkdirSync(dir,{recursive:true});
  process.env.CODEX_PRISM_LAUNCH_LOG = path.join(dir,'launch-'+crypto.randomUUID()+'.log');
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
module.exports = { applyShortcuts, shortcutPlan, packagedArguments, rollbackInstall, waitForPackagedLaunch };
async function main() {
  const action=process.argv[2]||'status', quiet=process.argv.includes('--quiet');
  try {
    if(action==='open') {
      ensureOpenLog();
      appendLaunchLog('outer Node', 'open requested; locate Codex CLI');
    }
    const location=appLocation();
    const cli=official(location);
    if(action==='open') await open(cli,location);
    else if(action==='status') console.log(JSON.stringify(localSource(cli)?entry(cli)||null:null));
    else if(action==='install' || action==='remove') {
      const message=lock(()=>action==='install'?install(cli):remove(cli));
      if(quiet) console.log(message); else popup(message);
    } else throw Error('Use install, open, status or remove.');
  } catch(error) {
    let msg;
    if(action==='open') {
      appendLaunchLog('outer Node', 'open failed '+processError(error));
      msg='Codex Prism could not start. Diagnostic log: '+(process.env.CODEX_PRISM_LAUNCH_LOG||'(unavailable)');
    } else {
      msg=error.stderr?.toString('utf8').trim()||error.message;
      appendLaunchLog('outer Node', action+' failed '+processError(error));
    }
    if(quiet) console.error(msg); else popup(msg);
    process.exitCode=1;
  }
}

if(require.main===module) void main();
