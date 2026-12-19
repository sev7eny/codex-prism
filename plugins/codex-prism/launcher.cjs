/* Modified for Codex Prism on 2026-12-19. Based on Obsidian Prism by RMvdesi. GPL-3.0-only. */
/* Codex port of Obsidian Prism (RMvdesi), 2026-12-02. GPL-3.0-only. */
/* 2026-12-12: bundle the local Studio, workbench and gallery resources. */
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const childProcess = require('node:child_process');
const { hasPrismInstance } = require('./instance-detection.cjs');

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
  const css = [read('prism/optics.css'), read('codex.css'), read('studio110.css'), read('workbench.css'), read('gallery.css'), read('polish.css'),read('interactions.css')].join('\n');
  const periodic = names => names.map(name => read('prism/periodic/' + name + '.js')).join('\n;\n');
  return [
    '(() => {',
    'if (window !== top || location.protocol !== "app:" || location.hostname !== "-" || location.pathname !== "/index.html") return;',
    'if (globalThis.__codexPrismStarted) return; globalThis.__codexPrismStarted = true;',
    'function start() {',
    'if (document.documentElement.dataset.codexWindowType !== "electron") return;',
    'const prismCSS = ' + JSON.stringify(css) + ';',
    'const prismActivity = ' + JSON.stringify(activity()) + ';',
    read('timing.js'),sources,read('interactions.js'),
    'function loadPeriodicTable() { if (globalThis.__agPeriodic2dView) return;',
    periodic(['model-catalog','periodic-2d-style','periodic-2d-view']), '}',
    'function loadKeyboard() { if (globalThis.__agPrismKeyboard3D) return;',
    periodic(['pbr-grain-assets','oled-cyber-screen','keyboard-3d-gl']), '}',
    'function loadVial() { if (globalThis.__agVialCore) return;', read('prism/vial-core.js'), '}',
    read('studio.js'), read('wallpaper.js'), read('settings.js'), read('model-picker.js'), read('context-vial.js'), read('gallery.js'), read('workbench.js'), read('codex.js'),
    '}',
    'if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start, {once:true}); else start();',
    '})();'
  ].join('\n');
}

function appendLaunchLog(stage, message) {
  const file = process.env.CODEX_PRISM_LAUNCH_LOG;
  if (!file || !path.isAbsolute(file)) return;
  try {
    fs.appendFileSync(file, new Date().toISOString() + ' [' + stage + '] ' + message + '\n', 'utf8');
  } catch {
    // The GUI host owns the log and reports the path even if a later write is blocked.
  }
}

