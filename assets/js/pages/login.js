/* ============================================================
   中建数智平台 · 登录页
   ============================================================ */
import { icon } from '../core/icons.js';
import { PLATFORM } from '../core/db.js';

const LOGO = `<svg viewBox="0 0 24 24" fill="none"><path d="M4 19.5V8.6L12 4.5l8 4.1v10.9" stroke="#fff" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/><path d="M8 11v8.5M12 9.2v10.3M16 11v8.5" stroke="#fff" stroke-width="1.7" stroke-linecap="round"/><path d="M2.8 19.5h18.4" stroke="#fff" stroke-width="1.7" stroke-linecap="round"/></svg>`;

const SKYLINE = `<svg class="login-skyline" viewBox="0 0 1440 260" preserveAspectRatio="none" aria-hidden="true">
  <g fill="rgba(120,190,255,.07)">
    <path d="M0 260V150h40v-26h30v-40h36v40h22v66h30V96h48v-40h12V22h16v34h12v40h44v104h34v-58h28v-30h40v30h24v58h30V120h44V84h30v36h34v92h26v-40h46v40h24v-70h42v70h28v-36h50v36h30v-92h40v92h34v-46h46v46h28v-66h40v66h44v-22h28v22h40v-80h36v80h30v-40h34v40h26v-58h40v58h34v-30h44v30h28v-70h36v70h34v110H0z"/>
  </g>
  <g fill="rgba(120,190,255,.055)">
    <path d="M80 260v-42h18v-12h8v12h14v42h24v-64h22v-16h10v16h16v64h26v-38h18v38h22v-76h24v76h30v-28h14v28h26v-50h20v50h26v-40h18v40h24v-56h22v56h28v-34h18v34h26v-62h20v62h24v-42h16v42h26v-30h18v30h24v-48h20v48h26v-36h18v36h26v-58h22v58h26v-42h18v42h24v-36h20v36z"/>
  </g>
  <g stroke="rgba(140,200,255,.12)" stroke-width="1">
    <path d="M110 260V196M470 260V160M980 260V185M1280 260V205"/>
  </g>
</svg>`;

const FEATURES = [
  { icon: 'workflow', title: '六大引擎底座', desc: '流程 / 表单 / 门户 / 建模 / 报表 / 集成' },
  { icon: 'layout-dashboard', title: '全业务门户', desc: '市场 · 销售 · 采购 · 合同 · 项目 · 客服' },
  { icon: 'brain-circuit', title: '智能数据洞察', desc: 'AI 分析 · 风险预警 · 经营决策' },
  { icon: 'shield', title: '安全可信', desc: '三级等保 · 分级授权 · 全程审计' }
];

