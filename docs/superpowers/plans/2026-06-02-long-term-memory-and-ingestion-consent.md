# Long-Term Memory and File Ingestion Consent Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add explicit file-ingestion consent and a lightweight long-term memory loop so accepted chats/files can be stored, retrieved, and injected into future prompts.

**Architecture:** Keep the main process as the owner of privacy-sensitive ingestion and memory persistence. Add pure memory extraction/retrieval helpers, extend `Store` with a `memories` table, and expose minimal IPC for renderer consent decisions. Do not add a memory browser UI in this plan; only add the consent prompt and prompt-injection path needed for behavior.

**Tech Stack:** Electron IPC, TypeScript, React, node:sqlite, Vitest.

**Status (2026-06-02):** Complete. Latest verification passed: `npm test` (24 files / 97 tests), `npm run typecheck`, and `npm run build`. Dev app was restarted with `npm run dev`; renderer served at `http://localhost:5173/` and main logged `bro-pet ready: window + tray + ipc`.

---

## File Structure

- Create `src/main/memory/memory.ts`: pure memory candidate extraction, keyword matching, and prompt fragment formatting.
- Modify `src/main/persistence/store.ts`: add `memories` table plus `saveMemory()` and `searchMemories()`.
- Modify `src/shared/types.ts`: add `MemoryFact`, `FileIngestionRequest`, `fileIngestConfirm`, and `fileIngestDecision` contracts.
- Modify `src/main/ipc/handlers.ts`: write memories after chat/file ingestion and retrieve memories for `buildSystemPrompt()`.
- Modify `src/main/file-sensing/fileConsume.ts`: keep read-only file preview behavior; no destructive changes.
- Modify `src/renderer/App.tsx`: show a consent prompt before sending file content/preview into memory.
- Modify `src/renderer/pet/PetCanvas.tsx`: invoke consent flow instead of immediately consuming sensed files.
- Modify `src/main/ai/prompt.ts`: accept retrieved memories and include them in the system prompt.
- Tests:
  - `tests/memory.test.ts`
  - `tests/store.test.ts`
  - `tests/prompt.test.ts`
  - `tests/handlers.test.ts`
  - `tests/app-file-consume.test.tsx`

## Task 1: Pure Memory Helpers

**Files:**
- Create: `src/main/memory/memory.ts`
- Test: `tests/memory.test.ts`

- [x] **Step 1: Write failing tests**

```ts
import { describe, expect, it } from 'vitest'
import { extractMemoryCandidates, formatMemoryPrompt, keywordScore } from '../src/main/memory/memory'

describe('memory helpers', () => {
  it('extracts simple user facts from chat text', () => {
    expect(extractMemoryCandidates('我叫小王，我周五有面试', 100)).toEqual([
      { content: '用户说：我叫小王，我周五有面试', source: 'chat', createdAt: 100 }
    ])
  })

  it('extracts file memory candidates from accepted ingestion', () => {
    expect(extractMemoryCandidates('项目计划：周五演示 MVP', 200, 'file:plan.md')).toEqual([
      { content: '文件 plan.md：项目计划：周五演示 MVP', source: 'file:plan.md', createdAt: 200 }
    ])
  })

  it('scores keyword overlap and formats prompt facts', () => {
    expect(keywordScore('周五 面试', '我周五有面试')).toBeGreaterThan(0)
    expect(formatMemoryPrompt([{ content: '用户周五有面试', source: 'chat', createdAt: 1 }])).toBe(
      '[长期记忆]\n- 用户周五有面试'
    )
  })
})
```

- [x] **Step 2: Run test to verify failure**

Run: `npm test -- tests/memory.test.ts`
Expected: FAIL because `src/main/memory/memory.ts` does not exist.

- [x] **Step 3: Implement helper**

```ts
import type { MemoryFact } from '../../shared/types'

const MAX_MEMORY_CHARS = 160

export function extractMemoryCandidates(text: string, createdAt: number, source = 'chat'): MemoryFact[] {
  const normalized = text.replace(/\s+/g, ' ').trim()
  if (!normalized) return []
  const content =
    source.startsWith('file:')
      ? `文件 ${source.slice('file:'.length)}：${normalized.slice(0, MAX_MEMORY_CHARS)}`
      : `用户说：${normalized.slice(0, MAX_MEMORY_CHARS)}`
  return [{ content, source, createdAt }]
}

export function keywordScore(query: string, content: string): number {
  const tokens = query
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean)
  return tokens.reduce((score, token) => score + (content.toLowerCase().includes(token) ? 1 : 0), 0)
}

export function formatMemoryPrompt(memories: Pick<MemoryFact, 'content'>[]): string {
  if (memories.length === 0) return ''
  return `[长期记忆]\n${memories.map((memory) => `- ${memory.content}`).join('\n')}`
}
```

