# 飞牛音乐 (fnOS Music) for MyGo Music

一个 [MyGo Music](https://github.com/egoist/mygo-music) 插件，把飞牛 OS 的「飞牛音乐」接到播放器里。

## 功能

- 首页：最近添加、专辑、艺术家、播放列表
- 歌曲、专辑、艺术家、播放列表的完整浏览
- 搜索歌曲、专辑、艺术家、播放列表，并带搜索建议
- 喜欢/取消喜欢歌曲（与服务器同步）
- 最近播放
- 歌词（LRC）
- 直接播放服务器上的原始音频（MP3、FLAC、WAV、OGG、M4A、AAC）
- 新建、重命名、删除播放列表，添加/移除歌曲

## 安装

### 从 GitHub 安装

仓库：https://github.com/yusgsysh/mygo-music-fnos-plugin

在 MyGo Music 的「设置 → 插件 → +」中填入：

```
yusgsysh/mygo-music-fnos-plugin
```

或直接打开安装链接：

```
mygo-music://install-plugin?repo=yusgsysh/mygo-music-fnos-plugin
```

### 从本机安装

把本目录放进 MyGo Music 的插件目录：

```
Settings > Plugins > + > Show Plugins Folder
```

然后在插件设置里填写：

| 设置 | 说明 |
| --- | --- |
| Server | 飞牛音乐地址，例如 `https://fnos.example.com`。不要带 `/music/login`。 |
| Username | 飞牛音乐用户名 |
| Password | 飞牛音乐密码 |

填好后在插件页面点登录即可。插件会在第一次用到时自动登录，会话过期后也会自动重新登录。

## 说明

飞牛音乐的 API 位于 `/music/api/v1`。它的每个请求都要带一个 `authx` 签名头，登录后的会话保存在 `music-token` Cookie 里；这个插件把两者都按网页版的方式实现了，所以不需要额外安装任何东西。

- 密码会用 SHA-256 处理后发送，和网页版一致。
- 播放地址是服务器上的原始文件地址，播放时带上会话 Cookie。
- 专辑/艺术家/歌曲封面同样需要会话 Cookie。插件要求 MyGo Music 0.1.19 或更新版本，通过 `plugin.json` 的 `requestHeaders` 为飞牛服务器的封面发送带 `music-token` 的 `Cookie`，封面可以正常显示。
- `permissions.network` 声明为 `["*"]`：飞牛服务器地址由用户在设置里动态填写，插件无法预先知道需要访问的域名；封面、音频和 API 都使用这个地址。插件只会向当前配置的服务器发送会话凭证。

## 封面

`plugin.json` 里声明了：

```json
"requestHeaders": [
  {
    "hosts": ["{setting:server}"],
    "kinds": ["image"],
    "headers": { "cookie": "music-token={storage:token}" }
  }
]
```

- `{setting:server}`：使用监听者填写的飞牛服务器 host。
- `{storage:token}`：每次请求时从插件的登录存储里填入最新 token，token 更新后也会立即生效。
- `kinds: ["image"]`：只用于封面；音频的 Cookie 由 `stream` 自己返回。
- 封面 URL 本身不包含 token，所以保存的歌曲不会留下会话凭证。

需要 MyGo Music 0.1.19 或更新版本。

## 缓存与会话

- 首页、浏览页、专辑、艺术家、播放列表和搜索结果使用 60 秒内存缓存，最多保留 40 个条目；相同请求会共享进行中的分页扫描，失败结果不会缓存。
- 大库按服务器返回的 `total` 逐页读完，不再限制在前 1000 条；播放列表曲目数每批查询 50 个，避免过长的请求 URL。
- 喜欢状态按需扫描收藏分页，找到所有目标歌曲或读完全部收藏后返回；并发查询共享扫描，喜欢/取消喜欢后立即失效。
- 修改播放列表后清除相关列表缓存；退出登录或修改服务器、用户名、密码会清空缓存并使旧登录结果失效。
- 登录使用单次进行中的请求（single-flight）。每个 API 请求固定使用发起时的 token，旧请求的过期响应不会清除新会话；会话过期会自动重新登录并重试一次。

## 开发

插件就是 `plugin.json` 加一个 `index.js`，没有依赖，也没有构建步骤。接口形状见 MyGo Music 的 `internal/music/music.go`。

需要生成发布包时运行 `./scripts/package.js`（需要 Node.js），会创建包含 `plugin.json`、`index.js`、`README.md`、`LICENSE` 和 `locales/` 的 `fnos-music.zip`。
