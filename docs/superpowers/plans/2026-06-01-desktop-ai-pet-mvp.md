# 桌面 AI 宠物 · 第 1 期 MVP 实现计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking. 本会话因后端「1M 上下文」错误暂时无法派生子代理，执行时改用 superpowers:executing-plans（当前会话内串行执行）。

**Goal:** 交付一只能在 macOS 桌面上自由走动、可被逗弄、能流式聊天（接 Anthropic Claude）、带基础数值与时间衰减、数据本地持久化的小黄人风格 3D 桌宠。

**Architecture:** Electron 双进程。主进程（Node）= 外壳（透明穿透窗口 / 托盘）+ 宠物大脑（纯逻辑 StateEngine）+ AI 服务层（AIProvider 接口 + AnthropicAdapter）+ 本地存储（better-sqlite3）+ 钥匙串密钥（safeStorage）。渲染进程（Chromium + React）= three.js 程序化小黄人 + 动画状态机 + 移动系统 + 聊天/设置面板。两者经 contextBridge + 类型化 IPC 通信。纯逻辑（数值、移动数学、动画选择、提示词拼装、存储）走 TDD；外壳/3D/React 走冒烟 + 人工目测（依 spec §16）。

**Tech Stack:** TypeScript · Electron · electron-vite · React · three.js · better-sqlite3 · @anthropic-ai/sdk · vitest。

**关键决策（本次确定）：** 外形＝程序化小黄人（three.js 基本几何体，零外部资产）；首发厂商＝Anthropic / Claude（`AIProvider` 接口保持可替换，第 2 期再加多厂商）；单份计划覆盖整个第 1 期 MVP。

**执行期修订（实际实现对本计划的偏离，均已验证）：**
1. **存储 better-sqlite3 → `node:sqlite`**：better-sqlite3 12.10（最新版）无法对 Electron 42 的 V8 14.8 编译（V8 新增必填 `tag` 参数、`SetNativeDataProperty` 重载变更，源码编译 10 errors）。改用 Node 内置 `node:sqlite`（`DatabaseSync`）：零原生编译，已实测在 Electron 42 主进程（Node 24.15）与系统 Node 24.3 测试环境均可用；`@param` + bare-key + upsert 绑定语义与 better-sqlite3 一致。因此下文 **Task 5/6 的 Store 代码仅需**把 `import Database from 'better-sqlite3'; new Database(path)` 换成 `import { DatabaseSync } from 'node:sqlite'; new DatabaseSync(path)`，其余不变；并删除 `@electron/rebuild` 依赖与 `npm run rebuild` 脚本（Task 1 Step 2/3/7 中相关步骤作废）。Store 层封装，将来可随时换回。
2. **`package.json` 不设 `"type": "module"`**：主/预加载走 electron-vite 默认 CJS 输出，保留 `__dirname` 可用，避免 ESM↔原生模块互操作问题。
3. **pin `vite@7` + `@vitejs/plugin-react@5`**：最新 `vite@8` 与 `electron-vite@5` 的 peer 范围（`vite ^5||^6||^7`）冲突。
4. **React 组件去掉 `: JSX.Element` 返回标注**：React 19 的 `@types/react` 不再暴露全局 `JSX` 命名空间，改用类型推断。

**2026-06-02 执行状态更新：**
- M0-M6 主体已按当前实现完成并提交；早期逐步 commit 未完全按计划中的每个 Step 单独拆分，实际以现有提交历史为准。
- 自动验证已通过：`npm test`（12 files / 41 tests）、`npm run typecheck`、`npm run build`、`npm run dist`。
- 打包产物已验证可通过 macOS `.app` 方式启动：`open dist/mac/bro-pet.app` 后主进程、GPU/Network/Renderer helper 均保持运行。直接执行 `Contents/MacOS/bro-pet` 会触发 `signal 6`，不作为用户真实启动路径。
- 尚需人工确认的项目：桌面视觉/交互细节（透明层、点击穿透、拖拽、托盘菜单）以及真实 Anthropic Key 下的 Claude 流式回复。

**2026-06-02 后续状态同步：**
- MVP 主体与 macOS 文件感知扩展均已实现；额外完成 OpenAI-compatible 供应商配置、文件消费记录、聊天历史持久化、关系成长、性格养成和 prompt 注入。
- 最新自动验证已通过：`npm test`（23 files / 91 tests）、`npm run typecheck`、`npm run build`。
- 计划文档中的逐步 checkbox 未完全反映真实提交节奏；当前以本状态同步、测试结果和源码为准。
- 仍需人工验收：透明层点击穿透、设置/聊天输入在真实桌面环境下无穿透、拖动宠物、文件靠近/拖拽提示、托盘设置/退出、真实第三方模型流式回复。

---

## 文件结构（决策锁定）

```
bro-pet/
├─ package.json                      # 脚本 + 依赖；"main": "out/main/index.js"
├─ tsconfig.json                     # TS 配置（编辑器/类型检查）
├─ electron.vite.config.ts           # electron-vite：main / preload / renderer 三段
├─ vitest.config.ts                  # 测试：默认 node 环境，组件测试用 jsdom
├─ src/
│  ├─ shared/
│  │  └─ types.ts                    # 全局类型 + IPC 频道常量 + window.petApi 形状（契约单一来源）
│  ├─ main/
│  │  ├─ index.ts                    # 主进程入口：建窗、托盘、装配 IPC、tick 循环、生命周期
│  │  ├─ shell/
│  │  │  ├─ window.ts                # 透明 / 无边框 / 置顶 / 点击穿透 的全屏覆盖窗口
│  │  │  └─ tray.ts                  # 托盘菜单（显示/隐藏、退出）
│  │  ├─ brain/
│  │  │  └─ state-engine.ts          # StateEngine：纯函数，数值 + 时间衰减 + 事件
│  │  ├─ persistence/
│  │  │  └─ store.ts                 # better-sqlite3：pet_state / settings 表
│  │  ├─ settings/
│  │  │  └─ secrets.ts               # safeStorage 加密 API Key（密文落 userData，不入库）
│  │  ├─ ai/
│  │  │  ├─ provider.ts              # AIProvider 接口 + ChatOpts + MockProvider + extractTextDelta
│  │  │  ├─ prompt.ts                # 人设 + 系统提示拼装 + 历史窗口
│  │  │  └─ anthropic-adapter.ts     # AnthropicAdapter（流式 + 提示缓存）
│  │  └─ ipc/
│  │     └─ handlers.ts              # 注册所有 IPC handler（装配大脑/存储/AI）
│  ├─ preload/
│  │  └─ index.ts                    # contextBridge 暴露 window.petApi
│  └─ renderer/
│     ├─ index.html
│     ├─ main.tsx                    # React 根
│     ├─ App.tsx                     # 布局：PetCanvas + ChatPanel + SettingsPanel
│     ├─ pet/
│     │  ├─ minion.ts                # buildMinion()：程序化小黄人网格
│     │  ├─ animator.ts              # selectClip()（纯）+ applyClip() 逐帧变换
│     │  ├─ locomotion.ts            # stepLoco()（纯）移动数学 + 撞边
│     │  └─ PetCanvas.tsx            # three.js 挂载、渲染循环、指针命中、穿透切换
│     ├─ chat/
│     │  └─ ChatPanel.tsx            # 流式气泡 + 输入框
│     └─ settings/
│        └─ SettingsPanel.tsx        # Key + 模型设置
└─ tests/
   ├─ state-engine.test.ts
   ├─ store.test.ts
   ├─ provider.test.ts
   ├─ prompt.test.ts
   ├─ animator.test.ts
   ├─ locomotion.test.ts
   ├─ minion.test.ts
   └─ chat-panel.test.tsx
```

每个文件单一职责；纯逻辑（brain / ai / locomotion / animator）不碰系统与网络，可独立单测——这是 spec §16 的最高价值点。

---

## 里程碑总览

- **M0 项目脚手架**（T1）：electron-vite + TS + React + 三段构建跑通，空透明窗口能起。
- **M1 宠物大脑**（T2–T4，TDD）：StateEngine 数值 / 衰减 / 事件。
- **M2 本地存储**（T5–T7）：SQLite 存取 + safeStorage 密钥。
- **M3 外壳与 IPC**（T8–T10）：透明穿透窗口 + 托盘 + contextBridge/IPC。
- **M4 渲染：小黄人 + 动画 + 移动 + 逗弄**（T11–T14）。
- **M5 AI 聊天（接 1 家）**（T15–T20）：接口/Mock → 提示拼装 → Anthropic 适配器 → 流式 IPC + 聊天 UI → 设置面板 → 说话动画 + 断网兜底。
- **M6 集成与打包**（T21–T22）：tick 循环装配 + 生命周期 + electron-builder + 端到端冒烟清单。

每个任务末尾都 commit（frequent commits）。

---

## Task 1: 项目脚手架与工具链（M0）

**Files:**
- Create: `package.json`, `tsconfig.json`, `electron.vite.config.ts`, `vitest.config.ts`
- Create: `src/main/index.ts`, `src/preload/index.ts`, `src/renderer/index.html`, `src/renderer/main.tsx`, `src/renderer/App.tsx`
- Create: `.gitignore`

- [ ] **Step 1: 初始化 npm 与 .gitignore**

`.gitignore`：
```
node_modules/
out/
dist/
*.log
.DS_Store
```

Run: `npm init -y`

- [ ] **Step 2: 安装依赖**

```bash
npm i react react-dom three better-sqlite3 @anthropic-ai/sdk
npm i -D electron electron-vite vite typescript @types/node @types/react @types/react-dom @types/three @types/better-sqlite3 @vitejs/plugin-react vitest jsdom @testing-library/react @testing-library/dom @electron/rebuild
```

注意：`better-sqlite3` 是原生模块，需对齐 Electron 的 Node ABI。安装后运行一次重建（见 Step 7）。Electron 二进制下载走环境里的 `https_proxy`；若超时，设 `ELECTRON_MIRROR=https://npmmirror.com/mirrors/electron/` 后重试。

- [ ] **Step 3: 写 `package.json` 脚本与入口**

把 `package.json` 的顶层字段补成（保留 `npm init` 生成的 name/version/dependencies）：
```json
{
  "name": "bro-pet",
  "version": "0.1.0",
  "description": "桌面 AI 宠物（小黄人）",
  "main": "out/main/index.js",
  "type": "module",
  "scripts": {
    "dev": "electron-vite dev",
    "build": "electron-vite build",
    "preview": "electron-vite preview",
    "test": "vitest run",
    "test:watch": "vitest",
    "rebuild": "electron-rebuild -f -w better-sqlite3",
    "typecheck": "tsc --noEmit"
  }
}
```

