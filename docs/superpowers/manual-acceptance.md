# Manual Acceptance Checklist

**Scope:** This file tracks behavior that cannot be fully proven by Vitest/typecheck/build because it depends on the real macOS desktop, Finder automation permissions, click-through window behavior, tray menus, and live model providers.

**Last synced:** 2026-06-02

---

## Automated Coverage Already Present

- [x] State engine events and decay are covered by unit tests.
- [x] Store persistence covers pet state, settings, chat history, ingested files, relationship, personality, and memory records.
- [x] Anthropic and OpenAI-compatible adapters have focused tests.
- [x] Settings panel exposes provider, model, base URL, and API key save flow.
- [x] Chat panel input and stream rendering are covered by component tests.
- [x] Mouse passthrough hit-region logic is covered by unit tests.
- [x] macOS file probe parsing and proximity selection are covered by unit tests.
- [x] File consumption handles accepted text files and unsupported/oversized/unreadable outcomes.
- [x] File ingestion consent blocks reading until the user confirms.
- [x] Long-term memory extraction, persistence, retrieval, and prompt injection are covered.

## Required Manual Acceptance

- [ ] Transparent overlay does not block normal desktop clicks outside active pet/panel regions.
- [ ] Pet can be clicked and dragged on the real desktop without click-through loss.
- [ ] Settings can be opened from the tray menu while other windows are present.
- [ ] Settings panel remains clickable and is not visually/interaction-wise hidden behind other windows.
- [ ] Chat input can be focused and typed into without triggering macOS desktop/window background interactions.
- [ ] Tray menu can show settings, show/hide pet, and exit the app.
- [ ] Anthropic provider streams a real response with a valid API key.
- [ ] OpenAI-compatible provider streams a real response with Bailian/DeepSeek-compatible base URL, model, and API key.
- [ ] macOS grants or has retained Finder automation permission for `osascript` file icon probing.
- [ ] Moving the pet near a visible Desktop/Finder file shows a file-specific bubble.
- [ ] Dragging a file toward the pet shows tease/prompt feedback before any file is read.
- [ ] Clicking a sensed file asks for consent before reading.
- [ ] Cancel leaves the file unread and does not create memory.
- [ ] Agree reads the file, shows preview, and stores a file memory.
- [ ] A later chat question can retrieve and use the stored memory.
- [ ] No sensed or consumed file is modified, moved, or deleted.

## Known Manual Gaps

- Pet visual polish is not accepted yet. The current priority remains functional behavior.
- Real model verification requires user-provided live credentials and provider endpoint details.
- Finder/Desktop sensing depends on macOS Automation permission and visible icon bounds returned by Finder.