- [x] **Step 4: Run test to verify pass**

Run: `npm test -- tests/memory.test.ts`
Expected: PASS.

## Task 2: Memory Persistence

**Files:**
- Modify: `src/shared/types.ts`
- Modify: `src/main/persistence/store.ts`
- Test: `tests/store.test.ts`

- [x] **Step 1: Write failing store test**

Append to `tests/store.test.ts`:

```ts
describe('Store 长期记忆', () => {
  it('保存记忆并按关键词检索', () => {
    const s = new Store(':memory:')
    s.saveMemory({ content: '用户周五有面试', source: 'chat', createdAt: 100 })
    s.saveMemory({ content: '用户喜欢咖啡', source: 'chat', createdAt: 200 })

    expect(s.searchMemories('周五 面试', 5)).toEqual([{ content: '用户周五有面试', source: 'chat', createdAt: 100 }])
  })
})
```

- [x] **Step 2: Run test to verify failure**

Run: `npm test -- tests/store.test.ts`
Expected: FAIL because `saveMemory` and `searchMemories` do not exist.

- [x] **Step 3: Add shared type**

Add to `src/shared/types.ts`:

```ts
export interface MemoryFact {
  content: string
  source: string
  createdAt: number
}
```

- [x] **Step 4: Add `memories` table and methods**

Add to `Store.migrate()`:

```sql
CREATE TABLE IF NOT EXISTS memories (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  content TEXT NOT NULL,
  source TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
```

Add methods:

```ts
saveMemory(memory: MemoryFact): void {
  this.db
    .prepare('INSERT INTO memories (content, source, created_at) VALUES (@content, @source, @createdAt)')
    .run({ content: memory.content, source: memory.source, createdAt: memory.createdAt })
}

searchMemories(query: string, limit: number): MemoryFact[] {
  const terms = query
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean)
  const rows = this.db.prepare('SELECT content, source, created_at FROM memories ORDER BY created_at DESC').all()
  return rows
    .map((row) => ({
      content: row.content as string,
      source: row.source as string,
      createdAt: row.created_at as number
    }))
    .filter((memory) => terms.length === 0 || terms.some((term) => memory.content.toLowerCase().includes(term)))
    .slice(0, limit)
}
```

- [x] **Step 5: Run test to verify pass**

Run: `npm test -- tests/store.test.ts`
Expected: PASS.

## Task 3: Prompt Injection

**Files:**
- Modify: `src/main/ai/prompt.ts`
- Test: `tests/prompt.test.ts`

- [x] **Step 1: Write failing prompt test**

Append to `tests/prompt.test.ts`:

```ts
it('把长期记忆注入系统提示词', () => {
  const sys = buildSystemPrompt(
    { mood: 50, energy: 50, satiety: 50, activity: 50, updatedAt: 0 },
    [],
    null,
    null,
    [{ content: '用户周五有面试', source: 'chat', createdAt: 1 }]
  )

  expect(sys).toContain('[长期记忆]')
  expect(sys).toContain('用户周五有面试')
})
```

- [x] **Step 2: Run test to verify failure**

Run: `npm test -- tests/prompt.test.ts`
Expected: FAIL because `buildSystemPrompt()` does not accept memories.

- [x] **Step 3: Add memory prompt parameter**

Modify `buildSystemPrompt()` signature to accept `memories?: MemoryFact[]`, import `formatMemoryPrompt`, and append:

```ts
const memoryContext = memories && memories.length > 0 ? `\n\n${formatMemoryPrompt(memories)}` : ''
return `${PERSONA}\n\n[当前状态] ${mood}；${energy}。请让语气贴合这个状态。${relationshipContext}${personalityContext}${memoryContext}${fileContext}`
```

- [x] **Step 4: Run test to verify pass**

Run: `npm test -- tests/prompt.test.ts tests/memory.test.ts`
Expected: PASS.

## Task 4: Main IPC Memory Loop