- [ ] **Step 4: 写 `tsconfig.json`**

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "ESNext",
    "moduleResolution": "Bundler",
    "lib": ["ES2022", "DOM", "DOM.Iterable"],
    "jsx": "react-jsx",
    "strict": true,
    "esModuleInterop": true,
    "skipLibCheck": true,
    "resolveJsonModule": true,
    "noUnusedLocals": true,
    "types": ["node"]
  },
  "include": ["src", "tests"]
}
```

- [ ] **Step 5: 写 `electron.vite.config.ts`**

```ts
import { defineConfig, externalizeDepsPlugin } from 'electron-vite'
import react from '@vitejs/plugin-react'
import { resolve } from 'node:path'

export default defineConfig({
  main: {
    plugins: [externalizeDepsPlugin()],
    build: { rollupOptions: { input: { index: resolve(__dirname, 'src/main/index.ts') } } }
  },
  preload: {
    plugins: [externalizeDepsPlugin()],
    build: { rollupOptions: { input: { index: resolve(__dirname, 'src/preload/index.ts') } } }
  },
  renderer: {
    root: resolve(__dirname, 'src/renderer'),
    plugins: [react()],
    build: { rollupOptions: { input: { index: resolve(__dirname, 'src/renderer/index.html') } } }
  }
})
```

- [ ] **Step 6: 写最小主进程 / preload / 渲染入口（先让空窗口能起）**

`src/main/index.ts`：
```ts
import { app, BrowserWindow } from 'electron'
import { join } from 'node:path'

function createWindow(): void {
  const win = new BrowserWindow({
    width: 400,
    height: 400,
    transparent: true,
    frame: false,
    resizable: false,
    webPreferences: { preload: join(__dirname, '../preload/index.js') }
  })
  if (process.env.ELECTRON_RENDERER_URL) {
    win.loadURL(process.env.ELECTRON_RENDERER_URL)
  } else {
    win.loadFile(join(__dirname, '../renderer/index.html'))
  }
}

app.whenReady().then(() => {
  createWindow()
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})
```

`src/preload/index.ts`（先占位，T10 填充）：
```ts
// preload 占位；window.petApi 将在 Task 10 注入
export {}
```

`src/renderer/index.html`：
```html
<!doctype html>
<html>
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>bro-pet</title>
    <style>
      html, body, #root { margin: 0; height: 100%; background: transparent; overflow: hidden; }
    </style>
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="./main.tsx"></script>
  </body>
</html>
```

`src/renderer/main.tsx`：
```tsx
import { createRoot } from 'react-dom/client'
import { App } from './App'

createRoot(document.getElementById('root')!).render(<App />)
```

`src/renderer/App.tsx`：
```tsx
export function App(): JSX.Element {
  return <div style={{ color: '#fff', font: '14px sans-serif' }}>bro-pet booting…</div>
}
```

- [ ] **Step 7: 重建原生模块并冒烟启动**

Run:
```bash
npm run rebuild
npm run dev
```
Expected: 一个 400×400 的透明窗口出现，左上角显示 “bro-pet booting…”。关掉窗口。
（若 `better-sqlite3` 此刻未被引用，rebuild 仍应无错退出。）

- [ ] **Step 8: typecheck + commit**

Run: `npm run typecheck`
Expected: 无报错。
```bash
git add -A
git commit -m "chore: scaffold electron-vite + react + ts (M0)"
```

---

## Task 2: 共享类型 + StateEngine 初始状态（M1）

**Files:**
- Create: `src/shared/types.ts`
- Create: `src/main/brain/state-engine.ts`
- Test: `tests/state-engine.test.ts`

- [ ] **Step 1: 写共享类型（契约单一来源）**

`src/shared/types.ts`：
```ts
export interface PetState {
  mood: number      // 心情 0..100
  energy: number    // 精力 0..100
  satiety: number   // 饱足 0..100
  activity: number  // 活跃度 0..100
  updatedAt: number // epoch ms
}

export type PetEventType = 'pet' | 'feed' | 'chat' | 'drag'
export interface PetEvent { type: PetEventType }

export interface ChatMessage {
  role: 'user' | 'assistant'
  content: string
}

export type AnimationClip = 'idle' | 'walk' | 'happy' | 'talking' | 'petted' | 'sleepy'

export interface PublicSettings {
  model: string
  hasKey: boolean
}

export const IPC = {
  stateGet: 'state:get',
  stateEvent: 'state:event',
  statePush: 'state:push',
  settingsGet: 'settings:get',
  settingsSave: 'settings:save',
  chatStart: 'chat:start',
  chatDelta: 'chat:delta',
  chatDone: 'chat:done',
  petHover: 'pet:hover'
} as const

export interface PetApi {
  getState(): Promise<PetState>
  sendEvent(event: PetEvent): Promise<PetState>
  onState(cb: (s: PetState) => void): () => void
  getSettings(): Promise<PublicSettings>
  saveSettings(input: { model: string; apiKey?: string }): Promise<PublicSettings>
  startChat(messages: ChatMessage[]): Promise<{ id: string }>
  onChatDelta(cb: (p: { id: string; text: string }) => void): () => void
  onChatDone(cb: (p: { id: string; full: string; error?: string }) => void): () => void
  setHover(over: boolean): void
}

declare global {
  interface Window { petApi: PetApi }
}
```

- [ ] **Step 2: 写失败测试（初始状态 + clamp 边界）**

`tests/state-engine.test.ts`：
```ts
import { describe, it, expect } from 'vitest'
import { initialState, STATE_MIN, STATE_MAX } from '../src/main/brain/state-engine'

describe('initialState', () => {
  it('所有数值落在 [0,100] 且带时间戳', () => {
    const s = initialState(1000)
    for (const k of ['mood', 'energy', 'satiety', 'activity'] as const) {
      expect(s[k]).toBeGreaterThanOrEqual(STATE_MIN)
      expect(s[k]).toBeLessThanOrEqual(STATE_MAX)
    }
    expect(s.updatedAt).toBe(1000)
  })
})
```

- [ ] **Step 3: 运行测试确认失败**

Run: `npx vitest run tests/state-engine.test.ts`
Expected: FAIL（`initialState` 未定义 / 模块不存在）。

- [ ] **Step 4: 写最小实现**

`src/main/brain/state-engine.ts`：
```ts
import type { PetState } from '../../shared/types'

export const STATE_MIN = 0
export const STATE_MAX = 100

export const clamp = (v: number): number =>
  Math.max(STATE_MIN, Math.min(STATE_MAX, v))

export function initialState(now: number): PetState {
  return { mood: 70, energy: 80, satiety: 70, activity: 50, updatedAt: now }
}
```

- [ ] **Step 5: 运行测试确认通过**

Run: `npx vitest run tests/state-engine.test.ts`
Expected: PASS。

- [ ] **Step 6: commit**

```bash
git add src/shared/types.ts src/main/brain/state-engine.ts tests/state-engine.test.ts
git commit -m "feat(brain): shared types + StateEngine initial state (M1)"
```

---

## Task 3: StateEngine 时间衰减 `tick`（M1）

**Files:**
- Modify: `src/main/brain/state-engine.ts`
- Test: `tests/state-engine.test.ts`

- [ ] **Step 1: 追加失败测试**

在 `tests/state-engine.test.ts` 末尾追加：
```ts
import { tick } from '../src/main/brain/state-engine'

describe('tick 时间衰减', () => {
  it('一小时后各数值按速率下降', () => {
    const s0 = initialState(0)
    const s1 = tick(s0, 3_600_000) // +1h
    expect(s1.mood).toBe(66)      // 70 - 4
    expect(s1.energy).toBe(74)    // 80 - 6
    expect(s1.satiety).toBe(60)   // 70 - 10
    expect(s1.activity).toBe(42)  // 50 - 8
    expect(s1.updatedAt).toBe(3_600_000)
  })

  it('衰减不会跌破 0', () => {
    const s0 = { mood: 1, energy: 1, satiety: 1, activity: 1, updatedAt: 0 }
    const s1 = tick(s0, 100 * 3_600_000)
    expect(s1.mood).toBe(0)
    expect(s1.satiety).toBe(0)
  })

  it('now 早于 updatedAt 时不增长（钳到 0 小时）', () => {
    const s0 = initialState(5_000_000)
    const s1 = tick(s0, 0)
    expect(s1.mood).toBe(70)
  })
})
```

- [ ] **Step 2: 运行确认失败**

Run: `npx vitest run tests/state-engine.test.ts`
Expected: FAIL（`tick` 未定义）。

- [ ] **Step 3: 实现 `tick`**

在 `src/main/brain/state-engine.ts` 追加：
```ts
// 每小时衰减点数
const DECAY_PER_HOUR = { mood: 4, energy: 6, satiety: 10, activity: 8 } as const

export function tick(state: PetState, now: number): PetState {
  const hours = Math.max(0, (now - state.updatedAt) / 3_600_000)
  return {
    mood: clamp(state.mood - DECAY_PER_HOUR.mood * hours),
    energy: clamp(state.energy - DECAY_PER_HOUR.energy * hours),
    satiety: clamp(state.satiety - DECAY_PER_HOUR.satiety * hours),
    activity: clamp(state.activity - DECAY_PER_HOUR.activity * hours),
    updatedAt: now
  }
}
```

- [ ] **Step 4: 运行确认通过**

Run: `npx vitest run tests/state-engine.test.ts`
Expected: PASS（全部用例）。

- [ ] **Step 5: commit**

```bash
git add src/main/brain/state-engine.ts tests/state-engine.test.ts
git commit -m "feat(brain): time-decay tick"
```

---

## Task 4: StateEngine 事件 `applyEvent`（M1）

**Files:**
- Modify: `src/main/brain/state-engine.ts`
- Test: `tests/state-engine.test.ts`

- [ ] **Step 1: 追加失败测试**

```ts
import { applyEvent } from '../src/main/brain/state-engine'

describe('applyEvent', () => {
  it('先衰减到 now 再施加事件效果（pet 提升心情/活跃）', () => {
    const s0 = initialState(0)
    // 1 小时后被摸：mood 66 -> +12 = 78；activity 42 -> +6 = 48
    const s1 = applyEvent(s0, { type: 'pet' }, 3_600_000)
    expect(s1.mood).toBe(78)
    expect(s1.activity).toBe(48)
  })

  it('feed 提升饱足', () => {
    const s1 = applyEvent(initialState(0), { type: 'feed' }, 0)
    expect(s1.satiety).toBe(95) // 70 + 25
    expect(s1.mood).toBe(75)    // 70 + 5
  })

  it('chat 提升心情/活跃但略降精力', () => {
    const s1 = applyEvent(initialState(0), { type: 'chat' }, 0)
    expect(s1.mood).toBe(76)
    expect(s1.energy).toBe(77)
    expect(s1.activity).toBe(60)
  })

  it('效果钳制在 100 以内', () => {
    const s0 = { mood: 95, energy: 50, satiety: 90, activity: 50, updatedAt: 0 }
    const s1 = applyEvent(s0, { type: 'feed' }, 0)
    expect(s1.satiety).toBe(100)
  })
})
```

- [ ] **Step 2: 运行确认失败**

Run: `npx vitest run tests/state-engine.test.ts`
Expected: FAIL（`applyEvent` 未定义）。

- [ ] **Step 3: 实现 `applyEvent`**

在 `src/main/brain/state-engine.ts` 追加：
```ts
import type { PetEvent } from '../../shared/types'

