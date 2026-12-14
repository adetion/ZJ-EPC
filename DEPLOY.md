# 中建数智平台 · 部署说明（线上环境）

## 一、访问地址

| 项目 | 地址 |
| --- | --- |
| 平台访问 | **https://zj.demo.wop.cc** |
| 登录账号 | `admin`（任意非空账号密码均可登录） |
| 登录密码 | `123456` |
| HTTP 跳转 | http://zj.demo.wop.cc → 301 → https://zj.demo.wop.cc（已开启 HSTS） |

## 二、服务器信息

| 项目 | 值 |
| --- | --- |
| 服务器 IP | 39.105.141.12 |
| SSH 端口 | 2222 |
| 系统 | Alibaba Cloud Linux 4（宝塔 Linux 面板 11.8.1 + Nginx 1.30.2） |
| 站点根目录 | `/www/wwwroot/zj.demo.wop.cc` |
| 运行用户 | `www:www` |
| 站点管理方式 | 独立 Nginx vhost（`/www/server/panel/vhost/nginx/zj.demo.wop.cc.conf`） |
| SSL 证书 | Let's Encrypt（ECDSA，`/www/server/panel/vhost/cert/zj.demo.wop.cc/`） |
| 证书有效期 | 2026-11-18 ～ 2027-02-16（acme.sh 自动续期并 reload） |
| 强制 HTTPS | 已开启（80 端口 301 → 443，含 HSTS） |

## 三、宝塔面板管理

1. 登录宝塔面板：`https://39.105.141.12:8567/adetion`（面板启用 SSL，浏览器提示自签名证书时选择继续访问）
   - 面板已开启「User-Agent 验证」，请使用正常浏览器访问；命令行 curl 需带浏览器 UA。
   - 若忘记面板账号密码：SSH 登录服务器后执行 `bt`，选择 `5` 修改面板密码、`6` 修改用户名。
2. 站点采用**独立 Nginx vhost 配置**（宝塔站点列表中未登记，避免面板模板覆盖静态 SPA 配置）：
   - 配置文件：`/www/server/panel/vhost/nginx/zj.demo.wop.cc.conf`；
   - SSL 证书/私钥：`/www/server/panel/vhost/cert/zj.demo.wop.cc/`；
   - 日志：`/www/wwwlogs/zj.demo.wop.cc.log`、`zj.demo.wop.cc.error.log`。
3. 面板 → **文件**：可在线浏览/编辑 `/www/wwwroot/zj.demo.wop.cc` 下的站点文件（纯静态 SPA 无需 PHP/数据库）。
4. 面板 → **计划任务**：系统已有 acme.sh 续期任务（每日 5/11/17/23 点），无需额外配置。

## 四、更新发布流程

```bash
# 本地重新打包（项目根目录）
tar -czf /tmp/zj_platform.tar.gz index.html assets favicon.ico robots.txt

# 上传并解压（SSH 2222）
scp -P 2222 /tmp/zj_platform.tar.gz root@39.105.141.12:/root/
ssh -p 2222 root@39.105.141.12
cd /www/wwwroot/zj.demo.wop.cc
rm -rf assets index.html favicon.ico robots.txt
tar -xzf /root/zj_platform.tar.gz -C /www/wwwroot/zj.demo.wop.cc
find . ! -name '.user.ini' -exec chown www:www {} + 2>/dev/null || true
```

> 站点为纯静态 SPA（hash 路由），更新文件后无需重启 Nginx；浏览器强刷（Ctrl/⌘+Shift+R）即可生效。
>
> 本版本已内置「业务中台」：95 条业务流程、9 大业务看板、单项目全业务工作台（项目卡片 20 页签 + 全动态交互甘特图）、公文/档案、动态表单/门户/建模/报表运行时、权限/审计/通知，所有业务页面均为真实可操作功能（数据持久化在浏览器 localStorage，重置演示数据后恢复初始化种子）。

## 五、演示数据改名规则（本版本）

- 全站 34 个演示人名均已改为新名字（含个人门户、待办、审批、排行榜、专家库、组织人员、审计日志等全部场景）。
- 原域名 `cscec.com` 及其变体（`cscec3b.com`、`cscec8b.com`、`cscec-digital.com` 等，共 55 处，含邮箱与集成接口 URL）统一替换为 **demo.com**。
- 主要账号改名对照：