export default {
  render(ctx) {
    return `<div class="login-page">
      <div class="login-bg">
        <div class="lg-glow g1"></div><div class="lg-glow g2"></div><div class="lg-glow g3"></div>
        <div class="lg-grid"></div>
        <svg class="lg-lines" viewBox="0 0 1440 900" preserveAspectRatio="none">
          <defs>
            <linearGradient id="lgline" x1="0" y1="1" x2="1" y2="0">
              <stop offset="0" stop-color="rgba(90,170,255,0)"></stop>
              <stop offset=".5" stop-color="rgba(110,190,255,.5)"></stop>
              <stop offset="1" stop-color="rgba(90,170,255,0)"></stop>
            </linearGradient>
          </defs>
          <path d="M-100 850 C 300 700, 500 350, 820 250 S 1250 180, 1560 60" stroke="url(#lgline)" stroke-width="1.2" fill="none"></path>
          <path d="M-100 920 C 350 780, 620 470, 980 360 S 1320 260, 1560 160" stroke="url(#lgline)" stroke-width=".8" fill="none" opacity=".7"></path>
          <path d="M-60 760 C 260 640, 460 280, 760 190 S 1200 110, 1500 0" stroke="url(#lgline)" stroke-width=".6" fill="none" opacity=".5"></path>
        </svg>
        ${SKYLINE}
      </div>

      <header class="login-header">
        <div class="login-brand">
          <div class="login-logo">${LOGO}</div>
          <div>
            <div class="login-brand-name">中建数智平台</div>
            <div class="login-brand-en">CSCEC DIGITAL INTELLIGENCE PLATFORM</div>
          </div>
        </div>
        <div class="login-header-right">
          <span class="login-lang">${icon('globe', 14)} 简体中文 ${icon('chevron-down', 11)}</span>
          <span class="login-header-sep"></span>
          <span class="login-header-link">${icon('circle-help', 14)} 帮助中心</span>
        </div>
      </header>

      <div class="login-hero">
        <div class="login-hero-copy">
          <div class="hero-eyebrow"><span class="hero-line"></span>全程数字化 · 智能化运营</div>
          <h1 class="hero-title">数字建造<br><span>智慧运营</span></h1>
          <p class="hero-desc">面向中国建筑集团的一体化数字运营中枢，<br>以流程为血脉、以数据为引擎，连接市场、销售、采购、<br>合同、项目、客服、人事、财务、行政全业务过程。</p>
          <div class="hero-features">
            ${FEATURES.map(f => `<div class="hero-feature"><div class="hf-ico">${icon(f.icon, 18)}</div><div><div class="hf-title">${f.title}</div><div class="hf-desc">${f.desc}</div></div></div>`).join('')}
          </div>
          <div class="hero-stats">
            <div class="hs-item"><div class="hs-value">77<span>+</span></div><div class="hs-label">业务应用模块</div></div>
            <div class="hs-item"><div class="hs-value">22<span>+</span></div><div class="hs-label">标准流程模板</div></div>
            <div class="hs-item"><div class="hs-value">6<span>大</span></div><div class="hs-label">低代码引擎</div></div>
            <div class="hs-item"><div class="hs-value">100<span>%</span></div><div class="hs-label">业务全程在线</div></div>
          </div>
        </div>

        <div class="login-card-wrap">
          <div class="login-card">
            <div class="login-card-top">
              <div class="login-welcome">欢迎登录</div>
              <div class="login-sub">${PLATFORM.slogan} · 统一身份认证</div>
              <div class="login-lang-inline">简体中文 ${icon('chevron-down', 11)}</div>
            </div>
            <form class="login-form" id="loginForm" autocomplete="off">
              <div class="lf-field">
                <span class="lf-icon">${icon('user', 17)}</span>
                <input id="loginName" name="loginName" type="text" value="admin" placeholder="请输入登录名" spellcheck="false">
                <span class="lf-clear" id="clearName">${icon('circle-x', 14)}</span>
              </div>
              <div class="lf-field">
                <span class="lf-icon">${icon('lock', 17)}</span>
                <input id="loginPwd" name="loginPwd" type="password" value="123456" placeholder="请输入登录密码">
                <button type="button" class="lf-eye" id="togglePwd" title="显示/隐藏密码">${icon('eye', 15)}</button>
              </div>
              <div class="lf-options">
                <label class="checkbox"><input type="checkbox" id="rememberName" checked><span>记住账号</span></label>
                <label class="checkbox"><input type="checkbox" id="rememberPwd"><span>记住密码</span></label>
                <span class="lf-forgot" id="forgotPwd">忘记密码？</span>
              </div>
              <button type="submit" class="login-btn" id="loginBtn">
                <span class="login-btn-text">登 录</span>
                <span class="login-btn-loading hidden"><i class="login-spinner"></i>正在登录…</span>
              </button>
              <div class="login-error" id="loginError"></div>
            </form>
            <div class="login-demo">
              <span class="login-demo-tag">演示环境</span>
              演示账号 <b>admin</b> · 密码 <b>123456</b>（可填写任意账号密码体验）
            </div>
            <div class="login-card-foot">
              <span>${icon('shield', 12)} 三级等保认证</span>
              <span>${icon('link', 12)} 支持 SSO 单点登录</span>
              <span>${icon('smartphone', 12)} 移动端扫码</span>
            </div>
          </div>
          <div class="login-copyright">${PLATFORM.copyright} · 推荐使用 Chrome 浏览器访问</div>
        </div>
      </div>

      <footer class="login-footer">
        <div class="lf-left">中建数智科技有限公司 · 数字建造与智慧运营研究中心</div>
        <div class="lf-right">
          <span>服务热线：400-880-6688</span><i></i><span>京ICP备 2026006688号</span><i></i><span>隐私政策</span>
        </div>
      </footer>
    </div>`;
  },

  mount(ctx) {
    const form = document.querySelector('#loginForm');
    const nameInput = document.querySelector('#loginName');
    const pwdInput = document.querySelector('#loginPwd');
    const btn = document.querySelector('#loginBtn');
    const errEl = document.querySelector('#loginError');

    document.querySelector('#clearName')?.addEventListener('click', () => { nameInput.value = ''; nameInput.focus(); });
    document.querySelector('#togglePwd')?.addEventListener('click', () => {
      pwdInput.type = pwdInput.type === 'password' ? 'text' : 'password';
    });
    document.querySelector('#forgotPwd')?.addEventListener('click', () => {
      ctx.modal({
        title: '找回密码', size: 'sm',
        body: `<div class="notice-bar">${'请联系平台管理员重置密码，或通过已绑定的手机号进行短信验证。'}</div>
          <div class="mt16">${'管理员邮箱：admin@demo.com<br>服务热线：400-880-6688 转 3'}</div>`,
        foot: `<button class="btn btn-primary" data-close>我知道了</button>`
      });
    });

    const showError = (msg) => {
      errEl.textContent = msg;
      errEl.classList.add('show');
      form.classList.add('shake');
      setTimeout(() => form.classList.remove('shake'), 420);
    };

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      errEl.classList.remove('show');
      const loginId = nameInput.value.trim();
      const pwd = pwdInput.value.trim();
      if (!loginId) { showError('请输入登录名'); nameInput.focus(); return; }
      if (!pwd) { showError('请输入登录密码'); pwdInput.focus(); return; }
      btn.classList.add('loading');
      btn.querySelector('.login-btn-text').classList.add('hidden');
      btn.querySelector('.login-btn-loading').classList.remove('hidden');
      setTimeout(() => {
        const r = ctx.store.login(loginId, pwd);
        if (r.ok) {
          ctx.toast(`欢迎回来，${ctx.store.user.name}`);
          ctx.navigate('/workbench');
          setTimeout(() => location.reload(), 60);
        } else {
          btn.classList.remove('loading');
          btn.querySelector('.login-btn-text').classList.remove('hidden');
          btn.querySelector('.login-btn-loading').classList.add('hidden');
          showError(r.message);
        }
      }, 620);
    });
  }
};
