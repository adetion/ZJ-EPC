/* ============================================================
   中建数智平台 · 知识文档中心（业务中台 Biz 实时数据）
   文档 CRUD / 发布 / 收藏 / 评论 / 版本 / 附件 / 知识地图
   ============================================================ */
import { icon } from '../core/icons.js';
import * as UI from '../core/ui.js';
import * as C from '../core/charts.js';
import { Biz } from '../core/biz.js';
import { navigate } from '../core/router.js';
import { openForm } from '../core/crud.js';

const PAGE_SIZE = 8;
const CATS = ['制度流程', '项目案例', '解决方案', '白皮书', '培训课件', '合同模板', '技术文档'];
const CAT_META = {
  '制度流程': { icon: 'file-check', cls: 'green' },
  '项目案例': { icon: 'folder-kanban', cls: 'cyan' },
  '解决方案': { icon: 'sparkles', cls: 'purple' },
  '白皮书': { icon: 'book-open', cls: 'gold' },
  '培训课件': { icon: 'graduation-cap', cls: 'orange' },
  '合同模板': { icon: 'file-pen-line', cls: 'teal' },
  '技术文档': { icon: 'cpu', cls: 'blue' }
};
const ICON_BY_EXT = { pdf: 'pdf', doc: 'doc', docx: 'doc', xls: 'xls', xlsx: 'xls', ppt: 'ppt', pptx: 'ppt' };

/* ---------------- 工具 ---------------- */
const esc = UI.esc;
const me = () => Biz.currentUser().name;
const money = (n) => Number(n || 0).toLocaleString('zh-CN', { maximumFractionDigits: 2 });
const asDate = (v) => (v instanceof Date ? v : new Date(v));
const fmtDT = (v) => (v ? UI.fmtDate(asDate(v), 'YYYY-MM-DD HH:mm') : '--');
const fmtD = (v) => (v ? UI.fmtDate(asDate(v), 'YYYY-MM-DD') : '--');
const docsAll = () => Biz.all('knowledgeDocs').slice();
const getDoc = (id) => Biz.get('knowledgeDocs', id);
const canEdit = (doc) => !!doc && (doc.author === me() || Biz.can('platform'));
const userDept = (name) => (Biz.all('employees').find(e => e.name === name) || {}).dept || '中建数智平台';
const catMeta = (cat) => CAT_META[cat] || { icon: 'file-text', cls: 'blue' };
const favUsers = (doc) => Array.isArray(doc && doc.favoriteUsers) ? doc.favoriteUsers : [];
const isFav = (doc) => favUsers(doc).includes(me());
const statusMeta = (s) => (s === '已发布' ? { type: 'green', label: '已发布' } : { type: 'gray', label: s || '草稿' });

function versionsOf(doc) {
  if (!doc) return [];
  if (Array.isArray(doc.versions) && doc.versions.length) return doc.versions;
  return [{ version: 'V1.0', editor: doc.author || '系统', time: doc.createdAt || new Date().toISOString(), note: '文档创建并发布' }];
}
function commentsOf(doc) {
  return Array.isArray(doc && doc.comments) ? doc.comments : [];
}
function filesOf(doc) {
  const files = Array.isArray(doc && doc.files) ? doc.files : [];
  if (files.length) return files;
  return [{ name: `${doc ? doc.title : '文档'}.pdf`, size: '1.8 MB' }];
}
function fileExt(name) {
  const m = String(name || '').match(/\.([a-z0-9]+)$/i);
  return (m ? m[1] : 'pdf').toLowerCase();
}

function filterDocs(state) {
  let rows = docsAll();
  if (state.cat !== '全部') rows = rows.filter(d => d.category === state.cat);
  if (state.tab === 'fav') rows = rows.filter(d => isFav(d));
  else if (state.tab === 'mine') rows = rows.filter(d => d.author === me());
  const kw = String(state.kw || '').trim().toLowerCase();
  if (kw) rows = rows.filter(d => [d.title, d.summary, d.content, d.author, d.category, (d.tags || []).join(' ')].join(' ').toLowerCase().includes(kw));
  if (state.tab === 'hot' || state.sort === 'views') rows.sort((a, b) => (b.views || 0) - (a.views || 0));
  else if (state.sort === 'downloads') rows.sort((a, b) => (b.downloads || 0) - (a.downloads || 0));
  else rows.sort((a, b) => String(b.updatedAt || b.createdAt || '').localeCompare(String(a.updatedAt || a.createdAt || '')));
  return rows;
}
function categoriesWithCount() {
  const counts = {};
  docsAll().forEach(d => { counts[d.category] = (counts[d.category] || 0) + 1; });
  const extra = Object.keys(counts).filter(c => !CATS.includes(c));
  return [...CATS, ...extra].map(c => ({ name: c, count: counts[c] || 0 }));
}
function tagStats() {
  const map = new Map();
  docsAll().forEach(d => (d.tags || []).forEach(t => map.set(t, (map.get(t) || 0) + 1)));
  return [...map.entries()].map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count).slice(0, 16);
}
function expertStats() {
  const map = new Map();
  docsAll().forEach(d => {
    const key = d.author || '匿名';
    const rec = map.get(key) || { name: key, docs: 0, views: 0, downloads: 0, tags: new Set() };
    rec.docs += 1;
    rec.views += d.views || 0;
    rec.downloads += d.downloads || 0;
    (d.tags || []).slice(0, 2).forEach(t => rec.tags.add(t));
    map.set(key, rec);
  });
  return [...map.values()].map(r => ({ ...r, dept: userDept(r.name), tags: [...r.tags].slice(0, 2) }))
    .sort((a, b) => (b.docs * 100 + b.views) - (a.docs * 100 + a.views)).slice(0, 4);
}