| 原姓名 | 新姓名 | 原姓名 | 新姓名 |
| --- | --- | --- | --- |
| 杨文元 | 陈一凡 | 包卫红 | 冯建华 |
| 王启航 | 林俊豪 | 李丽琴 | 周婉婷 |
| 张晨程 | 许博文 | 朱建文 | 高远志 |
| 王欣畅 | 邓雨欣 | 孙云海 | 蒋一鸣 |
| 王晓丽 | 何雅静 | 陈晓丽 | 苏婉清 |
| 赵华 | 郑晓峰 | 叶柯 | 韩思远 |
| 方勇亮 | 罗子昂 | 董琛 | 唐若琳 |
| 李思远 | 邵俊杰 | 朱雄文 | 曹振宇 |
| 张海扬 | 彭浩宇 | 其余 17 个演示/候选人名 | 亦已逐一改名 |

## 六、验收记录（线上实测）

- `http://` 自动 301 跳转 `https://`（含 HSTS，`max-age=31536000`）；
- TLS 1.2/1.3、ECDSA 证书、`Verify return code: 0 (ok)`；
- 29 条路由全部正常，无 console 错误、无资源 404、无占位页；
- 页面内容中旧人名 0 处、旧域名 `cscec.com` 0 处，`demo.com` 邮箱正常展示；
- 站点目录属主 `www:www`，Nginx 配置校验通过，SSL 自动续期任务正常。

---

## 移动端两个独立 App 部署（uni-app H5）

| 站点 | 域名 | 根目录 | 说明 |
| --- | --- | --- | --- |
| 领导决策驾驶舱 | jsc.zj.demo.wop.cc | `/www/wwwroot/jsc.zj.demo.wop.cc` | 按域名自动进入领导端 |
| 项目管理中心 | xm.zj.demo.wop.cc | `/www/wwwroot/xm.zj.demo.wop.cc` | 按域名自动进入项目端 |

1. 构建（本地）：
   ```bash
   cd uni-app
   npm install
   npx uni build          # 产物 dist/build/h5
   ```
2. 上传并解压同一份产物到两个站点根目录，属主 `www:www`。
3. Nginx 站点已配置：
   - 80 端口：ACME 验证路径 + 301 跳转 HTTPS；
   - 443 端口：SSL（Let's Encrypt ECC，acme.sh 自动续期）+ 静态缓存协商 + SPA try_files。
   - 配置文件：`/www/server/panel/vhost/nginx/jsc.zj.demo.wop.cc.conf`、`/www/server/panel/vhost/nginx/xm.zj.demo.wop.cc.conf`。
4. 证书：`/www/server/panel/vhost/cert/jsc.zj.demo.wop.cc/`、`/www/server/panel/vhost/cert/xm.zj.demo.wop.cc/`，有效期至 2027-02 中旬，`acme.sh --cron` 自动续期并 reload nginx。


---

## 域名迁移记录（2026-11-19）

| 应用 | 新域名（唯一启用） | 旧域名 |
| --- | --- | --- |
| 中建数智平台 | **https://zj.demo.wop.cc** | demo.zj.wop.cc（已停用） |
| 领导决策驾驶舱 | **https://jsc.zj.demo.wop.cc** | demo.jsc.zj.wop.cc（已停用） |
| 项目管理中心 | **https://xm.zj.demo.wop.cc** | demo.xm.zj.wop.cc（已停用） |

- 三个旧域名已从 Nginx 站点配置移除、站点目录/证书/acme 记录已删除，旧域名 HTTP/HTTPS 均返回 **410 Gone**（不跳转、不保留旧入口）。
- 新旧站点文件、旧 Nginx 配置及证书迁移前备份：服务器 `/root/domain-migration-backup-20261119.tar.gz`。
- 新证书由 acme.sh 重新签发：`/www/server/panel/vhost/cert/zj.demo.wop.cc/`、`jsc.zj.demo.wop.cc/`、`xm.zj.demo.wop.cc/`。