export function applyEvent(state: PetState, event: PetEvent, now: number): PetState {
  const b = tick(state, now) // 先衰减到 now，再叠加事件
  switch (event.type) {
    case 'pet':
      return { ...b, mood: clamp(b.mood + 12), activity: clamp(b.activity + 6) }
    case 'feed':
      return { ...b, satiety: clamp(b.satiety + 25), mood: clamp(b.mood + 5) }
    case 'chat':
      return { ...b, mood: clamp(b.mood + 6), energy: clamp(b.energy - 3), activity: clamp(b.activity + 10) }
    case 'drag':
      return { ...b, activity: clamp(b.activity + 8), mood: clamp(b.mood + 2) }
  }
}
```

- [ ] **Step 4: 运行确认通过**

Run: `npx vitest run tests/state-engine.test.ts`
Expected: PASS。

- [ ] **Step 5: commit**

```bash
git add src/main/brain/state-engine.ts tests/state-engine.test.ts
git commit -m "feat(brain): applyEvent for pet/feed/chat/drag"
```

---

## Task 5: 本地存储 Store — 迁移 + 状态存取（M2）

**Files:**
- Create: `src/main/persistence/store.ts`
- Test: `tests/store.test.ts`

- [ ] **Step 1: 写失败测试（用 `:memory:`）**

`tests/store.test.ts`：
```ts
import { describe, it, expect } from 'vitest'
import { Store } from '../src/main/persistence/store'

describe('Store 状态存取', () => {
  it('新库 loadState 返回 null', () => {
    const s = new Store(':memory:')
    expect(s.loadState()).toBeNull()
  })

  it('saveState 后 loadState 回读相同值', () => {
    const s = new Store(':memory:')
    const state = { mood: 60, energy: 55, satiety: 40, activity: 30, updatedAt: 12345 }
    s.saveState(state)
    expect(s.loadState()).toEqual(state)
  })

  it('再次 saveState 覆盖（单行）', () => {
    const s = new Store(':memory:')
    s.saveState({ mood: 1, energy: 1, satiety: 1, activity: 1, updatedAt: 1 })
    s.saveState({ mood: 2, energy: 2, satiety: 2, activity: 2, updatedAt: 2 })
    expect(s.loadState()?.mood).toBe(2)
  })
})
```

- [ ] **Step 2: 运行确认失败**

Run: `npx vitest run tests/store.test.ts`
Expected: FAIL（`Store` 不存在）。

- [ ] **Step 3: 实现 Store（状态部分）**

`src/main/persistence/store.ts`：
```ts
import Database from 'better-sqlite3'
import type { PetState } from '../../shared/types'

export class Store {
  private db: Database.Database

  constructor(path: string) {
    this.db = new Database(path)
    this.db.pragma('journal_mode = WAL')
    this.migrate()
  }