/* ---------------- 统计 ---------------- */
function statsHTML() {
  const docs = docsAll();
  const published = docs.filter(d => d.status === '已发布').length;
  const myFav = docs.filter(isFav).length;
  const downloads = docs.reduce((s, d) => s + (d.downloads || 0), 0);
  return `<div class="kn-stat-grid">
    <div class="kn-stat"><div class="v" data-kn-total>${docs.length}</div><div class="l">文档总数</div></div>
    <div class="kn-stat"><div class="v">${published}</div><div class="l">已发布</div></div>
    <div class="kn-stat"><div class="v" data-kn-fav>${myFav}</div><div class="l">我的收藏</div></div>
    <div class="kn-stat"><div class="v" data-kn-dl>${money(downloads)}</div><div class="l">累计下载</div></div>
  </div>`;
}

/* ---------------- 列表 ---------------- */
function docRow(doc) {
  const meta = catMeta(doc.category);
  const ext = fileExt((filesOf(doc)[0] || {}).name);
  const iconCls = ICON_BY_EXT[ext] || 'pdf';
  const st = statusMeta(doc.status);
  const fav = isFav(doc);
  return `<div class="kn-doc" data-doc-id="${esc(doc.id)}">
    <div class="kn-doc-ico ${iconCls}">${icon(meta.icon, 18)}<span>${esc(doc.category)}</span></div>
    <div class="kn-doc-main">
      <div class="kn-doc-title">${esc(doc.title)}
        ${doc.status === '草稿' ? '<span class="tag tag-orange kn-hot">草稿</span>' : ''}
        ${(doc.views || 0) > 800 ? '<span class="tag tag-red kn-hot">热门</span>' : ''}
        ${fav ? `<span class="kn-fav-mark">${icon('star', 12)}</span>` : ''}
      </div>
      <div class="kn-doc-desc">${esc(doc.summary || (doc.content || '').slice(0, 88))}</div>
      <div class="kn-doc-meta">
        <span class="kn-author">${UI.avatar(doc.author || '匿名', 'sm')}${esc(doc.author || '匿名')}</span>
        <span>${esc(userDept(doc.author))}</span>
        <span class="kn-sep">·</span><span class="mono">${fmtD(doc.updatedAt || doc.createdAt)}</span>
        <span class="kn-sep">·</span><span>${icon('eye', 12)} ${UI.fmtNum(doc.views || 0)}</span>
        <span class="kn-sep">·</span><span>${icon('download', 12)} ${UI.fmtNum(doc.downloads || 0)}</span>
        <span class="kn-sep">·</span><span>${icon('star', 12)} ${UI.fmtNum(doc.favorites || 0)}</span>
        <span class="kn-tags">${(doc.tags || []).slice(0, 3).map(t => `<span class="kn-tag" data-doc-tag="${esc(t)}">${esc(t)}</span>`).join('')}</span>
      </div>
    </div>
    <div class="kn-doc-actions">
      <span class="tag tag-${st.type} kn-status-tag">${st.label}</span>
      <button class="icon-btn kn-fav-btn ${fav ? 'on' : ''}" data-fav="${esc(doc.id)}" title="${fav ? '取消收藏' : '收藏文档'}">${icon('star', 16)}</button>
      <button class="btn btn-sm" data-download="${esc(doc.id)}">${icon('download', 13)} 下载</button>
    </div>
  </div>`;
}

function listWrapHTML(state) {
  const rows = filterDocs(state);
  const total = rows.length;
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const page = Math.min(state.page, pages);
  const pageRows = rows.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  return `<div class="kn-list">${pageRows.length ? pageRows.map(docRow).join('') : `<div class="kn-empty">${UI.empty('未找到相关文档', '可调整分类、关键词或前往新建文档', 'book-open')}</div>`}</div>
    <div class="table-footer kn-footer">
      <span class="table-tip">共 <b>${total}</b> 篇文档 · 当前第 ${page}/${pages} 页</span>
      <span class="spacer"></span>
      ${UI.pager(total, page, PAGE_SIZE)}
    </div>`;
}

