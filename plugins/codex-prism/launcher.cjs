/* Codex port of Obsidian Prism (RMvdesi), 2026-12-02. GPL-3.0-only. */
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { spawn, execFileSync } = require('node:child_process');

const world = 'Codex Prism appearance';
const entry = 'app://-/index.html';

function activity() {
  const state = process.env.CODEX_HOME || path.join(os.homedir(), '.codex');
  let db;
  try {
    const name = fs.readdirSync(state).filter(n => /^state_\d+\.sqlite$/.test(n))
      .sort((a, b) => Number(b.match(/\d+/)[0]) - Number(a.match(/\d+/)[0]))[0];
    if (!name) return null;
    const { DatabaseSync } = require('node:sqlite');
    db = new DatabaseSync(path.join(state, name), { readOnly: true });
    return db.prepare(
      "SELECT date(created_at,'unixepoch','localtime') AS day, coalesce(nullif(model,''),'—') AS model, " +
      "count(*) AS chats FROM threads WHERE source NOT LIKE '%subagent%' AND agent_path IS NULL " +
      "GROUP BY day, model ORDER BY day"
    ).all();
  } catch {
    return null;
  } finally {
    db?.close();
  }
}

function buildRenderer() {
  const read = name => fs.readFileSync(path.join(__dirname, name), 'utf8');
  const sources = ['i18n-locales', 'motion-engine', 'ripple-core', 'home-ripple-host', 'conv-aura', 'prism-rim-canvas', 'dual-mascot-rig', 'smooth-caret', 'stream-fade']
    .map(name => read('prism/' + name + '.js')).join('\n;\n');
  const css = [read('prism/optics.css'), read('codex.css')].join('\n');
  const periodic = names => names.map(name => read('prism/periodic/' + name + '.js')).join('\n;\n');
  return [
    '(() => {',
    'if (window !== top || location.protocol !== "app:" || location.hostname !== "-" || location.pathname !== "/index.html") return;',
    'if (globalThis.__codexPrismStarted) return; globalThis.__codexPrismStarted = true;',
    'function start() {',
    'if (document.documentElement.dataset.codexWindowType !== "electron") return;',
    'const prismCSS = ' + JSON.stringify(css) + ';',
    'const prismActivity = ' + JSON.stringify(activity()) + ';',
    sources,
    'function loadPeriodicTable() { if (globalThis.__agPeriodic2dView) return;',
    periodic(['model-catalog','periodic-2d-style','periodic-2d-view']), '}',
    'function loadKeyboard() { if (globalThis.__agPrismKeyboard3D) return;',
    periodic(['pbr-grain-assets','oled-cyber-screen','keyboard-3d-gl']), '}',
    'function loadVial() { if (globalThis.__agVialCore) return;', read('prism/vial-core.js'), '}',
    read('studio.js'), read('wallpaper.js'), read('settings.js'), read('model-picker.js'), read('context-vial.js'), read('codex.js'),
    '}',
    'if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start, {once:true}); else start();',
    '})();'
  ].join('\n');
}

function executable() {
  const ps = "(Get-AppxPackage -Name 'OpenAI.Codex' | Select-Object -First 1).InstallLocation";
  const folder = execFileSync('powershell.exe', ['-NoProfile', '-Command', ps], { encoding: 'utf8', windowsHide: true }).trim();
  for (const name of ['ChatGPT.exe', 'Codex.exe']) {
    const candidate = path.join(folder, 'app', name);
    if (folder && fs.existsSync(candidate)) return candidate;
  }
  throw new Error('Codex Desktop was not found.');
}