  private migrate(): void {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS pet_state (
        id INTEGER PRIMARY KEY CHECK (id = 1),
        mood REAL NOT NULL, energy REAL NOT NULL,
        satiety REAL NOT NULL, activity REAL NOT NULL,
        updated_at INTEGER NOT NULL
      );
      CREATE TABLE IF NOT EXISTS settings (
        key TEXT PRIMARY KEY, value TEXT NOT NULL
      );
    `)
  }

  loadState(): PetState | null {
    const row = this.db.prepare('SELECT * FROM pet_state WHERE id = 1').get() as
      | { mood: number; energy: number; satiety: number; activity: number; updated_at: number }
      | undefined
    if (!row) return null
    return { mood: row.mood, energy: row.energy, satiety: row.satiety, activity: row.activity, updatedAt: row.updated_at }
  }

  saveState(s: PetState): void {
    this.db.prepare(`
      INSERT INTO pet_state (id, mood, energy, satiety, activity, updated_at)
      VALUES (1, @mood, @energy, @satiety, @activity, @updatedAt)
      ON CONFLICT(id) DO UPDATE SET
        mood=@mood, energy=@energy, satiety=@satiety, activity=@activity, updated_at=@updatedAt
    `).run(s)
  }
}
```

- [ ] **Step 4: 运行确认通过**

Run: `npx vitest run tests/store.test.ts`
Expected: PASS。
（若报原生模块 ABI 错误，先 `npm run rebuild`；vitest 用系统 Node 跑测试，一般无需 Electron ABI——如冲突，见 Task 7 备注。）

- [ ] **Step 5: commit**

```bash
git add src/main/persistence/store.ts tests/store.test.ts
git commit -m "feat(persistence): sqlite store with pet_state (M2)"
```

---

## Task 6: Store — 设置键值存取（M2）

**Files:**
- Modify: `src/main/persistence/store.ts`
- Test: `tests/store.test.ts`

- [ ] **Step 1: 追加失败测试**

```ts
describe('Store 设置', () => {
  it('getSetting 缺失返回 null；setSetting 后回读', () => {
    const s = new Store(':memory:')
    expect(s.getSetting('model')).toBeNull()
    s.setSetting('model', 'claude-sonnet-4-6')
    expect(s.getSetting('model')).toBe('claude-sonnet-4-6')
  })

  it('setSetting 覆盖同 key', () => {
    const s = new Store(':memory:')
    s.setSetting('model', 'a')
    s.setSetting('model', 'b')
    expect(s.getSetting('model')).toBe('b')
  })
})
```

- [ ] **Step 2: 运行确认失败**

Run: `npx vitest run tests/store.test.ts`
Expected: FAIL（`getSetting`/`setSetting` 未定义）。

- [ ] **Step 3: 实现设置存取**

在 `Store` 类内追加方法：
```ts
  getSetting(key: string): string | null {
    const row = this.db.prepare('SELECT value FROM settings WHERE key = ?').get(key) as
      | { value: string }
      | undefined
    return row ? row.value : null
  }

  setSetting(key: string, value: string): void {
    this.db.prepare(`
      INSERT INTO settings (key, value) VALUES (?, ?)
      ON CONFLICT(key) DO UPDATE SET value = excluded.value
    `).run(key, value)
  }
```

- [ ] **Step 4: 运行确认通过**

Run: `npx vitest run tests/store.test.ts`
Expected: PASS。

- [ ] **Step 5: commit**

```bash
git add src/main/persistence/store.ts tests/store.test.ts
git commit -m "feat(persistence): settings key-value store"
```

---

## Task 7: API Key 安全存储（safeStorage）（M2）

**Files:**
- Create: `src/main/settings/secrets.ts`

**说明：** `safeStorage` 用系统钥匙串派生的密钥加密；密文写入 `userData/secret.bin`，明文不入库（spec §15）。`safeStorage` 仅在 `app.whenReady()` 后可用，故纯单测不便覆盖——以函数纯化 + 运行期冒烟为主。

- [ ] **Step 1: 实现 secrets 模块**

`src/main/settings/secrets.ts`：
```ts
import { safeStorage } from 'electron'
import { existsSync, readFileSync, writeFileSync, rmSync } from 'node:fs'
import { join } from 'node:path'

function secretPath(userDataDir: string): string {
  return join(userDataDir, 'secret.bin')
}

export function saveApiKey(userDataDir: string, key: string): void {
  if (!key) {
    rmSync(secretPath(userDataDir), { force: true })
    return
  }
  const enc = safeStorage.encryptString(key)
  writeFileSync(secretPath(userDataDir), enc)
}

export function loadApiKey(userDataDir: string): string | null {
  const p = secretPath(userDataDir)
  if (!existsSync(p)) return null
  try {
    return safeStorage.decryptString(readFileSync(p))
  } catch {
    return null
  }
}

export function hasApiKey(userDataDir: string): boolean {
  return existsSync(secretPath(userDataDir))
}
```

- [ ] **Step 2: typecheck（无独立运行期测试）**

Run: `npm run typecheck`
Expected: 无报错。
运行期冒烟在 Task 19（设置面板存 Key）统一验证。

- [ ] **Step 3: commit**

```bash
git add src/main/settings/secrets.ts
git commit -m "feat(settings): encrypt api key via safeStorage"
```

---

## Task 8: 透明 / 穿透 / 置顶 全屏覆盖窗口（M3）

**Files:**
- Create: `src/main/shell/window.ts`
- Modify: `src/main/index.ts`

- [ ] **Step 1: 写窗口工厂**

`src/main/shell/window.ts`：
```ts
import { BrowserWindow, screen } from 'electron'
import { join } from 'node:path'

export function createOverlayWindow(): BrowserWindow {
  const { bounds } = screen.getPrimaryDisplay()
  const win = new BrowserWindow({
    x: bounds.x,
    y: bounds.y,
    width: bounds.width,
    height: bounds.height,
    transparent: true,
    frame: false,
    resizable: false,
    movable: false,
    skipTaskbar: true,
    hasShadow: false,
    alwaysOnTop: true,
    fullscreenable: false,
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      backgroundThrottling: false
    }
  })

  // 默认整窗穿透，鼠标事件转发给桌面；命中宠物像素时由渲染层请求关闭穿透
  win.setIgnoreMouseEvents(true, { forward: true })
  win.setAlwaysOnTop(true, 'screen-saver')
  win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true })

  if (process.env.ELECTRON_RENDERER_URL) {
    win.loadURL(process.env.ELECTRON_RENDERER_URL)
  } else {
    win.loadFile(join(__dirname, '../renderer/index.html'))
  }
  return win
}
```

- [ ] **Step 2: 主进程改用覆盖窗口**

把 `src/main/index.ts` 里 `createWindow` 的实现替换为调用工厂（保留 app 生命周期块）：
```ts
import { app, BrowserWindow } from 'electron'
import { createOverlayWindow } from './shell/window'

let win: BrowserWindow | null = null

function createWindow(): void {
  win = createOverlayWindow()
}

app.whenReady().then(() => {
  createWindow()
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})
```

- [ ] **Step 3: 冒烟启动**

Run: `npm run dev`
Expected: 一个覆盖整屏的**透明**窗口（看不到边框/背景），左上角 “bro-pet booting…” 文字浮在桌面上；鼠标点击文字以外区域应能穿透点到桌面图标。关闭。

- [ ] **Step 4: commit**

```bash
git add src/main/shell/window.ts src/main/index.ts
git commit -m "feat(shell): transparent click-through fullscreen overlay (M3)"
```

---

## Task 9: 系统托盘（M3）

**Files:**
- Create: `src/main/shell/tray.ts`
- Create: `src/main/shell/trayIcon.ts`
- Modify: `src/main/index.ts`

- [ ] **Step 1: 生成一个内置托盘图标（避免外部资产）**

`src/main/shell/trayIcon.ts`（16×16 纯色圆点 PNG，base64 内联）：
```ts
import { nativeImage, type NativeImage } from 'electron'

// 16x16 黄色圆点 PNG（base64）。模板图标在 mac 菜单栏更协调，这里用彩色简单可见。
const PNG_BASE64 =
  'iVBORw0KGgoAAAANSUhEUgAAABAAAAAQCAYAAAAf8/9hAAAAhElEQVR4nGNgGAWjYBSMglEwCkbBKBgFo2AUjIJRMApGwSgYBaNgFIyCUTAKRsEoGAWjYBSMglEwCkbBKBgFo2AUjIJRMApGwSgYBaNgFIyCUTAKRsEoGAWjYBSMglEwCkbBKBgFo2AUjIJRMApGwSgYBaNgFIyCUTAKRsEoGAUAxN8B/n9p0HwAAAAASUVORK5CYII='

export function trayImage(): NativeImage {
  return nativeImage.createFromBuffer(Buffer.from(PNG_BASE64, 'base64'))
}
```
> 注：以上 base64 仅占位（透明 16×16）。执行时若想要可见图标，用 `nativeImage.createFromNamedImage('NSApplicationIcon')`（mac）或替换为任意 16×16 PNG。冒烟以「托盘存在 + 菜单可点」为准。

- [ ] **Step 2: 写托盘工厂**

`src/main/shell/tray.ts`：
```ts
import { Tray, Menu, app, type BrowserWindow } from 'electron'
import { trayImage } from './trayIcon'

export function createTray(getWin: () => BrowserWindow | null): Tray {
  const tray = new Tray(trayImage())
  tray.setToolTip('bro-pet')
  const menu = Menu.buildFromTemplate([
    {
      label: '显示 / 隐藏',
      click: () => {
        const w = getWin()
        if (!w) return
        w.isVisible() ? w.hide() : w.show()
      }
    },
    { type: 'separator' },
    { label: '退出', click: () => app.quit() }
  ])
  tray.setContextMenu(menu)
  return tray
}
```

- [ ] **Step 3: 在主进程装配托盘**

在 `src/main/index.ts` 的 `app.whenReady().then(...)` 内、`createWindow()` 之后加入：
```ts
import { createTray } from './shell/tray'
import { Tray } from 'electron'
// ...
let tray: Tray | null = null
// 在 whenReady 内：
tray = createTray(() => win)
```
（保留 `tray` 引用防止被 GC。）

- [ ] **Step 4: 冒烟**

Run: `npm run dev`
Expected: 菜单栏出现托盘图标；点开有「显示/隐藏」「退出」；点「显示/隐藏」窗口随之切换；点「退出」应用退出。

- [ ] **Step 5: commit**

```bash
git add src/main/shell/tray.ts src/main/shell/trayIcon.ts src/main/index.ts
git commit -m "feat(shell): system tray menu"
```

---

## Task 10: preload contextBridge + IPC 装配（M3）

**Files:**
- Modify: `src/preload/index.ts`
- Create: `src/main/ipc/handlers.ts`
- Modify: `src/main/index.ts`

- [ ] **Step 1: 写 preload 暴露 `window.petApi`**

`src/preload/index.ts`：
```ts
import { contextBridge, ipcRenderer } from 'electron'
import { IPC, type PetApi } from '../shared/types'

const api: PetApi = {
  getState: () => ipcRenderer.invoke(IPC.stateGet),
  sendEvent: (event) => ipcRenderer.invoke(IPC.stateEvent, event),
  onState: (cb) => {
    const h = (_e: unknown, s: Parameters<typeof cb>[0]) => cb(s)
    ipcRenderer.on(IPC.statePush, h)
    return () => ipcRenderer.removeListener(IPC.statePush, h)
  },
  getSettings: () => ipcRenderer.invoke(IPC.settingsGet),
  saveSettings: (input) => ipcRenderer.invoke(IPC.settingsSave, input),
  startChat: (messages) => ipcRenderer.invoke(IPC.chatStart, messages),
  onChatDelta: (cb) => {
    const h = (_e: unknown, p: Parameters<typeof cb>[0]) => cb(p)
    ipcRenderer.on(IPC.chatDelta, h)
    return () => ipcRenderer.removeListener(IPC.chatDelta, h)
  },
  onChatDone: (cb) => {
    const h = (_e: unknown, p: Parameters<typeof cb>[0]) => cb(p)
    ipcRenderer.on(IPC.chatDone, h)
    return () => ipcRenderer.removeListener(IPC.chatDone, h)
  },
  setHover: (over) => ipcRenderer.send(IPC.petHover, over)
}

contextBridge.exposeInMainWorld('petApi', api)
```

- [ ] **Step 2: 写 IPC handlers（装配大脑 + 存储；chat 留待 T18 实现，先占位）**

`src/main/ipc/handlers.ts`：
```ts
import { ipcMain, type BrowserWindow } from 'electron'
import { IPC, type PetEvent, type PetState } from '../shared/types'
import { Store } from '../persistence/store'
import { initialState, applyEvent, tick } from '../brain/state-engine'

export interface Wiring {
  store: Store
  getWin: () => BrowserWindow | null
  userDataDir: string
  now: () => number
}

export function registerHandlers(w: Wiring): void {
  const ensureState = (): PetState => {
    const loaded = w.store.loadState()
    return loaded ?? initialState(w.now())
  }

  ipcMain.handle(IPC.stateGet, () => {
    const s = tick(ensureState(), w.now())
    w.store.saveState(s)
    return s
  })

  ipcMain.handle(IPC.stateEvent, (_e, event: PetEvent) => {
    const s = applyEvent(ensureState(), event, w.now())
    w.store.saveState(s)
    return s
  })

  ipcMain.on(IPC.petHover, (_e, over: boolean) => {
    const win = w.getWin()
    if (!win) return
    if (over) win.setIgnoreMouseEvents(false)
    else win.setIgnoreMouseEvents(true, { forward: true })
  })

  // settings / chat 的 handler 在 Task 18/19 注册（registerAiHandlers / registerSettingsHandlers）
}
```

- [ ] **Step 3: 在主进程初始化 Store 并注册 handlers**

在 `src/main/index.ts` 的 `app.whenReady()` 内、建窗之前：
```ts
import { join } from 'node:path'
import { Store } from './persistence/store'
import { registerHandlers } from './ipc/handlers'
// ...
const userDataDir = app.getPath('userData')
const store = new Store(join(userDataDir, 'bro-pet.db'))
registerHandlers({ store, getWin: () => win, userDataDir, now: () => Date.now() })
```

- [ ] **Step 4: 渲染层临时验证 IPC（在 App.tsx 拉一次状态）**

临时把 `src/renderer/App.tsx` 改为：
```tsx
import { useEffect, useState } from 'react'
import type { PetState } from '../shared/types'

export function App(): JSX.Element {
  const [state, setState] = useState<PetState | null>(null)
  useEffect(() => { window.petApi.getState().then(setState) }, [])
  return (
    <div style={{ color: '#fff', font: '14px monospace' }}>
      {state ? `mood=${state.mood.toFixed(0)} energy=${state.energy.toFixed(0)}` : 'loading…'}
      <button onClick={() => window.petApi.sendEvent({ type: 'pet' }).then(setState)}>摸一下</button>
    </div>
  )
}
```

- [ ] **Step 5: 冒烟（IPC 往返 + 持久化）**

Run: `npm run dev`
Expected: 显示 `mood=70 energy=80`（首次）；点「摸一下」mood 跳到 ~82；关掉再开，数值已持久化（按经过时间略有衰减）。

- [ ] **Step 6: typecheck + commit**

Run: `npm run typecheck`
```bash
git add src/preload/index.ts src/main/ipc/handlers.ts src/main/index.ts src/renderer/App.tsx
git commit -m "feat(ipc): contextBridge petApi + state/persist handlers + clickthrough toggle (M3)"
```

---

## Task 11: 程序化小黄人网格（M4）

**Files:**
- Create: `src/renderer/pet/minion.ts`
- Test: `tests/minion.test.ts`

- [x] **Step 1: 写失败测试（结构断言，无需 WebGL）**

`tests/minion.test.ts`：
```ts
import { describe, it, expect } from 'vitest'
import * as THREE from 'three'
import { buildMinion } from '../src/renderer/pet/minion'

describe('buildMinion', () => {
  it('返回带命名部件的 Group', () => {
    const parts = buildMinion()
    expect(parts.root).toBeInstanceOf(THREE.Group)
    expect(parts.body).toBeInstanceOf(THREE.Mesh)
    expect(parts.leftEye).toBeInstanceOf(THREE.Mesh)
    expect(parts.rightEye).toBeInstanceOf(THREE.Mesh)
    // 所有部件都挂在 root 下（递归）
    let count = 0
    parts.root.traverse((o) => { if (o instanceof THREE.Mesh) count++ })
    expect(count).toBeGreaterThanOrEqual(7)
  })
})
```

- [x] **Step 2: 运行确认失败**

Run: `npx vitest run tests/minion.test.ts`
Expected: FAIL（`buildMinion` 不存在）。

- [x] **Step 3: 实现 `buildMinion`**

`src/renderer/pet/minion.ts`：
```ts
import * as THREE from 'three'

export interface MinionParts {
  root: THREE.Group
  body: THREE.Mesh
  leftEye: THREE.Mesh
  rightEye: THREE.Mesh
  mouth: THREE.Mesh
  leftArm: THREE.Mesh
  rightArm: THREE.Mesh
  leftLeg: THREE.Mesh
  rightLeg: THREE.Mesh
}

const YELLOW = 0xf6d743
const BLUE = 0x2b5aa0
const GOGGLE = 0x9aa0a6
const DARK = 0x222222
const WHITE = 0xffffff

const mat = (color: number): THREE.MeshStandardMaterial =>
  new THREE.MeshStandardMaterial({ color, roughness: 0.5, metalness: 0.05 })

export function buildMinion(): MinionParts {
  const root = new THREE.Group()

  // 身体：胶囊（小黄人药丸身形）
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.6, 0.9, 8, 24), mat(YELLOW))
  root.add(body)

  // 工装裤：下半身一段略大的蓝色环
  const overalls = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 0.5, 24), mat(BLUE))
  overalls.position.y = -0.55
  root.add(overalls)

  // 护目镜带：环绕眼睛高度的细环
  const strap = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.06, 12, 32), mat(DARK))
  strap.position.y = 0.35
  strap.rotation.x = Math.PI / 2
  root.add(strap)

  // 两只眼睛（护目镜 + 眼白 + 瞳孔），放在身体正前 z+
  const makeEye = (x: number): { goggle: THREE.Mesh; eye: THREE.Mesh; pupil: THREE.Mesh } => {
    const goggle = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.06, 12, 24), mat(GOGGLE))
    goggle.position.set(x, 0.35, 0.55)
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.18, 20, 20), mat(WHITE))
    eye.position.set(x, 0.35, 0.6)
    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.07, 16, 16), mat(DARK))
    pupil.position.set(x, 0.35, 0.74)
    eye.add(pupil)
    return { goggle, eye, pupil }
  }
  const left = makeEye(-0.22)
  const right = makeEye(0.22)
  root.add(left.goggle, left.eye, right.goggle, right.eye)

  // 嘴：一条扁盒子
  const mouth = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.04, 0.05), mat(DARK))
  mouth.position.set(0, 0.08, 0.6)
  root.add(mouth)

  // 手臂：两根小胶囊
  const makeArm = (x: number): THREE.Mesh => {
    const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.1, 0.35, 6, 12), mat(YELLOW))
    arm.position.set(x, -0.2, 0)
    arm.rotation.z = x < 0 ? 0.5 : -0.5
    return arm
  }
  const leftArm = makeArm(-0.62)
  const rightArm = makeArm(0.62)
  root.add(leftArm, rightArm)

  // 腿/脚：两根短柱
  const makeLeg = (x: number): THREE.Mesh => {
    const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.13, 0.2, 6, 12), mat(DARK))
    leg.position.set(x, -1.0, 0)
    return leg
  }
  const leftLeg = makeLeg(-0.25)
  const rightLeg = makeLeg(0.25)
  root.add(leftLeg, rightLeg)

  return { root, body, leftEye: left.eye, rightEye: right.eye, mouth, leftArm, rightArm, leftLeg, rightLeg }
}
```

- [x] **Step 4: 运行确认通过**

Run: `npx vitest run tests/minion.test.ts`
Expected: PASS。

- [ ] **Step 5: commit**

```bash
git add src/renderer/pet/minion.ts tests/minion.test.ts
git commit -m "feat(pet): procedural minion mesh (M4)"
```

---

## Task 12: 动画状态机（M4）

**Files:**
- Create: `src/renderer/pet/animator.ts`
- Test: `tests/animator.test.ts`

- [x] **Step 1: 写失败测试（纯 `selectClip` 优先级）**

`tests/animator.test.ts`：
```ts
import { describe, it, expect } from 'vitest'
import { selectClip, type AnimInputs } from '../src/renderer/pet/animator'

const base = (over: Partial<AnimInputs> = {}): AnimInputs => ({
  state: { mood: 50, energy: 50, satiety: 50, activity: 50, updatedAt: 0 },
  isWalking: false,
  isTalking: false,
  pettedUntil: 0,
  now: 1000,
  ...over
})

describe('selectClip 优先级', () => {
  it('被摸窗口内优先 petted', () => {
    expect(selectClip(base({ pettedUntil: 2000, isTalking: true }))).toBe('petted')
  })
  it('说话优先于走/睡', () => {
    expect(selectClip(base({ isTalking: true, isWalking: true }))).toBe('talking')
  })
  it('走优先于待机', () => {
    expect(selectClip(base({ isWalking: true }))).toBe('walk')
  })
  it('低精力 → sleepy', () => {
    expect(selectClip(base({ state: { mood: 50, energy: 10, satiety: 50, activity: 50, updatedAt: 0 } }))).toBe('sleepy')
  })
  it('高心情 → happy', () => {
    expect(selectClip(base({ state: { mood: 90, energy: 80, satiety: 50, activity: 50, updatedAt: 0 } }))).toBe('happy')
  })
  it('其余 → idle', () => {
    expect(selectClip(base())).toBe('idle')
  })
})
```

- [x] **Step 2: 运行确认失败**

Run: `npx vitest run tests/animator.test.ts`
Expected: FAIL。

- [x] **Step 3: 实现 animator（纯选择 + 逐帧变换）**

`src/renderer/pet/animator.ts`：
```ts
import type { PetState, AnimationClip } from '../../shared/types'
import type { MinionParts } from './minion'

export interface AnimInputs {
  state: PetState
  isWalking: boolean
  isTalking: boolean
  pettedUntil: number // epoch ms
  now: number
}

export function selectClip(i: AnimInputs): AnimationClip {
  if (i.now < i.pettedUntil) return 'petted'
  if (i.isTalking) return 'talking'
  if (i.isWalking) return 'walk'
  if (i.state.energy < 25) return 'sleepy'
  if (i.state.mood > 75) return 'happy'
  return 'idle'
}

// 逐帧把 clip 映射成简单变换；t 为秒（performance.now()/1000）。人工目测。
export function applyClip(parts: MinionParts, clip: AnimationClip, t: number): void {
  const r = parts.root
  // 复位基线
  r.position.y = 0
  r.rotation.z = 0
  r.scale.set(1, 1, 1)
  parts.leftArm.rotation.z = 0.5
  parts.rightArm.rotation.z = -0.5
  parts.mouth.scale.y = 1

  switch (clip) {
    case 'idle':
      r.position.y = Math.sin(t * 2) * 0.04
      break
    case 'walk': {
      r.position.y = Math.abs(Math.sin(t * 8)) * 0.08
      r.rotation.z = Math.sin(t * 8) * 0.06
      parts.leftLeg.position.y = -1.0 + Math.sin(t * 8) * 0.08
      parts.rightLeg.position.y = -1.0 - Math.sin(t * 8) * 0.08
      break
    }
    case 'happy':
      r.position.y = Math.abs(Math.sin(t * 6)) * 0.2
      parts.leftArm.rotation.z = 1.2
      parts.rightArm.rotation.z = -1.2
      break
    case 'talking':
      parts.mouth.scale.y = 1 + Math.abs(Math.sin(t * 18)) * 3
      r.position.y = Math.sin(t * 3) * 0.02
      break
    case 'petted': {
      const squash = 1 + Math.sin(t * 20) * 0.08
      r.scale.set(squash, 2 - squash, squash)
      break
    }
    case 'sleepy':
      r.rotation.z = 0.25
      r.position.y = -0.05 + Math.sin(t * 1) * 0.02
      break
  }
}
```

- [x] **Step 4: 运行确认通过**

Run: `npx vitest run tests/animator.test.ts`
Expected: PASS。

- [ ] **Step 5: commit**

```bash
git add src/renderer/pet/animator.ts tests/animator.test.ts
git commit -m "feat(pet): animation clip selection + per-frame transforms"
```

---

## Task 13: 移动系统 locomotion（M4）

**Files:**
- Create: `src/renderer/pet/locomotion.ts`
- Test: `tests/locomotion.test.ts`

- [x] **Step 1: 写失败测试（纯 `stepLoco`，注入 rng）**

`tests/locomotion.test.ts`：
```ts
import { describe, it, expect } from 'vitest'
import { initialLoco, stepLoco, PET_SIZE, type Bounds } from '../src/renderer/pet/locomotion'

const bounds: Bounds = { width: 1000, height: 800 }

describe('stepLoco', () => {
  it('idle 到点后开始走（rng 触发）并设定目标', () => {
    const s0 = { ...initialLoco(bounds), mode: 'idle' as const, restUntil: 0 }
    const s1 = stepLoco(s0, 0.1, 1000, bounds, () => 0.5)
    expect(s1.mode).toBe('walking')
    expect(s1.target).not.toBeNull()
  })

  it('walking 朝目标推进且不越界', () => {
    const s0 = { ...initialLoco(bounds), mode: 'walking' as const, x: 100, y: 100, target: { x: 900, y: 100 } }
    const s1 = stepLoco(s0, 0.5, 2000, bounds, () => 0.5)
    expect(s1.x).toBeGreaterThan(100)
    expect(s1.x).toBeLessThanOrEqual(bounds.width - PET_SIZE)
    expect(s1.facing).toBe(1)
  })

  it('到达目标附近转为 idle', () => {
    const s0 = { ...initialLoco(bounds), mode: 'walking' as const, x: 500, y: 300, target: { x: 503, y: 301 } }
    const s1 = stepLoco(s0, 0.1, 3000, bounds, () => 0.99)
    expect(s1.mode).toBe('idle')
  })

  it('始终把位置钳制在边界内', () => {
    const s0 = { ...initialLoco(bounds), mode: 'walking' as const, x: -50, y: -50, target: { x: -200, y: -200 } }
    const s1 = stepLoco(s0, 1, 4000, bounds, () => 0.5)
    expect(s1.x).toBeGreaterThanOrEqual(0)
    expect(s1.y).toBeGreaterThanOrEqual(0)
  })
})
```

- [x] **Step 2: 运行确认失败**

Run: `npx vitest run tests/locomotion.test.ts`
Expected: FAIL。

- [x] **Step 3: 实现 locomotion**

`src/renderer/pet/locomotion.ts`：
```ts
export interface Bounds { width: number; height: number }

export interface LocoState {
  x: number
  y: number
  mode: 'idle' | 'walking'
  target: { x: number; y: number } | null
  restUntil: number // epoch ms：idle 到此刻才考虑再出发
  facing: 1 | -1
}

export const PET_SIZE = 160 // 宠物盒子边长（px）
const SPEED = 90            // px/s
const ARRIVE = 6            // 到达阈值 px

const clampPos = (v: number, max: number): number => Math.max(0, Math.min(max, v))

export function initialLoco(b: Bounds): LocoState {
  return {
    x: (b.width - PET_SIZE) / 2,
    y: (b.height - PET_SIZE) / 2,
    mode: 'idle',
    target: null,
    restUntil: 0,
    facing: 1
  }
}

function pickTarget(b: Bounds, rng: () => number): { x: number; y: number } {
  return { x: rng() * (b.width - PET_SIZE), y: rng() * (b.height - PET_SIZE) }
}

export function stepLoco(
  s: LocoState,
  dtSec: number,
  now: number,
  b: Bounds,
  rng: () => number
): LocoState {
  const maxX = b.width - PET_SIZE
  const maxY = b.height - PET_SIZE

  if (s.mode === 'idle') {
    // 休息结束 + 概率触发 → 出发
    if (now >= s.restUntil && rng() > 0.3) {
      return { ...s, mode: 'walking', target: pickTarget(b, rng) }
    }
    return s
  }

  // walking
  const target = s.target ?? pickTarget(b, rng)
  const dx = target.x - s.x
  const dy = target.y - s.y
  const dist = Math.hypot(dx, dy)

  if (dist <= ARRIVE) {
    // 到达 → 歇 2~5 秒
    return { ...s, x: clampPos(target.x, maxX), y: clampPos(target.y, maxY), mode: 'idle', target: null, restUntil: now + 2000 + rng() * 3000 }
  }

  const step = Math.min(dist, SPEED * dtSec)
  const nx = clampPos(s.x + (dx / dist) * step, maxX)
  const ny = clampPos(s.y + (dy / dist) * step, maxY)
  return { ...s, x: nx, y: ny, facing: dx >= 0 ? 1 : -1 }
}
```

- [x] **Step 4: 运行确认通过**

Run: `npx vitest run tests/locomotion.test.ts`
Expected: PASS。

- [ ] **Step 5: commit**

```bash
git add src/renderer/pet/locomotion.ts tests/locomotion.test.ts
git commit -m "feat(pet): pure locomotion step with edge clamping"
```

---

## Task 14: PetCanvas — 渲染循环 + 指针逗弄 + 穿透切换（M4）

**Files:**
- Create: `src/renderer/pet/PetCanvas.tsx`
- Modify: `src/renderer/App.tsx`

- [x] **Step 1: 写 PetCanvas**

`src/renderer/pet/PetCanvas.tsx`：
```tsx
import { useEffect, useRef } from 'react'
import * as THREE from 'three'
import type { PetState } from '../../shared/types'
import { buildMinion } from './minion'
import { selectClip, applyClip } from './animator'
import { initialLoco, stepLoco, PET_SIZE, type Bounds } from './locomotion'

interface Props {
  state: PetState | null
  onEvent: (type: 'pet' | 'drag') => void
}

export function PetCanvas({ state, onEvent }: Props): JSX.Element {
  const mountRef = useRef<HTMLDivElement>(null)
  const stateRef = useRef<PetState | null>(state)
  stateRef.current = state
  const pettedUntilRef = useRef(0)

  useEffect(() => {
    const mount = mountRef.current!
    const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true })
    renderer.setClearColor(0x000000, 0)
    renderer.setSize(PET_SIZE, PET_SIZE)
    renderer.setPixelRatio(window.devicePixelRatio)
    mount.appendChild(renderer.domElement)

    const scene = new THREE.Scene()
    const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 100)
    camera.position.set(0, 0, 5)
    scene.add(new THREE.AmbientLight(0xffffff, 0.8))
    const dir = new THREE.DirectionalLight(0xffffff, 0.8)
    dir.position.set(2, 4, 3)
    scene.add(dir)

    const parts = buildMinion()
    scene.add(parts.root)

    const bounds: Bounds = { width: window.innerWidth, height: window.innerHeight }
    let loco = initialLoco(bounds)
    const container = mount

    // 指针命中宠物 → 通知主进程关闭穿透；离开 → 恢复穿透
    const onEnter = (): void => window.petApi.setHover(true)
    const onLeave = (): void => window.petApi.setHover(false)
    container.addEventListener('pointerenter', onEnter)
    container.addEventListener('pointerleave', onLeave)

    // 点击 = 摸；按下拖动 = drag
    let dragging = false
    let movedWhileDown = false
    const onDown = (): void => { dragging = true; movedWhileDown = false }
    const onMove = (): void => { if (dragging) movedWhileDown = true }
    const onUp = (): void => {
      if (dragging) {
        if (movedWhileDown) onEvent('drag')
        else { onEvent('pet'); pettedUntilRef.current = performance.timeOrigin + performance.now() + 800 }
      }
      dragging = false
    }
    container.addEventListener('pointerdown', onDown)
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)

    let raf = 0
    let last = performance.now()
    const tickFrame = (): void => {
      const nowPerf = performance.now()
      const now = performance.timeOrigin + nowPerf
      const dt = Math.min(0.05, (nowPerf - last) / 1000)
      last = nowPerf

      loco = stepLoco(loco, dt, now, bounds, Math.random)
      container.style.transform = `translate(${loco.x}px, ${loco.y}px)`
      parts.root.scale.x = Math.abs(parts.root.scale.x) * loco.facing

      const s = stateRef.current
      if (s) {
        const clip = selectClip({
          state: s,
          isWalking: loco.mode === 'walking',
          isTalking: false,
          pettedUntil: pettedUntilRef.current,
          now
        })
        applyClip(parts, clip, nowPerf / 1000)
      }
      renderer.render(scene, camera)
      raf = requestAnimationFrame(tickFrame)
    }
    raf = requestAnimationFrame(tickFrame)

    return () => {
      cancelAnimationFrame(raf)
      container.removeEventListener('pointerenter', onEnter)
      container.removeEventListener('pointerleave', onLeave)
      container.removeEventListener('pointerdown', onDown)
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
      renderer.dispose()
      mount.removeChild(renderer.domElement)
    }
  }, [onEvent])

  return (
    <div
      ref={mountRef}
      style={{ position: 'absolute', top: 0, left: 0, width: PET_SIZE, height: PET_SIZE, cursor: 'grab' }}
    />
  )
}
```

- [x] **Step 2: App.tsx 接入 PetCanvas + 状态轮询**

`src/renderer/App.tsx`：
```tsx
import { useCallback, useEffect, useState } from 'react'
import type { PetState } from '../shared/types'
import { PetCanvas } from './pet/PetCanvas'

export function App(): JSX.Element {
  const [state, setState] = useState<PetState | null>(null)

  useEffect(() => {
    window.petApi.getState().then(setState)
    const off = window.petApi.onState(setState)
    return off
  }, [])

  const onEvent = useCallback((type: 'pet' | 'drag') => {
    window.petApi.sendEvent({ type }).then(setState)
  }, [])

  return <PetCanvas state={state} onEvent={onEvent} />
}
```

- [ ] **Step 3: 冒烟（人工目测）**

Run: `npm run dev`
Expected: 透明桌面上出现一只**小黄人**，会上下待机晃动、过一会儿自己走到屏幕别处、走动时左右摆；鼠标移到它身上时光标可交互（穿透关闭），点它一下播放挤压「被摸」动画且数值上升；在它身上拖动触发 drag。移开鼠标后空白处恢复穿透。

- [ ] **Step 4: commit**

```bash
git add src/renderer/pet/PetCanvas.tsx src/renderer/App.tsx
git commit -m "feat(pet): three.js canvas + locomotion + petting + clickthrough toggle (M4)"
```

---

## Task 15: AIProvider 接口 + MockProvider + 流式增量解析（M5）

**Files:**
- Create: `src/main/ai/provider.ts`
- Test: `tests/provider.test.ts`

- [x] **Step 1: 写失败测试**

`tests/provider.test.ts`：
```ts
import { describe, it, expect } from 'vitest'
import { MockProvider, extractTextDelta } from '../src/main/ai/provider'

describe('MockProvider', () => {
  it('逐段产出文本，拼起来等于完整句', async () => {
    const p = new MockProvider('你好呀朋友')
    let acc = ''
    for await (const chunk of p.chat([{ role: 'user', content: 'hi' }], 'sys', { model: 'mock' })) {
      acc += chunk
    }
    expect(acc).toBe('你好呀朋友')
  })
})

describe('extractTextDelta', () => {
  it('从 anthropic text_delta 事件取文本', () => {
    expect(extractTextDelta({ type: 'content_block_delta', delta: { type: 'text_delta', text: 'A' } })).toBe('A')
  })
  it('非文本事件返回 null', () => {
    expect(extractTextDelta({ type: 'message_start' })).toBeNull()
    expect(extractTextDelta({ type: 'content_block_delta', delta: { type: 'input_json_delta', partial_json: '{' } })).toBeNull()
  })
})
```

- [x] **Step 2: 运行确认失败**

Run: `npx vitest run tests/provider.test.ts`
Expected: FAIL。

- [x] **Step 3: 实现接口 + Mock + 解析器**

`src/main/ai/provider.ts`：
```ts
import type { ChatMessage } from '../../shared/types'

export interface ChatOpts {
  model: string
  signal?: AbortSignal
}

export interface AIProvider {
  readonly id: string
  chat(messages: ChatMessage[], systemPrompt: string, opts: ChatOpts): AsyncIterable<string>
}

export class MockProvider implements AIProvider {
  readonly id = 'mock'
  constructor(private reply = '这是一条本地占位回复。') {}
  async *chat(): AsyncIterable<string> {
    for (const ch of [...this.reply]) {
      yield ch
    }
  }
}

// 从 Anthropic 流式事件提取文本增量；非文本返回 null（纯函数，便于单测）
export function extractTextDelta(event: unknown): string | null {
  const e = event as { type?: string; delta?: { type?: string; text?: string } }
  if (e?.type === 'content_block_delta' && e.delta?.type === 'text_delta') {
    return e.delta.text ?? null
  }
  return null
}
```

- [x] **Step 4: 运行确认通过**

Run: `npx vitest run tests/provider.test.ts`
Expected: PASS。

- [ ] **Step 5: commit**

```bash
git add src/main/ai/provider.ts tests/provider.test.ts
git commit -m "feat(ai): AIProvider interface + MockProvider + delta parser (M5)"
```

---

## Task 16: 提示词拼装（M5）

**Files:**
- Create: `src/main/ai/prompt.ts`
- Test: `tests/prompt.test.ts`

- [x] **Step 1: 写失败测试**

`tests/prompt.test.ts`：
```ts
import { describe, it, expect } from 'vitest'
import { buildSystemPrompt, buildMessages, PERSONA } from '../src/main/ai/prompt'

describe('buildSystemPrompt', () => {
  it('包含稳定人设并按心情/精力分支', () => {
    const sys = buildSystemPrompt({ mood: 90, energy: 80, satiety: 50, activity: 50, updatedAt: 0 })
    expect(sys).toContain(PERSONA)
    expect(sys).toContain('心情很好')
  })
  it('低精力 → 犯困措辞', () => {
    const sys = buildSystemPrompt({ mood: 50, energy: 10, satiety: 50, activity: 50, updatedAt: 0 })
    expect(sys).toContain('犯困')
  })
})

describe('buildMessages', () => {
  it('把用户输入追加在历史尾部', () => {
    const msgs = buildMessages([{ role: 'user', content: 'a' }, { role: 'assistant', content: 'b' }], 'c')
    expect(msgs[msgs.length - 1]).toEqual({ role: 'user', content: 'c' })
  })
  it('按 maxTurns 截断历史（保留最近）', () => {
    const hist = Array.from({ length: 40 }, (_, i) => ({ role: 'user' as const, content: String(i) }))
    const msgs = buildMessages(hist, 'last', 5)
    expect(msgs.length).toBe(11) // 5*2 历史窗口 + 1 当前
    expect(msgs[msgs.length - 1].content).toBe('last')
  })
})
```

- [x] **Step 2: 运行确认失败**

Run: `npx vitest run tests/prompt.test.ts`
Expected: FAIL。

- [x] **Step 3: 实现 prompt.ts**

`src/main/ai/prompt.ts`：
```ts
import type { PetState, ChatMessage } from '../../shared/types'

export const PERSONA =
  '你是“Bro”，一只活在用户桌面上的小生物，外形像一只小黄人：好奇、调皮、话不多但暖心。' +
  '说话口语化、简短（一般 1-3 句），偶尔皮一下，但真心关心主人。用中文回答。'

export function buildSystemPrompt(state: PetState): string {
  const mood = state.mood > 75 ? '心情很好' : state.mood < 30 ? '有点低落' : '心情平稳'
  const energy = state.energy < 25 ? '有点犯困' : '精力还行'
  return `${PERSONA}\n\n[当前状态] ${mood}；${energy}。请让语气贴合这个状态。`
}

export function buildMessages(history: ChatMessage[], userText: string, maxTurns = 10): ChatMessage[] {
  const recent = history.slice(-maxTurns * 2)
  return [...recent, { role: 'user', content: userText }]
}
```

- [x] **Step 4: 运行确认通过**

Run: `npx vitest run tests/prompt.test.ts`
Expected: PASS。

- [ ] **Step 5: commit**

```bash
git add src/main/ai/prompt.ts tests/prompt.test.ts
git commit -m "feat(ai): prompt assembly (persona + state + history window)"
```

---

## Task 17: AnthropicAdapter（流式 + 提示缓存）（M5）

**Files:**
- Create: `src/main/ai/anthropic-adapter.ts`

**说明：** 实现此任务前，先用 `claude-api` 技能核对 `@anthropic-ai/sdk` 的流式 API 与提示缓存写法（避免凭记忆写错 SDK 形状）。系统提示块加 `cache_control: { type: 'ephemeral' }` 实现 spec §6 的提示缓存。需真实 Key，CI 不跑；运行期冒烟在 Task 18/20 验证。

- [x] **Step 1: 实现适配器**

`src/main/ai/anthropic-adapter.ts`：
```ts
import Anthropic from '@anthropic-ai/sdk'
import type { ChatMessage } from '../../shared/types'
import type { AIProvider, ChatOpts } from './provider'
import { extractTextDelta } from './provider'

export class AnthropicAdapter implements AIProvider {
  readonly id = 'anthropic'
  private client: Anthropic
  constructor(apiKey: string) {
    this.client = new Anthropic({ apiKey })
  }

  async *chat(messages: ChatMessage[], systemPrompt: string, opts: ChatOpts): AsyncIterable<string> {
    const stream = this.client.messages.stream(
      {
        model: opts.model,
        max_tokens: 1024,
        system: [{ type: 'text', text: systemPrompt, cache_control: { type: 'ephemeral' } }],
        messages: messages.map((m) => ({ role: m.role, content: m.content }))
      },
      { signal: opts.signal }
    )
    for await (const event of stream) {
      const text = extractTextDelta(event)
      if (text) yield text
    }
  }
}
```

- [x] **Step 2: typecheck**

Run: `npm run typecheck`
Expected: 无报错（若 SDK 类型对 `system` 数组/`cache_control` 有出入，按 `claude-api` 技能核对的形状微调）。

- [ ] **Step 3: commit**

```bash
git add src/main/ai/anthropic-adapter.ts
git commit -m "feat(ai): anthropic streaming adapter with prompt caching"
```

---

## Task 18: 聊天 IPC 流式 + ChatPanel UI（M5）

**Files:**
- Modify: `src/main/ipc/handlers.ts`
- Create: `src/renderer/chat/ChatPanel.tsx`
- Modify: `src/renderer/App.tsx`
- Test: `tests/chat-panel.test.tsx`

- [x] **Step 1: 主进程聊天 handler（流式推送 + 断网兜底）**

在 `src/main/ipc/handlers.ts` 顶部补依赖，并在 `registerHandlers` 内追加 chat handler：
```ts
import { randomUUID } from 'node:crypto'
import type { ChatMessage } from '../shared/types'
import { AnthropicAdapter } from '../ai/anthropic-adapter'
import { MockProvider, type AIProvider } from '../ai/provider'
import { buildSystemPrompt, buildMessages } from '../ai/prompt'
import { loadApiKey } from '../settings/secrets'
import { tick as tickState } from '../brain/state-engine'

const FALLBACK_LINES = [
  '（网络好像打了个盹，我先用本地脑子陪你～）',
  '（连不上大脑server，但我还在你身边！）'
]

// 在 registerHandlers(w) 内部追加：
  ipcMain.handle(IPC.chatStart, async (_e, userMessages: ChatMessage[]) => {
    const id = randomUUID()
    const win = w.getWin()
    const send = (channel: string, payload: unknown): void => win?.webContents.send(channel, payload)

    const state = tickState(w.store.loadState() ?? initialState(w.now()), w.now())
    const systemPrompt = buildSystemPrompt(state)
    const last = userMessages[userMessages.length - 1]?.content ?? ''
    const messages = buildMessages(userMessages.slice(0, -1), last)

    const key = loadApiKey(w.userDataDir)
    const model = w.store.getSetting('model') ?? 'claude-sonnet-4-6'
    const provider: AIProvider = key ? new AnthropicAdapter(key) : new MockProvider(
      key ? '' : '（还没配置 API Key 哦，去托盘设置里填一下我就能好好聊天啦～）'
    )

    ;(async () => {
      let full = ''
      try {
        for await (const chunk of provider.chat(messages, systemPrompt, { model })) {
          full += chunk
          send(IPC.chatDelta, { id, text: chunk })
        }
        // 聊完更新数值
        w.store.saveState(applyEvent(w.store.loadState() ?? initialState(w.now()), { type: 'chat' }, w.now()))
        send(IPC.chatDone, { id, full })
      } catch (err) {
        const line = FALLBACK_LINES[0]
        send(IPC.chatDelta, { id, text: line })
        send(IPC.chatDone, { id, full: line, error: String(err) })
      }
    })()

    return { id }
  })
```

- [x] **Step 2: ChatPanel 组件**

`src/renderer/chat/ChatPanel.tsx`：
```tsx
import { useEffect, useRef, useState } from 'react'
import type { ChatMessage } from '../../shared/types'

interface Props {
  onTalking: (talking: boolean) => void
}

export function ChatPanel({ onTalking }: Props): JSX.Element {
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [input, setInput] = useState('')
  const [streaming, setStreaming] = useState('')
  const idRef = useRef<string>('')

  useEffect(() => {
    const offDelta = window.petApi.onChatDelta(({ id, text }) => {
      if (id !== idRef.current) return
      setStreaming((s) => s + text)
    })
    const offDone = window.petApi.onChatDone(({ id, full }) => {
      if (id !== idRef.current) return
      setMessages((m) => [...m, { role: 'assistant', content: full }])
      setStreaming('')
      onTalking(false)
    })
    return () => { offDelta(); offDone() }
  }, [onTalking])

  const send = async (): Promise<void> => {
    const text = input.trim()
    if (!text) return
    const next: ChatMessage[] = [...messages, { role: 'user', content: text }]
    setMessages(next)
    setInput('')
    onTalking(true)
    const { id } = await window.petApi.startChat(next)
    idRef.current = id
  }

  return (
    <div style={{ position: 'absolute', right: 16, bottom: 16, width: 320, maxHeight: '60vh',
      display: 'flex', flexDirection: 'column', background: 'rgba(20,20,28,0.82)', borderRadius: 12, padding: 10, color: '#fff', font: '13px sans-serif' }}>
      <div style={{ overflowY: 'auto', flex: 1 }}>
        {messages.map((m, i) => (
          <div key={i} style={{ textAlign: m.role === 'user' ? 'right' : 'left', margin: '4px 0' }}>
            <span style={{ background: m.role === 'user' ? '#3a6df0' : '#444', padding: '4px 8px', borderRadius: 8, display: 'inline-block' }}>{m.content}</span>
          </div>
        ))}
        {streaming && <div style={{ textAlign: 'left', margin: '4px 0' }}><span style={{ background: '#444', padding: '4px 8px', borderRadius: 8, display: 'inline-block' }}>{streaming}▌</span></div>}
      </div>
      <div style={{ display: 'flex', gap: 6, marginTop: 8 }}>
        <input value={input} onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter') void send() }}
          placeholder="和 Bro 说点什么…"
          style={{ flex: 1, borderRadius: 8, border: 'none', padding: '6px 8px' }} />
        <button onClick={() => void send()}>发送</button>
      </div>
    </div>
  )
}
```

- [x] **Step 3: App.tsx 接入 ChatPanel + talking 状态**

更新 `src/renderer/App.tsx`：
```tsx
import { useCallback, useEffect, useState } from 'react'
import type { PetState } from '../shared/types'
import { PetCanvas } from './pet/PetCanvas'
import { ChatPanel } from './chat/ChatPanel'

export function App(): JSX.Element {
  const [state, setState] = useState<PetState | null>(null)
  const [talking, setTalking] = useState(false)

  useEffect(() => {
    window.petApi.getState().then(setState)
    const off = window.petApi.onState(setState)
    return off
  }, [])

  const onEvent = useCallback((type: 'pet' | 'drag') => {
    window.petApi.sendEvent({ type }).then(setState)
  }, [])

  return (
    <>
      <PetCanvas state={state} onEvent={onEvent} talking={talking} />
      <ChatPanel onTalking={setTalking} />
    </>
  )
}
```
> 注：给 `PetCanvas` 增加 `talking?: boolean` prop，并在其渲染循环里把 `isTalking: talking` 传给 `selectClip`（用一个 `talkingRef` 同步，和 `stateRef` 同模式）。

- [x] **Step 4: ChatPanel 组件冒烟测试（jsdom）**

`tests/chat-panel.test.tsx`：
```tsx
// @vitest-environment jsdom
import { describe, it, expect, beforeEach, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { ChatPanel } from '../src/renderer/chat/ChatPanel'

beforeEach(() => {
  ;(globalThis as any).window.petApi = {
    onChatDelta: () => () => {},
    onChatDone: () => () => {},
    startChat: vi.fn().mockResolvedValue({ id: 'x' })
  }
})

describe('ChatPanel', () => {
  it('渲染输入框与发送按钮', () => {
    render(<ChatPanel onTalking={() => {}} />)
    expect(screen.getByPlaceholderText('和 Bro 说点什么…')).toBeTruthy()
    expect(screen.getByText('发送')).toBeTruthy()
  })
})
```

- [ ] **Step 5: 运行测试 + 冒烟**

Run: `npx vitest run tests/chat-panel.test.tsx`
Expected: PASS。
Run: `npm run dev` → 右下角出现聊天框；未配置 Key 时发送会收到「去设置填 Key」的兜底气泡（逐字出现）。

- [ ] **Step 6: commit**

```bash
git add src/main/ipc/handlers.ts src/renderer/chat/ChatPanel.tsx src/renderer/App.tsx src/renderer/pet/PetCanvas.tsx tests/chat-panel.test.tsx
git commit -m "feat(chat): streaming chat IPC + ChatPanel UI + mock/no-key fallback (M5)"
```

---

## Task 19: 设置面板（Key + 模型）（M5）

**Files:**
- Modify: `src/main/ipc/handlers.ts`
- Create: `src/renderer/settings/SettingsPanel.tsx`
- Modify: `src/renderer/App.tsx`

- [x] **Step 1: settings 的 IPC handler**

在 `registerHandlers` 内追加：
```ts
import { saveApiKey, hasApiKey } from '../settings/secrets'
import type { PublicSettings } from '../shared/types'

  ipcMain.handle(IPC.settingsGet, (): PublicSettings => ({
    model: w.store.getSetting('model') ?? 'claude-sonnet-4-6',
    hasKey: hasApiKey(w.userDataDir)
  }))

  ipcMain.handle(IPC.settingsSave, (_e, input: { model: string; apiKey?: string }): PublicSettings => {
    w.store.setSetting('model', input.model)
    if (typeof input.apiKey === 'string') saveApiKey(w.userDataDir, input.apiKey)
    return { model: input.model, hasKey: hasApiKey(w.userDataDir) }
  })
```

- [x] **Step 2: SettingsPanel 组件**

`src/renderer/settings/SettingsPanel.tsx`：
```tsx
import { useEffect, useState } from 'react'

export function SettingsPanel({ onClose }: { onClose: () => void }): JSX.Element {
  const [model, setModel] = useState('claude-sonnet-4-6')
  const [apiKey, setApiKey] = useState('')
  const [hasKey, setHasKey] = useState(false)

  useEffect(() => {
    window.petApi.getSettings().then((s) => { setModel(s.model); setHasKey(s.hasKey) })
  }, [])

  const save = async (): Promise<void> => {
    const res = await window.petApi.saveSettings({ model, apiKey: apiKey || undefined })
    setHasKey(res.hasKey)
    setApiKey('')
    onClose()
  }

  return (
    <div style={{ position: 'absolute', left: 16, top: 16, width: 320, background: 'rgba(20,20,28,0.92)',
      borderRadius: 12, padding: 14, color: '#fff', font: '13px sans-serif' }}>
      <div style={{ fontWeight: 600, marginBottom: 8 }}>设置</div>
      <label>模型
        <input value={model} onChange={(e) => setModel(e.target.value)}
          style={{ width: '100%', marginTop: 4, padding: 6, borderRadius: 6, border: 'none' }} />
      </label>
      <label style={{ display: 'block', marginTop: 10 }}>
        Anthropic API Key {hasKey && <span style={{ color: '#6f6' }}>（已配置）</span>}
        <input type="password" value={apiKey} onChange={(e) => setApiKey(e.target.value)}
          placeholder={hasKey ? '留空则不修改' : 'sk-ant-...'}
          style={{ width: '100%', marginTop: 4, padding: 6, borderRadius: 6, border: 'none' }} />
      </label>
      <div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
        <button onClick={() => void save()}>保存</button>
        <button onClick={onClose}>关闭</button>
      </div>
    </div>
  )
}
```

- [x] **Step 3: App.tsx 加设置开关（用键盘快捷键或一个小按钮触发）**

在 `App.tsx` 增加 `const [showSettings, setShowSettings] = useState(false)`，渲染一个固定在左上角的齿轮按钮切换，并条件渲染 `<SettingsPanel onClose={() => setShowSettings(false)} />`。
```tsx
// 片段：在返回的 <> 内加入
{showSettings && <SettingsPanel onClose={() => setShowSettings(false)} />}
<button onClick={() => setShowSettings((v) => !v)}
  style={{ position: 'absolute', left: 16, top: 16 }}>⚙</button>
```

- [ ] **Step 4: 冒烟（端到端聊天）**

Run: `npm run dev`
1. 点齿轮 → 填入真实 Anthropic Key + 模型（如 `claude-sonnet-4-6`）→ 保存。
2. 右下角发消息 → 看到 Claude 流式逐字回复 + 小黄人嘴部 talking 动画。
3. 重启应用 → 设置面板显示「已配置」（Key 经 safeStorage 持久化）。

- [ ] **Step 5: commit**

```bash
git add src/main/ipc/handlers.ts src/renderer/settings/SettingsPanel.tsx src/renderer/App.tsx
git commit -m "feat(settings): provider key + model panel wired to safeStorage (M5)"
```

---

## Task 20: 说话动画联动 + 断网兜底验证（M5）

**Files:**
- Modify: `src/renderer/pet/PetCanvas.tsx`（确认 `talking` 已贯通）
- Test: `tests/provider.test.ts`（兜底选择的小补充）

- [x] **Step 1: 确认 talking 贯通**

检查 `PetCanvas.tsx`：新增 `talking?: boolean` prop，内部 `const talkingRef = useRef(talking); talkingRef.current = talking`，并在渲染循环 `selectClip({... isTalking: talkingRef.current ...})`。若 Task 18 Step 3 已加则跳过。

- [x] **Step 2: 给兜底加一个纯函数测试**

在 `tests/provider.test.ts` 追加：
```ts
import { MockProvider } from '../src/main/ai/provider'

describe('无 Key 兜底', () => {
  it('MockProvider 给定兜底句会逐字产出', async () => {
    const p = new MockProvider('去设置填 Key')
    let acc = ''
    for await (const c of p.chat([], 's', { model: 'mock' })) acc += c
    expect(acc).toBe('去设置填 Key')
  })
})
```

- [ ] **Step 3: 运行测试 + 人工目测**

Run: `npx vitest run tests/provider.test.ts`
Expected: PASS。
人工：发消息时小黄人嘴部张合（talking）；回复结束后回到 idle/happy。临时把网络断开或填错 Key → 看到性格化兜底气泡，应用不崩。

- [ ] **Step 4: commit**

```bash
git add src/renderer/pet/PetCanvas.tsx tests/provider.test.ts
git commit -m "feat(pet): talking animation on stream + verify fallback"
```

---

## Task 21: tick 循环 + 状态推送 + 生命周期装配（M6）

**Files:**
- Modify: `src/main/index.ts`

- [x] **Step 1: 主进程定时衰减并推送渲染层**

在 `src/main/index.ts` 的 `whenReady` 内、注册 handlers 之后追加：
```ts
import { IPC } from './shared/types'
import { tick } from './brain/state-engine'
import { initialState } from './brain/state-engine'

// 每 60s 衰减一次并推送
const TICK_MS = 60_000
const timer = setInterval(() => {
  const cur = store.loadState() ?? initialState(Date.now())
  const next = tick(cur, Date.now())
  store.saveState(next)
  win?.webContents.send(IPC.statePush, next)
}, TICK_MS)

app.on('before-quit', () => {
  clearInterval(timer)
  // 退出前落一次状态
  const cur = store.loadState()
  if (cur) store.saveState(tick(cur, Date.now()))
})
```

- [ ] **Step 2: 冒烟（长时间状态衰减可见）**

Run: `npm run dev`
Expected: 应用持续运行；把 `TICK_MS` 临时改成 `3000` 验证数值会随时间下降并反映到动画（精力低→sleepy）。验证后改回 `60_000`。

- [ ] **Step 3: typecheck + commit**

Run: `npm run typecheck`
```bash
git add src/main/index.ts
git commit -m "feat(main): periodic tick loop + state push + quit persistence (M6)"
```

---

## Task 22: 打包配置 + 端到端冒烟清单（M6）

**Files:**
- Modify: `package.json`
- Create: `electron-builder.yml`

- [x] **Step 1: 安装 electron-builder**

Run: `npm i -D electron-builder`

- [x] **Step 2: 写 `electron-builder.yml`**

```yaml
appId: com.brochang.bropet
productName: bro-pet
directories:
  output: dist
files:
  - out/**/*
  - package.json
mac:
  target: dir            # MVP 先产出未签名 .app（dir 最快）
  category: public.app-category.utilities
```

- [x] **Step 3: package.json 增加打包脚本**

在 `scripts` 增加：
```json
"dist": "electron-vite build && electron-builder --dir"
```

- [x] **Step 4: 构建产物冒烟**

Run: `npm run dist`
Expected: `dist/mac*/bro-pet.app` 生成；双击运行，小黄人出现在桌面（与 `npm run dev` 行为一致）。

Result（2026-06-02）：`npm run dist` 成功生成 `dist/mac/bro-pet.app`；`open dist/mac/bro-pet.app` 后进程保持运行。未签名、默认 Electron 图标、缺 package author 均为 builder 提示，不阻塞 MVP dir 产物。

- [ ] **Step 5: 端到端冒烟清单（spec §16 关键流程）**

逐条人工确认：
- [x] 启动即见透明桌面上的小黄人，自动游走 + 待机动画。（进程级启动已验证；UI 渲染由用户于 2026-06-02 人工确认）
- [ ] 鼠标移到它身上可交互、移开穿透到桌面图标。
- [ ] 点它 → 被摸动画 + mood 上升；拖它 → drag。
- [ ] 托盘「显示/隐藏」「退出」可用。
- [ ] 设置里填 Key+模型 → 发消息看到 Claude 流式回复 + 说话动画。
- [ ] 设置里填 OpenAI-compatible Base URL + Key + 模型 → 第三方模型可流式回复。
- [ ] 断网/错 Key → 性格化兜底，不崩。
- [ ] 重启后数值与设置（含 Key 已配置态）保留。
- [ ] 重启后聊天历史继续进入上下文。
- [ ] 点击/拖动/聊天/吃文件后，关系和性格状态持续增长并进入 prompt。
- [ ] 宠物靠近可见文件或文件拖向宠物时，会出现文件相关提示气泡。
- [ ] 点击宠物消费已感知文本文件后，气泡展示文件预览；不支持/过大/不可读文件被友好拒绝。

- [x] **Step 6: 全量测试 + commit**

Run: `npm test`
Expected: 全部测试通过。
```bash
git add package.json electron-builder.yml
git commit -m "build: electron-builder packaging + e2e smoke checklist (M6)"
```

Result（2026-06-02）：`npm test` 通过（12 files / 41 tests）。最终计划状态同步单独提交。

---

## 自查（Self-Review）

**1. Spec 覆盖**（对 spec §18 第 1 期清单逐条）：
- 全屏透明穿透窗口 → T8 ✓；3D 宠物（基础动画）→ T11/T12/T14 ✓
- 满桌面自由游走 → T13/T14 ✓
- 逗弄（点击/摸/拖）→ T14 ✓
- 文字流式聊天（1 家厂商）→ T15–T20（Anthropic）✓
- 基础数值 + 时间衰减 → T2–T4 + T21 ✓
- 本地存储 → T5/T6 ✓；设置（Key/模型）→ T7/T19 ✓；托盘 → T9 ✓
- 韧性：未配置 Key / 网络失败兜底（spec §14）→ T18/T20 ✓
- 隐私：Key 经 safeStorage 不入库（spec §15）→ T7 ✓

**2. 占位符扫描**：各步均含可执行代码/命令与预期输出；无 TODO/「类似上文」。原生模块 ABI、Electron 镜像等坑点已在 T1/T5 标注。

**3. 类型一致性**：`PetState`/`PetEvent`/`ChatMessage`/`AnimationClip`/`PublicSettings`/`IPC`/`PetApi` 均定义于 `src/shared/types.ts`（T2），后续任务一致引用；`AIProvider`/`ChatOpts`（T15）被 T17/T18 一致使用；`MinionParts`（T11）被 T12/T14 一致使用；`LocoState`/`Bounds`/`PET_SIZE`（T13）被 T14 一致使用。`buildSystemPrompt`/`buildMessages`（T16）签名与 T18 调用一致。

**超出 MVP（不在本计划）**：多厂商切换、长期记忆、性格漂移、亲密度/等级、活动感知、主动陪伴、提醒/番茄钟、文件摄取——属第 2–4 期。
