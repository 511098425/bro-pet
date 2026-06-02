# Active Companion Idle MVP Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a small proactive-companion loop so the pet can notice user inactivity, respect quiet settings, and occasionally show an active bubble or notification without spamming.

**Architecture:** Keep idle decisions in pure main-process helpers so behavior is testable. Main process owns scheduling and notifications; renderer only displays typed proactive prompts. Settings remain in the existing `settings` table and are surfaced through the current settings IPC flow.

**Tech Stack:** Electron main IPC, TypeScript pure helpers, React settings UI, Vitest.

**Status (2026-06-02):** Planned. This is the next clear development stage after file sensing, ingestion consent, chat history, relationship/personality, and long-term memory.

---

## File Structure

- Create `src/main/companion/proactive.ts`: pure idle/cooldown/do-not-disturb decision helper.
- Modify `src/shared/types.ts`: add proactive settings, prompt payload, and IPC channel.
- Modify `src/main/persistence/store.ts`: reuse settings table for proactive settings keys.
- Modify `src/main/index.ts`: run proactive scheduler and send renderer prompt/notification events.
- Modify `src/main/ipc/handlers.ts`: include proactive settings in get/save settings.
- Modify `src/preload/index.ts`: expose `onProactivePrompt`.
- Modify `src/renderer/App.tsx`: receive proactive prompt and show a bubble.
- Modify `src/renderer/settings/SettingsPanel.tsx`: add enable/quiet-hours controls.
- Tests:
  - `tests/proactive.test.ts`
  - `tests/store.test.ts`
  - `tests/handlers.test.ts`
  - `tests/settings-panel.test.tsx`

## Task 1: Pure Proactive Decision Helper

**Files:**
- Create: `src/main/companion/proactive.ts`
- Test: `tests/proactive.test.ts`

- [ ] **Step 1: Write failing tests**

```ts
import { describe, expect, it } from 'vitest'
import { shouldPromptProactively } from '../src/main/companion/proactive'

describe('proactive companion helper', () => {
  it('prompts after enough idle time and cooldown', () => {
    expect(
      shouldPromptProactively({
        now: 10_000,
        lastUserActivityAt: 0,
        lastPromptAt: -60_000,
        enabled: true,
        quietHoursEnabled: false,
        quietStartHour: 23,
        quietEndHour: 8,
        idleThresholdMs: 5_000,
        cooldownMs: 30_000
      })
    ).toEqual({ ok: true, reason: 'ready' })
  })

  it('does not prompt during cooldown', () => {
    expect(
      shouldPromptProactively({
        now: 10_000,
        lastUserActivityAt: 0,
        lastPromptAt: 5_000,
        enabled: true,
        quietHoursEnabled: false,
        quietStartHour: 23,
        quietEndHour: 8,
        idleThresholdMs: 5_000,
        cooldownMs: 30_000
      })
    ).toEqual({ ok: false, reason: 'cooldown' })
  })
})
```

- [ ] **Step 2: Run test to verify failure**

Run: `npm test -- tests/proactive.test.ts`
Expected: FAIL because `src/main/companion/proactive.ts` does not exist.

- [ ] **Step 3: Implement helper**

```ts
export interface ProactiveDecisionInput {
  now: number
  lastUserActivityAt: number
  lastPromptAt: number
  enabled: boolean
  quietHoursEnabled: boolean
  quietStartHour: number
  quietEndHour: number
  idleThresholdMs: number
  cooldownMs: number
}

export type ProactiveDecision =
  | { ok: true; reason: 'ready' }
  | { ok: false; reason: 'disabled' | 'active' | 'cooldown' | 'quiet-hours' }

export function shouldPromptProactively(input: ProactiveDecisionInput): ProactiveDecision {
  if (!input.enabled) return { ok: false, reason: 'disabled' }
  if (input.now - input.lastUserActivityAt < input.idleThresholdMs) return { ok: false, reason: 'active' }
  if (input.now - input.lastPromptAt < input.cooldownMs) return { ok: false, reason: 'cooldown' }
  if (input.quietHoursEnabled && isQuietHour(new Date(input.now), input.quietStartHour, input.quietEndHour)) {
    return { ok: false, reason: 'quiet-hours' }
  }
  return { ok: true, reason: 'ready' }
}

function isQuietHour(date: Date, startHour: number, endHour: number): boolean {
  const hour = date.getHours()
  if (startHour === endHour) return true
  if (startHour < endHour) return hour >= startHour && hour < endHour
  return hour >= startHour || hour < endHour
}
```

- [ ] **Step 4: Run test to verify pass**

Run: `npm test -- tests/proactive.test.ts`
Expected: PASS.

## Task 2: Settings Contract

**Files:**
- Modify: `src/shared/types.ts`
- Modify: `src/main/ipc/handlers.ts`
- Test: `tests/handlers.test.ts`

- [ ] **Step 1: Extend shared settings type**

