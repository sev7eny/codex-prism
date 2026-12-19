/* Modified for Codex Prism on 2026-12-19. Based on Obsidian Prism by RMvdesi. GPL-3.0-only. */
/* Codex Studio card for Obsidian Prism v1.0.8 (RMvdesi), 2026-12-02. GPL-3.0-only. */
/* Codex Prism 1.1.0: collapsible activity summary and model counts, 2026-12-12. */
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
  const caption=make('div','prism-studio-caption');
  caption.append(title,foot);
  const calendar=make('div','prism-calendar');
  const months=make('div','prism-months');
  months.setAttribute('aria-hidden','true');
  calendar.append(months,heat);
  const tools=make('div','prism-studio-tools');
  const leader=make('div','prism-studio-leader');
  const toggle=make('button','prism-studio-toggle');
  toggle.type='button';
  columns.id='prism-studio-detail';
  toggle.setAttribute('aria-controls',columns.id);
  const layoutKey='codex-prism.studio-layout.v1';
  function layout(compact) {
    section.dataset.layout=compact?'compact':'expanded';
    toggle.setAttribute('aria-expanded',String(!compact));
    toggle.title=compact ? words('Show activity details','展开活动详情','展開活動詳情')
      : words('Collapse activity details','收起活动详情','收合活動詳情');
    toggle.setAttribute('aria-label',toggle.title);
  }
  let compact=false;
  try { compact=localStorage.getItem(layoutKey)==='compact'; } catch {}
  layout(compact);
  toggle.addEventListener('click',()=>{
    layout(section.dataset.layout!=='compact');
    try { localStorage.setItem(layoutKey,section.dataset.layout); } catch {}
  });
  tools.append(ranges,toggle);
  head.append(caption,leader,tools);
  columns.append(calendar,modelColumn); panel.append(head,columns); section.append(panel);
  const dayKey = d => [d.getFullYear(), String(d.getMonth()+1).padStart(2,'0'), String(d.getDate()).padStart(2,'0')].join('-');
  const today=new Date();
  today.setHours(12,0,0,0);
  function offset(n) {
    const date=new Date(today);
    date.setDate(today.getDate()+n);
    return dayKey(date);
  }
  const last=dayKey(today), week=offset(-6), month=offset(-29);
  const first=-((today.getDay()+6)%7)-25*7;
  const days=new Map();
  for (const row of rows || []) days.set(row.day,(days.get(row.day)||0)+row.chats);
  const peak=Math.max(1,...days.values());
  const numbers=new Intl.NumberFormat(locale);
  const monthFormat=new Intl.DateTimeFormat(locale,{month:'short'});
  const chats=words(' chats',' 次对话',' 次對話');
  const active=words(' active days',' 个活跃日',' 個活躍日');
  for (let i=0;i<182;i++) {
    const key=offset(first+i), count=days.get(key)||0;
    if (i%7===0 && +key.slice(-2)<=7) {
      const label=make('span','',monthFormat.format(new Date(key+'T12:00:00')));
      label.style.gridColumn=Math.min(25,i/7+1)+' / span 2';
      if (i===25*7) label.style.justifySelf='end';
      months.append(label);
    }
    const cell=make('span','ag-cs-home-heat-cell');
    cell.dataset.level=count?String(Math.max(1,Math.ceil(5*Math.sqrt(count/peak)))):'0';
    cell.classList.add(key>last?'is-future':key<month?'is-older':key<week?'is-month':'is-week');
    if (key===last) cell.classList.add('is-today');
    cell.title=key+' · '+(rows ? numbers.format(count)+chats : '—');
    cell.setAttribute('aria-hidden','true');
    heat.append(cell);
  }
  // The launcher supplies an immutable snapshot. Cache each of the three summaries on first use.
  const cache=new Map();
  function summary(period) {
    if (cache.has(period)) return cache.get(period);
    const cutoff=period===7?week:period===30?month:'';
    let count=0, activeDays=0;
    const totals=new Map();
    for (const row of rows || []) {
      if (row.day<cutoff) continue;
      totals.set(row.model,(totals.get(row.model)||0)+row.chats);
      count+=row.chats;
    }
    for (const day of days.keys()) if (day>=cutoff) activeDays++;
    const text=rows ? numbers.format(count)+chats+' · '+numbers.format(activeDays)+active
      : words('Local activity unavailable','暂无本地活动数据','目前沒有本機活動數據');
    const top=[...totals].sort((a,b)=>b[1]-a[1]).slice(0,3)
      .map(([name,n])=>({name,total:numbers.format(n),percent:count?Math.round(100*n/count):0}));
    const entry={text,top};
    cache.set(period,entry);
    return entry;
  }
  const slots=Array.from({length:3},()=>{
    const container=make('div','prism-model-slot');
    const row=make('div','ag-cs-home-model');
    const name=make('span','ag-cs-home-model-name');
    const total=make('span','prism-model-count');
    const percent=make('span','ag-cs-home-model-split');
    const track=make('div','prism-share'), bar=make('span','');
    row.append(name,total,percent); track.append(bar); container.append(row,track); models.append(container);
    return {container,name,total,percent,bar};
  });
  const empty=make('span','prism-studio-foot','—');
  models.append(empty);
  let selected=null;
  function select(button,period) {
    if (selected===button) return;
    selected?.setAttribute('aria-pressed','false');
    selected?.removeAttribute('data-active');
    selected=button;
    button.setAttribute('aria-pressed','true'); button.setAttribute('data-active','');
    section.dataset.period=period;
    const {text,top}=summary(period);
    foot.textContent=text;
    leader.hidden=!top.length;
    leader.textContent=top.length ? top[0].name+' · '+top[0].percent+'%' : '';
    leader.title=top.length ? top[0].name+' · '+top[0].total+chats : '';
    heat.setAttribute('aria-label',text);
    empty.hidden=!!top.length;
    for (let i=0;i<3;i++) {
      const slot=slots[i], item=top[i];
      if (slot.container.hidden !== !item) slot.container.hidden=!item;
      if (!item) continue;
      if (slot.name.textContent!==item.name) slot.name.textContent=slot.name.title=item.name;
      if (slot.total.textContent!==item.total) {
        if(globalThis.__prismFX)globalThis.__prismFX.update(slot.total,item.total);else slot.total.textContent=item.total;
        slot.total.title=item.total+chats;
      }
      const value=item.percent+'%';
      if (slot.percent.textContent!==value) {
        if(globalThis.__prismFX)globalThis.__prismFX.update(slot.percent,value);else slot.percent.textContent=value;
        slot.bar.style.transform='scaleX('+(item.percent/100)+')';
      }
    }
  }
  for (const period of [7,30,0]) {
    const button=make('button','ag-cs-home-range',period?period+words('d',' 天'):words('All','全部'));
    button.type='button'; button.dataset.days=period;
    button.setAttribute('aria-pressed','false');
    button.addEventListener('click',()=>select(button,period));
    ranges.append(button);
    if (!period) select(button,period);
  }
  return section;
}