function toolbarHTML(state) {
  return `<div class="kn-toolbar">
    <span class="kn-result" id="knResult"></span>
    <span class="spacer"></span>
    <select class="select wf-filter-select" data-kn-sort style="width:132px">
      <option value="latest" ${state.sort === 'latest' ? 'selected' : ''}>最新更新</option>
      <option value="views" ${state.sort === 'views' ? 'selected' : ''}>最多浏览</option>
      <option value="downloads" ${state.sort === 'downloads' ? 'selected' : ''}>最多下载</option>
    </select>
    <button class="btn btn-sm" data-kn-export>${icon('download', 13)} 导出</button>
  </div>`;
}

/* ---------------- 右侧 ---------------- */
function sideHTML() {
  const tags = tagStats();
  const experts = expertStats();
  const hot = docsAll().slice().sort((a, b) => (b.views || 0) - (a.views || 0)).slice(0, 5);
  return `<div class="portal-stack">
    <section class="card">
      <div class="card-head"><div class="card-title">知识地图</div><div class="card-extra"><span class="tag tag-blue">${tags.length} 个标签</span></div></div>
      <div class="card-body tight kn-tagmap">
        ${tags.map(t => `<span class="kn-map-tag w${Math.min(5, Math.max(2, Math.ceil(t.count / 2) + 2))}" data-map-tag="${esc(t.name)}">${esc(t.name)}<i>${t.count}</i></span>`).join('') || '<span class="text-3 f12">暂无标签数据</span>'}
      </div>
      <div class="card-foot kn-map-foot"><span class="text-3 f12">${icon('info', 12)} 点击标签快速检索相关知识文档</span></div>
    </section>
    <section class="card">
      <div class="card-head"><div class="card-title">热门文档</div><div class="card-extra"><span class="text-3 f11">按浏览量</span></div></div>
      <div class="doc-list plain-list">${hot.map((d, i) => `<div class="list-item pointer" data-open-doc="${esc(d.id)}">
        <span class="kn-rank ${i < 3 ? 'top' : ''}">${i + 1}</span>
        <div style="flex:1;min-width:0"><div class="li-title">${esc(d.title)}</div><div class="li-desc">${esc(d.category)} · ${esc(d.author)} · 浏览 ${UI.fmtNum(d.views || 0)}</div></div>
        <div class="li-date">${fmtD(d.updatedAt)}</div>
      </div>`).join('')}</div>
    </section>
    <section class="card">
      <div class="card-head"><div class="card-title">推荐专家</div><div class="card-extra"><span class="more-link" data-kn-expert>知识贡献榜 ${icon('chevron-right', 12)}</span></div></div>
      <div class="kn-experts">${experts.map(x => `<div class="kn-expert">
        ${UI.avatar(x.name, 'lg')}
        <div class="kn-expert-main">
          <div class="kn-expert-name">${esc(x.name)}<span class="tag tag-gray">${esc(x.dept)}</span></div>
          <div class="kn-expert-dept">贡献 ${x.docs} 篇文档 · ${UI.fmtNum(x.views)} 次浏览 · ${UI.fmtNum(x.downloads)} 次下载</div>
          <div class="kn-expert-tags">${x.tags.map(t => `<span class="kn-tag">${esc(t)}</span>`).join('')}</div>
        </div>
        <button class="btn btn-sm kn-follow" data-expert="${esc(x.name)}">${icon('plus', 12)} 关注</button>
      </div>`).join('') || '<div class="text-3 f12" style="padding:12px 18px">暂无专家数据</div>'}</div>
    </section>
    <section class="card">
      <div class="card-head"><div class="card-title">文档统计</div><div class="card-extra"><span class="text-3 f11">实时</span></div></div>
      <div class="card-body tight" id="knStats">${statsHTML()}<div class="chart xs" data-echart="knCatChart"></div></div>
    </section>
  </div>`;
}