**Files:**
- Modify: `src/main/ipc/handlers.ts`
- Test: `tests/handlers.test.ts`

- [x] **Step 1: Write failing handler tests**

Add tests that assert:

```ts
expect(store.searchMemories).toHaveBeenCalledWith('刚才文件里说了什么？', 5)
expect(buildSystemPrompt).toHaveBeenLastCalledWith(state, recentFiles, relationship, personality, retrievedMemories)
expect(store.saveMemory).toHaveBeenCalledWith({ content: expect.stringContaining('用户说：'), source: 'chat', createdAt: 500 })
```

For file ingestion:

```ts
expect(store.saveMemory).toHaveBeenCalledWith({
  content: '文件 notes.md：文件内容预览',
  source: 'file:notes.md',
  createdAt: 500
})
```

- [x] **Step 2: Run test to verify failure**

Run: `npm test -- tests/handlers.test.ts`
Expected: FAIL because handlers do not call memory methods.

- [x] **Step 3: Implement retrieval before chat**

In `chatStart`, after `last` is known:

```ts
const retrievedMemories = w.store.searchMemories(last, 5)
const systemPrompt = buildSystemPrompt(
  state,
  w.store.listRecentIngestedFiles(5),
  w.store.loadRelationship(),
  w.store.loadPersonality(),
  retrievedMemories
)
```

- [x] **Step 4: Implement memory writes after chat and file ingestion**

After chat completion and fallback completion, call:

```ts
for (const memory of extractMemoryCandidates(last, createdAt)) w.store.saveMemory(memory)
```

After successful file consume:

```ts
for (const memory of extractMemoryCandidates(result.preview, w.now(), `file:${result.name}`)) w.store.saveMemory(memory)
```

- [x] **Step 5: Run test to verify pass**

Run: `npm test -- tests/handlers.test.ts tests/memory.test.ts`
Expected: PASS.

## Task 5: Explicit File Ingestion Consent

**Files:**
- Modify: `src/shared/types.ts`
- Modify: `src/renderer/App.tsx`
- Modify: `src/renderer/pet/PetCanvas.tsx`
- Test: `tests/app-file-consume.test.tsx`

- [x] **Step 1: Write failing renderer test**

Update `tests/app-file-consume.test.tsx` to assert that after a sensed file is clicked, a consent prompt appears first and `window.petApi.consumeFile()` is not called until the user confirms.

Expected test behavior:

```ts
fireEvent.click(await screen.findByText('nearby.md 看起来很香，我可以吃吗？'))
expect(window.petApi.consumeFile).not.toHaveBeenCalled()
fireEvent.click(screen.getByText('同意读取'))
await waitFor(() => expect(window.petApi.consumeFile).toHaveBeenCalledWith('/tmp/nearby.md'))
```

- [x] **Step 2: Run test to verify failure**

Run: `npm test -- tests/app-file-consume.test.tsx`
Expected: FAIL because current click consumes immediately.

- [x] **Step 3: Implement minimal consent state**

In `App.tsx`, add:

```ts
const [pendingFileConsent, setPendingFileConsent] = useState<FileSensedPayload | null>(null)
```

Change pet click behavior to set consent instead of consuming:

```ts
const onRequestConsumeSensedFile = useCallback(() => {
  if (!sensedFile) return
  setPendingFileConsent(sensedFile)
  setFilePrompt({ id: Date.now(), text: `要读取 ${sensedFile.name} 并把要点记住吗？` })
}, [sensedFile])
```

Render a minimal consent panel with two buttons:

```tsx
{pendingFileConsent && (
  <div role="dialog" aria-label="文件读取确认">
    <button onClick={() => void confirmConsumeFile()}>同意读取</button>
    <button onClick={() => setPendingFileConsent(null)}>取消</button>
  </div>
)}
```

- [x] **Step 4: Run test to verify pass**

Run: `npm test -- tests/app-file-consume.test.tsx`
Expected: PASS.

## Task 6: Verification

- [x] Run `npm test`.
- [x] Run `npm run typecheck`.
- [x] Run `npm run build`.
- [x] Restart `npm run dev`.

## Manual Acceptance Checklist

- [ ] Clicking a sensed file asks for consent before reading.
- [ ] Cancel leaves the file unread and does not create memory.
- [ ] Agree reads the file, shows preview, and stores a file memory.
- [ ] A later chat question can retrieve and use the stored memory.
- [ ] No file is modified, moved, or deleted.
