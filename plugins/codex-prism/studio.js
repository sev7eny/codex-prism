/* Codex Studio card for Obsidian Prism v1.0.8 (RMvdesi), 2026-12-02. GPL-3.0-only. */
function createStudio(rows) {
  const lang = document.documentElement.lang || navigator.language;
  const zh = /^zh/i.test(lang) || navigator.languages.some(l => /^zh/i.test(l));
  const traditional = /hant|tw|hk/i.test(lang + ' ' + navigator.language);
  const words = (en, cn, tw = cn) => zh ? (traditional ? tw : cn) : en;
  const locale = zh ? (traditional ? 'zh-TW' : 'zh-CN') : lang;
  const make = (tag, cls, text) => {
    const el = document.createElement(tag);
    el.className = cls;
    if (text !== undefined) el.textContent = text;
    return el;
  };
  const section = make('section', 'prism-studio');
  section.setAttribute('aria-label', words('Local chat activity','本地对话活动','本機對話活動'));
  const panel = make('div','ag-cs-home-panel');
  panel.dataset.agCsPrismBox = '1';
  panel.dataset.agCsPrismMirror = '1';
  const head = make('div','ag-cs-home-panel-head');
  const title = make('h2','prism-studio-section',words('Chat activity','对话活动','對話活動'));
  const ranges = make('div','ag-cs-home-ranges');
  const columns = make('div','prism-studio-columns');
  const heat = make('div','ag-cs-home-heat');
  heat.setAttribute('role','img');
  const modelColumn = make('div','prism-model-column');
  const modelHeading = make('h3','prism-studio-section',words('Models used','使用模型','使用模型'));
  const models = make('div','ag-cs-home-models');
  modelColumn.append(modelHeading, models);
  const foot = make('div','prism-studio-foot');
  foot.title = words('Local chats, counted by creation date when Codex started.','启动时按本机对话创建日期统计','啟動時按本機對話建立日期統計');
  head.append(title, ranges); columns.append(heat, modelColumn); panel.append(head,columns,foot); section.append(panel);
  const dayKey = d => [d.getFullYear(), String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
  const today = new Date();
  today.setHours(12,0,0,0);
  const first = new Date(today);
  first.setDate(first.getDate() - ((first.getDay()+6)%7) - 25*7);
  const days = new Map();
  for (const row of rows || []) days.set(row.day,(days.get(row.day)||0) + row.chats);
  const cells = [];
  const peak = Math.max(1,...Array.from(days.values()));
  for (let i=0; i<26*7; i++) {
    const date = new Date(first);
    date.setDate(date.getDate()+i);
    const key = dayKey(date), count = days.get(key)||0;
    const cell = make('span','ag-cs-home-heat-cell');
    cell.dataset.level = count ? String(Math.max(1,Math.ceil(5*Math.sqrt(count/peak)))) : '0';
    cell.title = key + ' · ' + (rows ? count.toLocaleString(locale) + words(' chats',' 次对话',' 次對話') : '—');
    cell.setAttribute('aria-hidden','true');
    heat.append(cell); cells.push([key,cell]);
  }
  function select(period) {
    const start = new Date(today);
    if (period) start.setDate(start.getDate()-period+1);
    const cutoff = period ? dayKey(start) : '';
    for (const button of ranges.children) {
      const active = Number(button.dataset.days) === period;
      button.toggleAttribute('data-active',active); button.setAttribute('aria-pressed',String(active));
    }
    const totals = new Map();
    let count = 0, activeDays = 0;
    for (const row of rows || []) {
      if (row.day < cutoff) continue;
      totals.set(row.model,(totals.get(row.model)||0)+row.chats);
      count += row.chats;
    }
    for (const day of days.keys()) if (day >= cutoff) activeDays++;
    for (const [key, cell] of cells) cell.toggleAttribute('data-outside',key < cutoff || key > dayKey(today));
    models.replaceChildren();
    for (const [model, uses] of [...totals].sort((a,b)=>b[1]-a[1]).slice(0,3)) {
      const row = make('div','ag-cs-home-model');
      const percent = Math.round(100*uses/count);
      row.append(make('span','ag-cs-home-model-name',model),make('span','ag-cs-home-model-split',percent+'%'));
      const track = make('div','prism-share'), bar = make('span','');
      bar.style.width = percent+'%'; track.append(bar); models.append(row,track);
    }
    if (!totals.size) models.append(make('span','prism-studio-foot','—'));
    const summary = rows ? count.toLocaleString(locale) + words(' chats',' 次对话',' 次對話') + ' · ' + activeDays.toLocaleString(locale) + words(' active days',' 个活跃日',' 個活躍日')
      : words('Local activity unavailable','暂无本地活动数据','目前沒有本機活動數據');
    foot.textContent = summary; heat.setAttribute('aria-label',summary);
  }
  for (const period of [7,30,0]) {
    const button = make('button','ag-cs-home-range',period ? period+words('d',' 天') : words('All','全部'));
    button.type='button'; button.dataset.days=String(period); button.addEventListener('click',()=>select(period));
    ranges.append(button);
  }
  select(0);
  return section;
}