/* ---------------- 详情抽屉 ---------------- */
function openDetail(docId, ctx, refreshPage) {
  const doc = getDoc(docId);
  if (!doc) return;
  /* 浏览量 +1 */
  try { Biz.update('knowledgeDocs', doc.id, { views: (doc.views || 0) + 1 }); } catch (e) { /* ignore */ }
  const state = { tab: 'content' };
  const d = UI.drawer({
    title: `<div class="row-gap">${icon('book-open', 16)} 知识文档详情</div>`,
    width: 760,
    body: `<div class="kn-detail" data-doc-id="${esc(doc.id)}">
      <div class="kn-detail-head">
        <div class="kn-detail-title">${esc(doc.title)}</div>
        <div class="kn-detail-meta">
          <span>${UI.avatar(doc.author, 'sm')} ${esc(doc.author)} · ${esc(userDept(doc.author))}</span>
          <span class="kn-sep">·</span><span>${esc(doc.category)}</span>
          <span class="kn-sep">·</span><span>${fmtDT(doc.updatedAt || doc.createdAt)}</span>
          <span class="kn-sep">·</span><span>${icon('eye', 12)} ${UI.fmtNum(doc.views || 0)}</span>
          <span class="kn-sep">·</span><span>${icon('download', 12)} ${UI.fmtNum(doc.downloads || 0)}</span>
          <span class="kn-sep">·</span><span class="tag tag-${statusMeta(doc.status).type}">${statusMeta(doc.status).label}</span>
        </div>
        <div class="kn-detail-tags">${(doc.tags || []).map(t => `<span class="kn-tag">${esc(t)}</span>`).join('')}</div>
        <div class="kn-detail-actions">
          <button class="btn btn-sm ${isFav(doc) ? 'btn-primary' : ''}" data-doc-fav>${icon('star', 13)} ${isFav(doc) ? '已收藏' : '收藏'}</button>
          <button class="btn btn-sm" data-doc-download>${icon('download', 13)} 下载</button>
          ${canEdit(doc) ? `<button class="btn btn-sm" data-doc-edit>${icon('pen-line', 13)} 编辑</button>
            <button class="btn btn-sm" data-doc-publish>${icon('upload', 13)} ${doc.status === '已发布' ? '转草稿' : '发布'}</button>
            <button class="btn btn-sm btn-danger" data-doc-delete>${icon('trash-2', 13)} 删除</button>` : ''}
        </div>
      </div>
      <div class="kn-detail-tabs">
        <span class="kn-dtab active" data-dtab="content">正文</span>
        <span class="kn-dtab" data-dtab="versions">版本记录 <b>${versionsOf(doc).length}</b></span>
        <span class="kn-dtab" data-dtab="comments">评论 <b>${commentsOf(doc).length}</b></span>
        <span class="kn-dtab" data-dtab="files">附件 <b>${filesOf(doc).length}</b></span>
      </div>
      <div class="kn-detail-body" id="knDetailBody"></div>
    </div>`,
    onMount(el, close) {
      const body = el.querySelector('#knDetailBody');
      const renderBody = () => {
        const cur = getDoc(doc.id) || doc;
        if (state.tab === 'content') {
          const paragraphs = String(cur.content || '').split(/\n+/).filter(Boolean);
          body.innerHTML = `<div class="article-body kn-article">${paragraphs.length ? paragraphs.map(p => `<p>${esc(p)}</p>`).join('') : '<div class="empty-state"><div class="empty-title">暂无正文内容</div><div class="empty-desc">可点击「编辑」补充文档正文</div></div>'}</div>
            ${cur.summary ? `<div class="notice-bar mt16">${icon('info', 14)} 摘要：${esc(cur.summary)}</div>` : ''}`;
        } else if (state.tab === 'versions') {
          body.innerHTML = `<div class="timeline kn-version-list">${versionsOf(cur).slice().reverse().map((v, i) => `<div class="timeline-item ${i === 0 ? 'active' : 'done'}">
            <span class="timeline-dot"></span>
            <div class="timeline-title">${esc(v.version)} · ${esc(v.editor)} <span class="tag tag-blue">${i === 0 ? '当前版本' : '历史版本'}</span></div>
            <div class="timeline-meta">${fmtDT(v.time)}</div>
            <div class="timeline-content">${esc(v.note || '内容更新')}</div>
          </div>`).join('')}</div>`;
        } else if (state.tab === 'comments') {
          const comments = commentsOf(cur);
          body.innerHTML = `<div class="kn-comment-list">${comments.length ? comments.slice().reverse().map(cm => `<div class="kn-comment">
            ${UI.avatar(cm.user, 'sm')}
            <div class="kn-comment-main"><div class="kn-comment-head">${esc(cm.user)}<span class="text-3 f11">${fmtDT(cm.time)}</span></div><div class="kn-comment-text">${esc(cm.content)}</div></div>
          </div>`).join('') : '<div class="empty-state"><div class="empty-title">暂无评论</div><div class="empty-desc">发表第一条评论，与同事交流文档使用心得</div></div>'}</div>
          <div class="kn-comment-input"><textarea class="textarea" id="knCommentInput" placeholder="输入评论内容（最多 300 字）..." maxlength="300"></textarea>
            <div class="kn-comment-foot"><button class="btn btn-primary btn-sm" id="knCommentSubmit">${icon('send', 13)} 发表评论</button></div>
          </div>`;
          body.querySelector('#knCommentSubmit').addEventListener('click', () => {
            const input = body.querySelector('#knCommentInput');
            const content = input.value.trim();
            if (!content) { UI.toast('请输入评论内容', 'warn'); return; }
            const latest = getDoc(doc.id);
            const list = commentsOf(latest);
            list.push({ id: 'c' + Date.now().toString(36), user: me(), time: new Date().toISOString(), content });
            Biz.update('knowledgeDocs', doc.id, { comments: list });
            Biz.audit('知识', `评论文档「${doc.title}」`);
            if (latest.author !== me()) Biz.notify({ type: '知识', title: `文档评论：${latest.title}`, detail: `${me()} 评论了您的文档`, link: '/knowledge', to: latest.author });
            UI.toast('评论已发表');
            renderBody();
            tabs[2].querySelector('b').textContent = list.length;
          });
        } else {
          const files = filesOf(cur);
          body.innerHTML = `<div class="kn-detail-files">${files.map(f => `<div class="wf-attach" data-doc-file="${esc(f.name)}">
            <div class="wf-file-ico ${ICON_BY_EXT[fileExt(f.name)] || 'pdf'}">${fileExt(f.name).toUpperCase().slice(0, 3)}</div>
            <div class="wf-attach-main"><div class="wf-attach-name">${esc(f.name)}</div><div class="wf-attach-meta">${esc(f.size || '--')}${f.uploadAt ? ' · ' + fmtD(f.uploadAt) : ''}</div></div>
            <span class="wf-attach-act">下载</span></div>`).join('')}</div>`;
          body.querySelectorAll('[data-doc-file]').forEach(f => f.addEventListener('click', () => {
            Biz.audit('下载', `下载知识文档附件「${f.dataset.docFile}」`);
            UI.toast(`开始下载：${f.dataset.docFile}`);
          }));
        }
      };
      const tabs = [...el.querySelectorAll('[data-dtab]')];
      tabs.forEach(tab => tab.addEventListener('click', () => {
        state.tab = tab.dataset.dtab;
        tabs.forEach(t => t.classList.toggle('active', t === tab));
        renderBody();
      }));
      /* 操作 */
      el.querySelector('[data-doc-fav]')?.addEventListener('click', (e) => {
        const cur = getDoc(doc.id);
        const list = favUsers(cur).slice();
        const idx = list.indexOf(me());
        if (idx >= 0) list.splice(idx, 1); else list.push(me());
        Biz.update('knowledgeDocs', doc.id, { favoriteUsers: list, favorites: Math.max(0, (cur.favorites || 0) + (idx >= 0 ? -1 : 1)) });
        Biz.audit('知识', `${idx >= 0 ? '取消收藏' : '收藏'}文档「${cur.title}」`);
        e.currentTarget.className = `btn btn-sm ${idx < 0 ? 'btn-primary' : ''}`;
        e.currentTarget.innerHTML = `${icon('star', 13)} ${idx < 0 ? '已收藏' : '收藏'}`;
        UI.toast(idx < 0 ? '已收藏该文档' : '已取消收藏');
        refreshPage && refreshPage();
      });
      el.querySelector('[data-doc-download]')?.addEventListener('click', () => {
        const cur = getDoc(doc.id);
        Biz.update('knowledgeDocs', doc.id, { downloads: (cur.downloads || 0) + 1 });
        Biz.audit('下载', `下载知识文档「${cur.title}」`);
        UI.toast(`开始下载：${cur.title}.pdf`);
        refreshPage && refreshPage();
      });
      el.querySelector('[data-doc-edit]')?.addEventListener('click', () => { close(); openDocForm(getDoc(doc.id), ctx, refreshPage); });
      el.querySelector('[data-doc-publish]')?.addEventListener('click', () => {
        const cur = getDoc(doc.id);
        const next = cur.status === '已发布' ? '草稿' : '已发布';
        Biz.update('knowledgeDocs', doc.id, { status: next });
        Biz.audit('知识', `文档「${cur.title}」状态更新为${next}`);
        UI.toast(`文档已${next === '已发布' ? '发布' : '转为草稿'}`);
        close();
        refreshPage && refreshPage();
      });
      el.querySelector('[data-doc-delete]')?.addEventListener('click', () => {
        UI.confirm({
          title: '删除文档', danger: true, okText: '确认删除',
          text: `确定删除文档「${esc(doc.title)}」吗？删除后不可恢复，历史版本与评论将一并移除。`,
          onOk() {
            Biz.remove('knowledgeDocs', doc.id);
            close();
            UI.toast('文档已删除');
            refreshPage && refreshPage();
          }
        });
      });
      renderBody();
    }
  });
  return d;
}

