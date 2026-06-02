# macOS File Sensing MVP Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Let the desktop pet sense nearby visible macOS desktop/Finder files and react with a curious expression and file-specific bubble.

**Architecture:** Main process owns file sensing. Renderer reports the pet's screen bounds; main polls a macOS file probe, compares nearby file bounds, and sends typed `file:sensed` events to the renderer. Renderer owns presentation: curious/excited animation clips and polished bubbles.

**Tech Stack:** Electron main IPC, TypeScript pure distance logic, AppleScript via `osascript` for macOS Finder/Desktop icon probing, React + three.js renderer animation.

**Status (2026-06-02):** Complete. Implementation is present in `src/main/file-sensing`, `src/main/index.ts`, `src/shared/types.ts`, `src/preload/index.ts`, `src/renderer/App.tsx`, `src/renderer/pet/PetCanvas.tsx`, `src/renderer/pet/animator.ts`, and `src/renderer/pet/minion.ts`. Latest verification passed: `npm test` (23 files / 91 tests), `npm run typecheck`, and `npm run build`.

---

## File Structure

- Create `src/main/file-sensing/fileProbe.ts`: parse AppleScript output, build AppleScript, run `osascript`, expose `probeVisibleFiles()`.
- Create `src/main/file-sensing/fileSensing.ts`: pure proximity selection and state throttling.
- Modify `src/main/index.ts`: poll visible files near latest pet bounds and send `IPC.fileSensed`.
- Modify `src/shared/types.ts`: add file sensing types and IPC channel.
- Modify `src/preload/index.ts`: expose `onFileSensed`.
- Modify `src/renderer/App.tsx`: hold sensed-file state and pass it to `PetCanvas`.
- Modify `src/renderer/pet/PetCanvas.tsx`: show sensed-file bubble and pass curious flag to animator.
- Modify `src/renderer/pet/animator.ts`: add `curious`/`excited` selection and animation.
- Modify `src/renderer/pet/minion.ts`: expose pupil meshes so expression can visibly change.
- Tests:
  - `tests/file-probe.test.ts`
  - `tests/file-sensing.test.ts`
  - update `tests/animator.test.ts`
  - update `tests/minion.test.ts`

## Tasks

### Task 1: File Probe and Proximity Logic

- [x] Add tests for parsing desktop/Finder file rows and picking the nearest file within 190px.
- [x] Implement `fileProbe.ts` parser and AppleScript runner.
- [x] Implement `fileSensing.ts` pure proximity selector.
- [x] Run `npm test -- tests/file-probe.test.ts tests/file-sensing.test.ts`.

### Task 2: Main IPC Polling

- [x] Add `FileSensedPayload` and `IPC.fileSensed`.
- [x] Wire main polling at 700ms using latest pet bounds.
- [x] Send `file:sensed` only when nearest file identity changes or reappears after clear.
- [x] Expose `window.petApi.onFileSensed`.
- [x] Run `npm test -- tests/handlers.test.ts tests/mouse-passthrough.test.ts`.

### Task 3: Renderer Reaction and Expression

- [x] Add `curious` and `excited` clips.
- [x] Expose pupils in `MinionParts`.
- [x] Apply eye/pupil/mouth/body/arm changes for curious/excited.
- [x] Show file-specific bubble when `file:sensed` arrives.
- [x] Run `npm test -- tests/animator.test.ts tests/minion.test.ts`.

### Task 4: Verification

- [x] Run `npm test`.
- [x] Run `npm run typecheck`.
- [x] Run `npm run build`.
- [x] Restart `npm run dev` for manual validation.

## Manual Acceptance Checklist

- [ ] macOS grants/retains Finder automation permission for `osascript` file icon probing.
- [ ] Moving the pet near a visible desktop/Finder file shows a file-specific bubble.
- [ ] Dragging a file toward the pet shows tease/prompt feedback before drop.
- [ ] Clicking the pet while a sensed text file is active consumes the file and shows a preview bubble.
- [ ] Unsupported or oversized files produce friendly refusal bubbles.
