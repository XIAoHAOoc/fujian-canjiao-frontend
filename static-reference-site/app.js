(() => {
  const cases = Array.isArray(window.REFERENCE_CASES) ? window.REFERENCE_CASES : [];
  const list = document.getElementById('case-list');
  const detail = document.getElementById('case-detail');
  const count = document.getElementById('case-count');
  let activeCase = 0;
  let activeStage = 0;

  count.textContent = String(cases.length).padStart(2, '0');

  function node(tag, className, value) {
    const item = document.createElement(tag);
    if (className) item.className = className;
    if (value !== undefined) item.textContent = value;
    return item;
  }

  function renderList() {
    list.replaceChildren();
    cases.forEach((item, index) => {
      const button = node('button', `case-button${index === activeCase ? ' active' : ''}`);
      button.type = 'button';
      button.setAttribute('aria-pressed', String(index === activeCase));
      button.append(node('span', 'case-title', item.name));
      button.append(node('span', 'case-meta', `${item.time || '时间以资料为准'} · ${item.pollutant || '复合污染'}`));
      button.addEventListener('click', () => {
        activeCase = index;
        activeStage = 0;
        renderList();
        renderDetail();
      });
      list.append(button);
    });
  }

  function renderDetail() {
    const item = cases[activeCase];
    if (!item) {
      detail.replaceChildren(node('p', 'empty', '暂无内置案例资料。'));
      return;
    }
    detail.replaceChildren();
    detail.append(node('div', 'case-kicker', `CASE ${String(activeCase + 1).padStart(2, '0')} · 事件资料`));
    detail.append(node('h3', '', item.name));

    const meta = node('div', 'meta-grid');
    [
      ['发生时间', item.time || '资料未提供'],
      ['地点', item.location || '资料未提供'],
      ['主要物质 / 污染物', item.pollutant || '资料未提供']
    ].forEach(([label, value]) => {
      const chip = node('div', 'meta-chip');
      chip.append(node('span', '', label), node('b', '', value));
      meta.append(chip);
    });
    detail.append(meta);

    if (item.background) detail.append(node('p', 'case-copy', item.background));
    if (item.consequence) detail.append(node('p', 'case-copy', item.consequence));

    const source = node('div', 'source-box');
    source.append(node('b', '', '资料来源与范围说明'), document.createTextNode(`　${item.source || '项目内置教学资料'}。${item.sourceNote || ''}`));
    if (item.sourceUrl && /^https?:\/\//i.test(item.sourceUrl)) {
      const link = node('a', 'case-citation', '查看公开来源 ↗');
      link.href = item.sourceUrl;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      source.append(document.createElement('br'), link);
    }
    detail.append(source);

    detail.append(node('div', 'stage-label', '六阶段教学内容 · 点击阶段浏览（状态不保存）'));
    const tabs = node('div', 'stage-tabs');
    const stages = Array.isArray(item.stages) ? item.stages : [];
    stages.forEach((stage, index) => {
      const tab = node('button', `stage-tab${index === activeStage ? ' active' : ''}`, `${String(index + 1).padStart(2, '0')} ${stage.name}`);
      tab.type = 'button';
      tab.setAttribute('aria-pressed', String(index === activeStage));
      tab.addEventListener('click', () => { activeStage = index; renderDetail(); });
      tabs.append(tab);
    });
    detail.append(tabs);

    const stage = stages[activeStage];
    if (stage) {
      const panel = node('div', 'stage-panel');
      panel.append(node('h4', '', stage.name));
      panel.append(node('p', '', stage.description || '此阶段作为教学讨论主题。'));
      const actions = Array.isArray(stage.actions) ? stage.actions.filter(Boolean) : [];
      if (actions.length) {
        const chips = node('ul');
        actions.forEach(action => chips.append(node('li', '', action)));
        panel.append(chips);
      }
      detail.append(panel);
    }
  }

  renderList();
  renderDetail();
})();