/* ---------------- 新建 / 编辑 ---------------- */
function openDocForm(doc, ctx, refreshPage) {
  const isEdit = !!doc;
  const fields = [
    { key: 'title', label: '文档标题', required: true, span: 2, placeholder: '请输入文档标题' },
    { key: 'category', label: '文档分类', type: 'select', required: true, options: CATS.map(x => ({ value: x, label: x })) },
    { key: 'tagsText', label: '知识标签', placeholder: '多个标签用逗号分隔，如：智慧工地,项目复盘', defaultValue: doc ? (doc.tags || []).join(',') : '' },
    { key: 'summary', label: '文档摘要', type: 'textarea', span: 2, placeholder: '请简要描述文档内容与适用场景' },
    { key: 'content', label: '文档正文', type: 'textarea', span: 2, rows: 8, defaultValue: doc ? doc.content : '', placeholder: '请输入文档正文内容，支持多段落' },
    { key: 'filesText', label: '附件名称', span: 2, placeholder: '如：智慧工地解决方案.pdf（多个用逗号分隔）', defaultValue: doc ? filesOf(doc).map(f => f.name).join(',') : '' },
    { key: 'status', label: '发布状态', type: 'select', options: ['已发布', '草稿'].map(x => ({ value: x, label: x })), defaultValue: doc ? (doc.status || '已发布') : '已发布' }
  ];
  openForm({
    title: isEdit ? '编辑知识文档' : '新建知识文档',
    fields, values: doc ? { ...doc, tagsText: (doc.tags || []).join(','), filesText: filesOf(doc).map(f => f.name).join(',') } : {},
    submitText: isEdit ? '保存修改' : '创建文档',
    onSubmit(data, close) {
      const tags = String(data.tagsText || '').split(/[,，\s]+/).filter(Boolean);
      const files = String(data.filesText || '').split(/[,，]+/).map(s => s.trim()).filter(Boolean).map(name => ({ name, size: '1.6 MB' }));
      if (isEdit) {
        const cur = getDoc(doc.id);
        const versions = versionsOf(cur).slice();
        const minor = versions.length;
        versions.push({ version: `V1.${minor}`, editor: me(), time: new Date().toISOString(), note: '文档内容更新' });
        const patch = {
          title: data.title, category: data.category, tags,
          summary: data.summary, content: data.content, status: data.status,
          files, versions, updatedAt: new Date().toISOString()
        };
        Biz.update('knowledgeDocs', doc.id, patch);
        Biz.audit('知识', `编辑知识文档「${data.title}」`);
        UI.toast('文档已保存，版本记录已更新');
        close();
        refreshPage && refreshPage();
      } else {
        const record = Biz.create('knowledgeDocs', {
          title: data.title, category: data.category, tags,
          summary: data.summary, content: data.content, status: data.status,
          author: me(), views: 0, downloads: 0, favorites: 0, favoriteUsers: [],
          files: files.length ? files : [{ name: `${data.title}.pdf`, size: '1.6 MB' }],
          versions: [{ version: 'V1.0', editor: me(), time: new Date().toISOString(), note: '文档创建' }],
          comments: []
        });
        Biz.notify({ type: '知识', title: `新文档发布：${record.title}`, detail: `${me()} 发布了${record.category}文档`, link: '/knowledge' });
        UI.toast('文档创建成功');
        close();
        refreshPage && refreshPage();
        setTimeout(() => openDetail(record.id, ctx, refreshPage), 260);
      }
    }
  });
}