function processError(error) {
  const labels = [error?.name, error?.code].filter(value =>
    typeof value === 'string' && /^[A-Za-z][A-Za-z0-9_]{0,60}$/.test(value));
  const subprocessError = Number.isInteger(error?.status) || Array.isArray(error?.spawnargs);
  if (Number.isInteger(error?.status)) labels.push('exit=' + error.status);
  const detail = subprocessError ? error?.stderr?.toString('utf8') :
    error instanceof SyntaxError ? '' : error?.message;
  const summary = detail?.replace(/\x1b\[[0-?]*[ -/]*[@-~]/g, '').split(/\r?\n/)
    .find(line => line.trim() && !line.startsWith('#< CLIXML'));
  if (summary) labels.push(summary.replace(/[\t\r\n]+/g, ' ').trim().slice(0, 300));
  return labels.join(' ') || 'unknown error';
}

function launchLog(message) {
  appendLaunchLog('launcher', message);
}

function executable() {
  const requested = process.env.CODEX_PRISM_APP_EXE;
  if (requested !== undefined) {
    const appDir = path.resolve(path.dirname(process.execPath), '..', '..', '..');
    const expected = ['ChatGPT.exe', 'Codex.exe'].map(name => path.join(appDir, name).toLowerCase());
    if (path.isAbsolute(requested) && expected.includes(path.normalize(requested).toLowerCase()) && fs.existsSync(requested)) {
      return requested;
    }
    throw Object.assign(new Error('The requested Codex executable does not belong to this Node Appx package.'), { code: 'PRISM_BAD_EXECUTABLE' });
  }
  const shell = path.join(process.env.SystemRoot, 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe');
  const ps = "(Get-AppxPackage -Name 'OpenAI.Codex' | Select-Object -First 1).InstallLocation";
  const folder = childProcess.execFileSync(shell, ['-NoProfile', '-Command', ps], { encoding: 'utf8', windowsHide: true }).trim();
  for (const name of ['ChatGPT.exe', 'Codex.exe']) {
    const candidate = path.join(folder, 'app', name);
    if (folder && fs.existsSync(candidate)) return candidate;
  }
  throw Object.assign(new Error('Codex Desktop was not found.'), { code: 'PRISM_NO_EXECUTABLE' });
}
function spawnCodex(exe, args, stdio) {
  const options = { windowsHide: false, stdio };
  const emptyProfileVars = Object.keys(process.env).filter(key =>
    process.env[key] === '' && ['CODEX_HOME', 'CODEX_ELECTRON_USER_DATA_PATH'].includes(key.toUpperCase()));
  if (emptyProfileVars.length) {
    options.env = { ...process.env };
    for (const key of emptyProfileVars) delete options.env[key];
  }
  return childProcess.spawn(exe, args, options);
}

function launchNative(exe, args, reuse) {
  const mode = reuse ? 'native reuse' : 'native fallback';
  launchLog(mode + ' requested');
  const native = spawnCodex(exe, args, 'ignore');
  return new Promise((resolve, reject) => {
    native.once('error', error => {
      launchLog(mode + ' spawn failed ' + processError(error));
      reject(error);
    });
    native.once('spawn', () => {
      launchLog(mode + ' process spawned');
      if (!reuse) {
        native.unref();
        resolve(0);
      }
    });
    native.once('exit', (code, signal) => {
      launchLog(mode + ' child exit code=' + code + ' signal=' + (signal || 'none'));
      if (reuse) {
        if (signal) reject(new Error('Codex stopped during native launch (' + signal + ').'));
        else resolve(code);
      }
    });
  });
}

function launch(onAppearanceReady) {
  const exe = executable();
  const profile = process.env.CODEX_ELECTRON_USER_DATA_PATH;
  const args = profile ? ['--user-data-dir=' + profile] : [];
  if (!onAppearanceReady && hasPrismInstance(exe, profile)) return launchNative(exe, args, true);

  launchLog('cold launch; building renderer');
  let source;
  try {
    source = buildRenderer();
    launchLog('renderer generated');
  } catch (error) {
    launchLog('renderer generation failed ' + processError(error));
    if (onAppearanceReady) throw error;
    return launchNative(exe, args, false);
  }
  const app = spawnCodex(exe, ['--remote-debugging-pipe', ...args], ['ignore', 'ignore', 'ignore', 'pipe', 'pipe']);
  app.once('spawn', () => launchLog('debug child spawned'));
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
    let stage = 'attach to target';
    try {
      sid = (await request('Target.attachToTarget', { targetId: info.targetId, flatten: true })).sessionId;
      const page = (method, params) => request(method, params, sid);
      stage = 'enable page';
      await page('Page.enable');
      stage = 'register renderer';
      await page('Page.addScriptToEvaluateOnNewDocument', { source, worldName: world });
      // The window may already have loaded before discovery. Install in the same isolated world.
      stage = 'locate main frame';
      const { frameTree } = await page('Page.getFrameTree');
      stage = 'create isolated world';
      const { executionContextId } = await page('Page.createIsolatedWorld', { frameId: frameTree.frame.id, worldName: world });
      stage = 'evaluate renderer';
      const render = await page('Runtime.evaluate', { expression: source, contextId: executionContextId });
      if (render.exceptionDetails) throw Object.assign(new Error('Could not start the Prism appearance.'), { code: 'PRISM_RENDERER_EXCEPTION' });
      targets.set(info.targetId, sid);
      installed = true;
      launchLog('renderer injected');
      stage = 'appearance-ready callback';
      if (onAppearanceReady) await onAppearanceReady({ page, executionContextId, close: () => request('Browser.close') });
    } catch (error) {
      launchLog(stage + ' failed ' + processError(error));
      targets.delete(info.targetId);
      if (sid) await request('Target.detachFromTarget', { sessionId: sid }).catch(() => {});
      if (app.exitCode === null && !process.env.CODEX_PRISM_LAUNCH_LOG) console.error(error.message);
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
    .catch(error => launchLog('target discovery failed ' + processError(error)));
  return new Promise((resolve, reject) => {
    app.once('error', error => {
      launchLog('debug child spawn failed ' + processError(error));
      reject(error);
    });
    app.once('exit', (code, signal) => {
      launchLog('debug child exit code=' + code + ' signal=' + (signal || 'none') + ' injected=' + installed);
      resolve(code || (signal ? 1 : installed ? 0 : 12));
    });
  });
}

module.exports = { launch, appendLaunchLog, processError };
if (require.main === module) {
  launchLog('entry reached');
  process.once('uncaughtExceptionMonitor', error => launchLog('unhandled launcher error ' + processError(error)));
  Promise.resolve().then(() => launch()).then(code => {
    launchLog('launcher exit code=' + code);
    process.exitCode = code;
  }, error => {
    launchLog('launch failed ' + processError(error));
    if (!process.env.CODEX_PRISM_LAUNCH_LOG) console.error(error.message);
    process.exitCode = 1;
  });
}
