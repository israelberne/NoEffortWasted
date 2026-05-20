// 寸功不废 -- 前端逻辑

let portfolio = null;
let dailyList = [];
let projects = [];

// 初始化
async function init() {
  try {
    const [portfolioRes, dailyRes, projectsRes] = await Promise.all([
      fetch('/api/portfolio'),
      fetch('/api/daily'),
      fetch('/api/projects'),
    ]);

    portfolio = await portfolioRes.json();
    dailyList = await dailyRes.json();
    projects = await projectsRes.json();

    renderOverview();
    renderDailyList();
    renderProjects();
    setupTabs();
  } catch (err) {
    console.error('加载数据失败:', err);
  }
}

// 标签页切换
function setupTabs() {
  document.querySelectorAll('.tab').forEach(tab => {
    tab.addEventListener('click', () => {
      document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
      document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
      tab.classList.add('active');
      document.getElementById(`view-${tab.dataset.view}`).classList.add('active');
    });
  });
}

// 渲染总览
function renderOverview() {
  if (!portfolio) return;

  const stats = [
    { label: '活跃项目', value: portfolio.totalProjects },
    { label: '总会话', value: portfolio.totalSessions },
    { label: '总消息', value: portfolio.totalMessages },
    { label: '工具调用', value: portfolio.totalToolCalls },
    { label: '累计投入', value: portfolio.totalDurationMs ? formatDuration(portfolio.totalDurationMs) : '0分钟' },
    { label: '实践天数', value: portfolio.dailyTimeline.length },
  ];

  const grid = document.getElementById('stats-grid');
  grid.innerHTML = stats.map(s => `
    <div class="stat-card">
      <div class="value">${s.value}</div>
      <div class="label">${s.label}</div>
    </div>
  `).join('');

  // 工具使用图表
  const toolChart = document.getElementById('tool-chart');
  const sortedTools = Object.entries(portfolio.toolStats || {}).sort((a, b) => b[1] - a[1]);
  const maxCount = sortedTools.length > 0 ? sortedTools[0][1] : 1;
  toolChart.innerHTML = sortedTools.map(([name, count]) => `
    <div class="bar-row">
      <div class="bar-label">${name}</div>
      <div class="bar-track">
        <div class="bar-fill" style="width: ${(count / maxCount) * 100}%"></div>
      </div>
      <div class="bar-value">${count}次</div>
    </div>
  `).join('');

  // 时间线
  const timeline = document.getElementById('timeline');
  const maxDur = Math.max(...portfolio.dailyTimeline.map(d => d.durationMs), 1);
  timeline.innerHTML = portfolio.dailyTimeline.map(d => `
    <div class="tl-row">
      <div class="tl-date">${d.date}</div>
      <div class="tl-bar-track">
        <div class="tl-bar-fill" style="width: ${(d.durationMs / maxDur) * 100}%"></div>
      </div>
      <div class="tl-duration">${formatDuration(d.durationMs)}</div>
    </div>
  `).join('');
}

// 渲染每日列表
function renderDailyList() {
  const list = document.getElementById('date-list');
  list.innerHTML = dailyList.map(d => `
    <button class="date-btn" data-date="${d.date}">
      ${d.date} (${d.sessionCount}会话)
    </button>
  `).join('');

  list.querySelectorAll('.date-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      list.querySelectorAll('.date-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      loadDailyDetail(btn.dataset.date);
    });
  });
}

// 加载每日详情
async function loadDailyDetail(date) {
  try {
    const res = await fetch(`/api/daily/${date}`);
    const data = await res.json();
    renderDailyDetail(data);
  } catch (err) {
    document.getElementById('daily-detail').innerHTML = '<p class="placeholder">加载失败</p>';
  }
}

function renderDailyDetail(data) {
  const detail = document.getElementById('daily-detail');

  const categoryNames = {
    Core: '核心交互',
    Skills: '技能调用',
    Hooks: '钩子事件',
    Memory: '记忆管理',
    Tools: '工具使用',
    Prompts: '提示词工程',
  };

  let html = `<h2>${data.date} 实践记录</h2>`;
  html += `<p>会话: ${data.sessionCount} | 消息: ${data.messageCount} | 工具: ${data.toolCallCount} | 投入: ${formatDuration(data.totalDurationMs)}</p>`;

  // 分类详情
  for (const [cat, items] of Object.entries(data.byCategory || {})) {
    if (!items || items.length === 0) continue;
    html += `<div class="category-section">`;
    html += `<h3>${categoryNames[cat] || cat}（${items.length}项）</h3>`;
    html += `<ul>${items.slice(0, 30).map(i => `<li>${escapeHtml(i.description)}</li>`).join('')}</ul>`;
    if (items.length > 30) html += `<p class="placeholder">... 还有 ${items.length - 30} 项</p>`;
    html += `</div>`;
  }

  // 问题与解决
  if (data.problems && data.problems.length > 0) {
    html += `<div class="category-section"><h3>问题与解决</h3>`;
    for (const p of data.problems) {
      html += `<div class="problem-card">`;
      html += `<div class="problem-title">${escapeHtml(p.problem)}</div>`;
      if (p.solution) html += `<div class="solution">解决: ${escapeHtml(p.solution)}</div>`;
      else html += `<div style="color:var(--text2);margin-top:4px">待解决</div>`;
      html += `</div>`;
    }
    html += `</div>`;
  }

  // 收获
  if (data.highlights && data.highlights.length > 0) {
    html += `<div class="category-section"><h3>今日收获</h3>`;
    for (const h of data.highlights) {
      html += `<p>${escapeHtml(h)}</p>`;
    }
    html += `</div>`;
  }

  detail.innerHTML = html;
}

// 渲染项目列表
function renderProjects() {
  const list = document.getElementById('project-list');
  list.innerHTML = projects.map(p => `
    <div class="project-card">
      <h3>${p.name}</h3>
      <div class="project-meta">
        <span>${p.startDate} ~ ${p.endDate}</span>
        <span>会话 ${p.sessionCount}</span>
        <span>消息 ${p.messageCount}</span>
        <span>投入 ${formatDuration(p.totalDurationMs)}</span>
      </div>
      ${p.coreTasks.length > 0 ? `
        <ul class="project-tasks">
          ${p.coreTasks.map(t => `<li>${escapeHtml(t)}</li>`).join('')}
        </ul>
      ` : ''}
    </div>
  `).join('');
}

// 工具函数
function formatDuration(ms) {
  if (!ms || ms <= 0) return '0分钟';
  const minutes = Math.round(ms / 60000);
  if (minutes < 60) return `${minutes}分钟`;
  const hours = Math.floor(minutes / 60);
  const remainMin = minutes % 60;
  return remainMin > 0 ? `${hours}小时${remainMin}分钟` : `${hours}小时`;
}

function escapeHtml(s) {
  if (!s) return '';
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

// 启动
init();