/* ---------------- 页面 ---------------- */
function render(ctx = {}) {
  const state = { tab: 'latest', cat: '全部', kw: '', sort: 'latest', page: 1 };
  return `<div class="page kn-page" data-init-cat="全部">
    <div class="page-head kn-head">
      <div>
        <div class="page-title">知识文档中心</div>
        <div class="page-desc">基于业务中台的知识资产库：制度流程、项目案例、解决方案、白皮书等正式文档在线管理，支持版本、评论与权限控制</div>
      </div>
      <div class="spacer"></div>
      <div class="search-box kn-head-search">${icon('search', 15)}<input data-kn-search placeholder="搜索文档标题 / 标签 / 作者 / 正文"></div>
      <button class="btn" data-kn-mine>${icon('user', 14)} 我的文档</button>
      <button class="btn btn-primary" data-kn-create>${icon('plus', 14)} 新建文档</button>
    </div>
    <div class="grid-main-side kn-layout">
      <div class="kn-main">
        <aside class="card kn-tree">
          <div class="card-head"><div class="card-title">知识分类</div><div class="card-extra"><span class="text-3 f11">${docsAll().length} 篇</span></div></div>
          <div class="kn-tree-list">
            ${[{ name: '全部', count: docsAll().length }].concat(categoriesWithCount()).map(c => {
              const meta = c.name === '全部' ? { icon: 'layers', cls: 'blue' } : catMeta(c.name);
              return `<div class="kn-tree-item ${c.name === '全部' ? 'active' : ''}" data-cat="${esc(c.name)}">
                <span class="kn-tree-ico ${meta.cls}">${icon(meta.icon, 14)}</span>
                <span class="kn-tree-name">${esc(c.name)}</span><span class="kn-tree-count">${c.count}</span>
              </div>`;
            }).join('')}
          </div>
          <div class="kn-tree-foot">
            <div class="kn-storage-head"><span>${icon('database', 13)} 知识库存储</span><b>${docsAll().length} 篇 · ${(docsAll().length * 1.6).toFixed(1)} MB</b></div>
            ${UI.progress(Math.min(100, docsAll().length * 6))}
            <div class="kn-storage-tip">业务中台实时数据 · 支持版本与评论</div>
          </div>
        </aside>
        <section class="card kn-list-card">
          <div class="widget-head-tabs">
            <div class="card-title">文档列表</div>
            <div class="tabs" id="knTabs">
              <div class="tab active" data-kn-tab="latest">最新文档</div>
              <div class="tab" data-kn-tab="hot">最热文档</div>
              <div class="tab" data-kn-tab="fav">我的收藏<span class="tab-count" id="knFavTabCount">${docsAll().filter(isFav).length}</span></div>
              <div class="tab" data-kn-tab="mine">我的文档<span class="tab-count">${docsAll().filter(d => d.author === me()).length}</span></div>
            </div>
            <div class="card-extra">${UI.refreshIcon('data-kn-refresh')}</div>
          </div>
          ${toolbarHTML(state)}
          <div id="knListWrap"></div>
        </section>
      </div>
      <div>${sideHTML()}</div>
    </div>
  </div>`;
}