Add to `PublicSettings`:

```ts
proactiveEnabled: boolean
quietHoursEnabled: boolean
quietStartHour: number
quietEndHour: number
```

- [ ] **Step 2: Add handler tests**

Add assertions that default settings include:

```ts
expect(settings).toMatchObject({
  proactiveEnabled: true,
  quietHoursEnabled: true,
  quietStartHour: 23,
  quietEndHour: 8
})
```

Add save assertions for the same fields.

- [ ] **Step 3: Run test to verify failure**

Run: `npm test -- tests/handlers.test.ts`
Expected: FAIL because proactive settings are not returned or saved.

- [ ] **Step 4: Implement settings read/write**

In `settingsGet`, parse settings-table strings with these defaults:

```ts
proactiveEnabled: w.store.getSetting('proactiveEnabled') !== 'false',
quietHoursEnabled: w.store.getSetting('quietHoursEnabled') !== 'false',
quietStartHour: Number(w.store.getSetting('quietStartHour') ?? 23),
quietEndHour: Number(w.store.getSetting('quietEndHour') ?? 8)
```

In `settingsSave`, persist provided values as strings.

- [ ] **Step 5: Run test to verify pass**

Run: `npm test -- tests/handlers.test.ts`
Expected: PASS.

## Task 3: Renderer Prompt Event

**Files:**
- Modify: `src/shared/types.ts`
- Modify: `src/preload/index.ts`
- Modify: `src/renderer/App.tsx`
- Test: `tests/app-file-consume.test.tsx`

- [ ] **Step 1: Add IPC contract**

Add:

```ts
export interface ProactivePromptPayload {
  text: string
  createdAt: number
}
```

Add `proactivePrompt: 'proactive:prompt'` to `IPC`, and `onProactivePrompt(cb: (p: ProactivePromptPayload) => void): () => void` to `PetApi`.

- [ ] **Step 2: Expose preload listener**

Expose an `onProactivePrompt` listener using the same unsubscribe pattern as `onFileSensed`.

- [ ] **Step 3: Add renderer test**

Simulate a proactive prompt callback and assert the bubble text appears:

```ts
expect(await screen.findByText('休息一下，要不要摸摸我？')).toBeInTheDocument()
```

- [ ] **Step 4: Run test to verify failure**

Run: `npm test -- tests/app-file-consume.test.tsx`
Expected: FAIL until the listener is rendered.

- [ ] **Step 5: Render proactive bubble**

In `App.tsx`, register `window.petApi.onProactivePrompt`, then set the existing file/pet prompt state with the payload text.

- [ ] **Step 6: Run test to verify pass**

Run: `npm test -- tests/app-file-consume.test.tsx`
Expected: PASS.

## Task 4: Main Scheduler

**Files:**
- Modify: `src/main/index.ts`
- Test: `tests/proactive.test.ts`

- [ ] **Step 1: Track user activity timestamps**

Treat these as user activity: pet hover, pet bounds update, settings active, state event, chat start, and file consume.

- [ ] **Step 2: Add scheduler**

Every 60 seconds, call `shouldPromptProactively()` with:

```ts
idleThresholdMs: 10 * 60 * 1000
cooldownMs: 45 * 60 * 1000
```

When ready, send `IPC.proactivePrompt` with one short line:

```ts
{ text: '休息一下，要不要摸摸我？', createdAt: now }
```

- [ ] **Step 3: Run focused tests**

Run: `npm test -- tests/proactive.test.ts tests/handlers.test.ts`
Expected: PASS.

## Task 5: Settings UI

**Files:**
- Modify: `src/renderer/settings/SettingsPanel.tsx`
- Test: `tests/settings-panel.test.tsx`

- [ ] **Step 1: Add component test**

Assert settings show controls for proactive companion and quiet hours, and saving sends the four fields.

- [ ] **Step 2: Run test to verify failure**

Run: `npm test -- tests/settings-panel.test.tsx`
Expected: FAIL until controls exist.

- [ ] **Step 3: Implement controls**

Add one checkbox for proactive companion, one checkbox for quiet hours, and numeric hour inputs for start/end. Keep the existing provider/model/API form unchanged.

- [ ] **Step 4: Run test to verify pass**

Run: `npm test -- tests/settings-panel.test.tsx`
Expected: PASS.

## Task 6: Verification

- [ ] Run `npm test`.
- [ ] Run `npm run typecheck`.
- [ ] Run `npm run build`.
- [ ] Restart `npm run dev` for manual validation.

## Manual Acceptance Checklist

- [ ] With proactive enabled, no prompt appears while the user is actively interacting.
- [ ] After 10 minutes idle, the pet shows one proactive bubble.
- [ ] No second proactive bubble appears inside the 45-minute cooldown.
- [ ] Quiet hours suppress proactive prompts.
- [ ] Disabling proactive companion suppresses proactive prompts.
- [ ] Settings persist after app restart.