function launch(onAppearanceReady) {
  const exe=executable(), args=[];
  if (process.env.CODEX_ELECTRON_USER_DATA_PATH) args.push('--user-data-dir=' + process.env.CODEX_ELECTRON_USER_DATA_PATH);
  let source;
  try { source=buildRenderer(); }
  catch (error) {
    if (onAppearanceReady) throw error;
    const native=spawn(exe,args,{windowsHide:false,stdio:'ignore'});
    return new Promise((resolve,reject)=>{native.once('error',reject);native.once('spawn',()=>{native.unref();resolve(0);});});
  }
  const app = spawn(exe, ['--remote-debugging-pipe',...args], { windowsHide: false, stdio: ['ignore', 'ignore', 'ignore', 'pipe', 'pipe'] });
  const [writer, reader] = app.stdio.slice(3);
  const pending = new Map();
  const targets = new Map();
  let next = 0, buffer = '', installed = false;

  function request(method, params = {}, sessionId) {
    return new Promise((resolve, reject) => {
      if (writer.destroyed || !writer.writable) return reject(new Error('Codex window closed.'));
      const id = ++next;
      const timer = setTimeout(() => {
        pending.delete(id);
        reject(new Error('Codex did not respond to ' + method));
      }, 10000);
      timer.unref();
      pending.set(id, { resolve, reject, timer });
      writer.write(JSON.stringify({ id, method, params, sessionId }) + '\0');
    });
  }

  async function attach(info) {
    if (info?.type !== 'page' || info.url.split(/[?#]/, 1)[0] !== entry || targets.has(info.targetId)) return;
    targets.set(info.targetId, null);
    let sid;
    try {
      sid = (await request('Target.attachToTarget', { targetId: info.targetId, flatten: true })).sessionId;
      const page = (method, params) => request(method, params, sid);
      await page('Page.enable');
      await page('Page.addScriptToEvaluateOnNewDocument', { source, worldName: world });
      // The window may already have loaded before discovery. Install in the same isolated world.
      const { frameTree } = await page('Page.getFrameTree');
      const { executionContextId } = await page('Page.createIsolatedWorld', { frameId: frameTree.frame.id, worldName: world });
      const render = await page('Runtime.evaluate', { expression: source, contextId: executionContextId });
      if (render.exceptionDetails) throw new Error('Could not start the Prism appearance.');
      targets.set(info.targetId, sid);
      installed = true;
      if (onAppearanceReady) await onAppearanceReady({ page, executionContextId, close: () => request('Browser.close') });
    } catch (error) {
      targets.delete(info.targetId);
      if (sid) await request('Target.detachFromTarget', { sessionId: sid }).catch(() => {});
      if (app.exitCode === null) console.error(error.message);
    }
  }

  reader.setEncoding('utf8');
  reader.on('data', chunk => {
    buffer += chunk;
    let end;
    while ((end = buffer.indexOf('\0')) !== -1) {
      const packet = JSON.parse(buffer.slice(0, end));
      buffer = buffer.slice(end + 1);
      if (packet.id) {
        const job = pending.get(packet.id);
        if (!job) continue;
        pending.delete(packet.id);
        clearTimeout(job.timer);
        if (packet.error) job.reject(new Error(packet.error.message)); else job.resolve(packet.result || {});
      } else if (packet.method === 'Target.targetCreated' || packet.method === 'Target.targetInfoChanged') {
        void attach(packet.params.targetInfo);
      } else if (packet.method === 'Target.targetDestroyed') {
        targets.delete(packet.params.targetId);
      }
    }
  });
  function disconnect() {
    for (const job of pending.values()) {
      clearTimeout(job.timer);
      job.reject(new Error('Codex window closed.'));
    }
    pending.clear();
  }
  writer.on('error', disconnect);
  reader.on('error', disconnect);
  reader.on('end', disconnect);
  request('Target.setDiscoverTargets', { discover: true, filter: [{ type: 'page' }, { exclude: true }] })
    .catch(() => {});
  return new Promise((resolve, reject) => {
    app.once('error', reject);
    app.once('exit', code => resolve(installed ? (code || 0) : 12));
  });
}

module.exports = { launch };
if (require.main === module) {
  launch().then(code => { process.exitCode = code; }, e => { console.error(e.message); process.exitCode = 1; });
}