/* ---------------- 交互 ---------------- */
function mount(ctx) {
  const root = document.querySelector('.kn-page');
  if (!root) return;
  const state = { tab: 'latest', cat: '全部', kw: '', sort: 'latest', page: 1 };
  const listWrap = root.querySelector('#knListWrap');
  const tabsBox = root.querySelector('#knTabs');
  const searchInput = root.querySelector('[data-kn-search]');
  const refreshPage = () => ctx.refresh();
  const drawList = () => {
    listWrap.innerHTML = listWrapHTML(state);
    const result = root.querySelector('#knResult');
    const rows = filterDocs(state);
    const catLabel = state.cat === '全部' ? '全部文档' : state.cat;
    if (result) result.innerHTML = `${state.kw ? `关键词「<b class="text-primary">${esc(state.kw)}</b>」 · ` : ''}${catLabel} · 共 <b>${rows.length}</b> 篇文档`;
    const favCount = root.querySelector('#knFavTabCount');
    if (favCount) favCount.textContent = docsAll().filter(isFav).length;
    root.querySelectorAll('[data-cat]').forEach(item => {
      const name = item.dataset.cat;
      const cnt = item.querySelector('.kn-tree-count');
      if (cnt) cnt.textContent = name === '全部' ? docsAll().length : docsAll().filter(d => d.category === name).length;
    });
    refreshStats();
  };
  const refreshStats = () => {
    const statsEl = root.querySelector('#knStats');
    if (statsEl) {
      const stats = statsEl.querySelector('.kn-stat-grid');
      if (stats) stats.outerHTML = statsHTML();
    }
    drawChart();
  };
  const drawChart = () => {
    const cats = categoriesWithCount();
    C.render('knCatChart', C.donut({
      data: cats.map(c => ({ name: c.name, value: c.count })),
      centerText: String(docsAll().length), centerSub: '篇文档',
      radius: ['52%', '76%'], showLegend: true, legendRight: false
    }));
  };

  /* 页签 / 分类 / 排序 / 搜索 */
  tabsBox.addEventListener('click', (e) => {
    const tab = e.target.closest('[data-kn-tab]');
    if (!tab || tab.dataset.knTab === state.tab) return;
    state.tab = tab.dataset.knTab;
    state.page = 1;
    tabsBox.querySelectorAll('.tab').forEach(t => t.classList.toggle('active', t === tab));
    drawList();
  });
  root.querySelectorAll('[data-cat]').forEach(item => item.addEventListener('click', () => {
    state.cat = item.dataset.cat;
    state.page = 1;
    root.querySelectorAll('[data-cat]').forEach(x => x.classList.toggle('active', x === item));
    drawList();
  }));
  let searchTimer = null;
  searchInput.addEventListener('input', () => {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => { state.kw = searchInput.value; state.page = 1; drawList(); }, 200);
  });
  root.querySelector('[data-kn-sort]')?.addEventListener('change', (e) => {
    state.sort = e.target.value; state.page = 1; drawList();
  });

  /* 列表委托 */
  listWrap.addEventListener('click', (e) => {
    const tag = e.target.closest('[data-doc-tag]');
    if (tag) {
      e.stopPropagation();
      state.kw = tag.dataset.docTag;
      searchInput.value = state.kw;
      state.page = 1;
      drawList();
      return;
    }
    const fav = e.target.closest('[data-fav]');
    if (fav) {
      e.stopPropagation();
      const doc = getDoc(fav.dataset.fav);
      if (!doc) return;
      const list = favUsers(doc).slice();
      const idx = list.indexOf(me());
      if (idx >= 0) list.splice(idx, 1); else list.push(me());
      Biz.update('knowledgeDocs', doc.id, { favoriteUsers: list, favorites: Math.max(0, (doc.favorites || 0) + (idx >= 0 ? -1 : 1)) });
      Biz.audit('知识', `${idx >= 0 ? '取消收藏' : '收藏'}文档「${doc.title}」`);
      UI.toast(idx >= 0 ? '已取消收藏' : '已收藏该文档');
      drawList();
      return;
    }
    const dl = e.target.closest('[data-download]');
    if (dl) {
      e.stopPropagation();
      const doc = getDoc(dl.dataset.download);
      if (!doc) return;
      Biz.update('knowledgeDocs', doc.id, { downloads: (doc.downloads || 0) + 1 });
      Biz.audit('下载', `下载知识文档「${doc.title}」`);
      UI.toast(`开始下载：${doc.title}.pdf`);
      drawList();
      return;
    }
    const row = e.target.closest('[data-doc-id]');
    if (row) openDetail(row.dataset.docId, ctx, refreshPage);
  });
  listWrap.addEventListener('click', (e) => {
    const pg = e.target.closest('.pager .pg');
    if (!pg || pg.classList.contains('disabled') || pg.classList.contains('active')) return;
    const p = Number(pg.dataset.page);
    if (p > 0) { state.page = p; drawList(); }
  });

  /* 右侧：标签 / 热门文档 / 专家 */
  root.querySelectorAll('[data-map-tag]').forEach(tag => tag.addEventListener('click', () => {
    state.kw = tag.dataset.mapTag;
    searchInput.value = state.kw;
    state.page = 1;
    drawList();
  }));
  root.querySelectorAll('[data-open-doc]').forEach(el => el.addEventListener('click', () => openDetail(el.dataset.openDoc, ctx, refreshPage)));
  root.querySelectorAll('[data-expert]').forEach(btn => {
    let followed = false;
    btn.addEventListener('click', () => {
      followed = !followed;
      btn.classList.toggle('on', followed);
      btn.innerHTML = followed ? `${icon('check', 12)} 已关注` : `${icon('plus', 12)} 关注`;
      UI.toast(followed ? `已关注专家「${btn.dataset.expert}」，其新文档将推送给你` : `已取消关注「${btn.dataset.expert}」`);
    });
  });
  root.querySelector('[data-kn-expert]')?.addEventListener('click', () => UI.toast('知识贡献榜：按文档贡献、浏览量、下载量综合排名'));

  /* 头部操作 */
  root.querySelector('[data-kn-create]').addEventListener('click', () => {
    if (!Biz.can('knowledge')) { UI.toast('当前角色无知识文档编辑权限', 'error'); return; }
    openDocForm(null, ctx, refreshPage);
  });
  root.querySelector('[data-kn-mine]').addEventListener('click', () => {
    const tab = tabsBox.querySelector('[data-kn-tab="mine"]');
    if (tab) tab.click();
  });
  root.querySelector('[data-kn-export]')?.addEventListener('click', () => {
    const rows = filterDocs(state);
    if (!rows.length) { UI.toast('当前列表暂无可导出的数据', 'warn'); return; }
    const head = ['文档编号', '标题', '分类', '作者', '状态', '浏览量', '下载量', '收藏量', '更新时间'];
    const csv = '\ufeff' + [head, ...rows.map(d => [d.id, d.title, d.category, d.author, d.status || '已发布', d.views || 0, d.downloads || 0, d.favorites || 0, fmtD(d.updatedAt || d.createdAt)])]
      .map(cols => cols.map(c => `"${String(c == null ? '' : c).replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `中建数智平台_知识文档_${UI.fmtDate(new Date(), 'YYYY-MM-DD')}.csv`;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1200);
    Biz.audit('导出', `导出知识文档 ${rows.length} 篇`);
    UI.toast(`已导出 ${rows.length} 篇文档`);
  });
  root.querySelector('[data-kn-refresh]')?.addEventListener('click', () => { UI.toast('知识库已刷新'); drawList(); });

  drawList();
  drawChart();

  /* 深链：/knowledge?doc=xxx 直接打开文档详情 */
  const deepId = ctx.query && ctx.query.doc;
  if (deepId) {
    const doc = getDoc(deepId);
    if (doc) setTimeout(() => openDetail(doc.id, ctx, refreshPage), 220);
  }
}

export default { render, mount, manualTabs: true };
