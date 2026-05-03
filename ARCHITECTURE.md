# Architecture Deep Dive

## System Design

### Component Hierarchy

```
App (_layout.tsx)
└── ChatScreen (index.tsx)
    ├── MessageList
    │   └── ChatMessage (for each message)
    │       └── StreamingCursor
    └── ChatInput
```

### Data Flow

```
User Input → ChatInput
    ↓
    Zustand Store (sendMessage)
    ↓
    SSE Parser (fetch + ReadableStream)
    ↓
    Character Queue
    ↓
    RAF Renderer (useStreamRenderer)
    ↓
    Store Updates (updateMessageContent)
    ↓
    React Re-render (optimized)
    ↓
    FlashList Virtualization
    ↓
    Display to User
```

### State Management Strategy

**Why Not Redux?**
- Too much boilerplate for this use case
- Actions, reducers, dispatchers add complexity
- Context with useReducer suffers from re-render issues

**Why Not Context?**
- Every consumer re-renders on any state change
- No built-in selectors
- Difficult to split into multiple contexts without Provider hell

**Why Zustand?**
- Minimal API: `create`, `set`, `get`
- Component re-renders only when subscribed slice changes
- No Provider wrapping needed
- Easy to test (just import the store)
- Built-in middleware (persist, devtools, immer)
- TypeScript support is excellent

### Streaming Architecture

#### Problem: Mobile Burst Effect

**Root Cause:**
1. Network delivers data in chunks (TCP packets, SSE events)
2. React Native bridge batches updates for performance
3. Screen refresh happens at discrete intervals (16.67ms for 60fps)
4. Result: Text appears in bursts, not smoothly

**Solution: RAF-Throttled Character Queue**

```typescript
// Instead of:
onSSEChunk(chunk) {
  setContent(prev => prev + chunk); // Burst!
}

// We do:
onSSEChunk(chunk) {
  queue.push(...chunk.split('')); // Split to chars
}

requestAnimationFrame(() => {
  const chars = queue.splice(0, 15); // Small batch
  setContent(prev => prev + chars.join(''));
  // Repeat next frame
});
```

**Why 15 characters per frame?**
- 60fps = 16.67ms per frame
- 15 chars/frame ≈ 900 chars/second
- Human reading speed: ~250 words/min ≈ 20 chars/sec
- 45x faster than reading = feels instantaneous
- Small enough to avoid batching
- Large enough to be efficient

### Concurrent Request Handling

**Scenario Timeline:**
```
T=0ms:    User sends "What is React?"
T=100ms:  Stream starts, renders "React is a..."
T=500ms:  User sends "Tell me about TypeScript" (interruption!)
```

**Bad Approach (leads to ghost updates):**
```typescript
// Don't do this:
sendMessage(text) {
  startStream(text); // Previous stream still active!
}
// Result: Both streams update the same message = garbled text
```

**Good Approach (our implementation):**
```typescript
sendMessage(text) {
  if (isStreaming) {
    abortController.abort();        // Stop old stream
    clearQueue();                   // Clear pending chars
    markCurrentAsCompleted();       // Freeze old message
  }
  
  const newController = new AbortController();
  startStream(text, newController); // Fresh stream
}
```

**Key Mechanisms:**
1. **AbortController:** Cancels fetch request
2. **Queue Clearing:** Prevents stale characters from rendering
3. **Message ID Check:** `if (activeStreamId === msgId)` before each update
4. **Status Update:** Mark aborted message as "completed" not "error"

### Memory Management

**Memory Leak Sources in Streaming Apps:**

1. **Uncancelled RAF callbacks**
   ```typescript
   // Leak:
   rafId = requestAnimationFrame(loop);
   // Fix:
   useEffect(() => () => cancelAnimationFrame(rafId), []);
   ```

2. **Dangling AbortControllers**
   ```typescript
   // Leak:
   const controller = new AbortController();
   startStream(controller.signal);
   // Fix:
   useEffect(() => () => controller.abort(), []);
   ```

3. **Unreleased Stream Readers**
   ```typescript
   // Leak:
   const reader = response.body.getReader();
   await reader.read();
   // Fix:
   try { await reader.read(); }
   finally { reader.releaseLock(); }
   ```

4. **Event Listeners**
   ```typescript
   // Leak:
   signal.addEventListener('abort', handler);
   // Fix:
   signal.addEventListener('abort', handler);
   return () => signal.removeEventListener('abort', handler);
   ```

5. **Timer References**
   ```typescript
   // Leak:
   setTimeout(reconnect, 1000);
   // Fix:
   const timerId = setTimeout(reconnect, 1000);
   return () => clearTimeout(timerId);
   ```

**Our Cleanup Strategy:**
- Every `useEffect` has a cleanup function
- Store keeps controllers in non-reactive refs
- SSE parser has explicit `cleanup()` method
- Component unmount → abort all streams

### Performance Optimizations

#### 1. FlashList vs FlatList

**FlatList Issues:**
- Renders all items initially (large first render)
- Recycles slowly (visible jank)
- Memory grows with message count

**FlashList Benefits:**
- Renders only visible + buffer
- Ultra-fast recycling (pre-rendered views)
- Constant memory (virtualization)
- Auto-tuning based on scroll speed

**Trade-off:** 50KB library size vs 10x performance gain = worth it.

#### 2. Selective Re-renders

**Problem:** Updating one message re-renders entire list

**Solution 1: React.memo**
```typescript
export const ChatMessage = React.memo(({ message }) => {
  // Only re-renders if message.id or message.content changes
});
```

**Solution 2: Zustand Selectors**
```typescript
// Don't do:
const { messages } = useChatStore(); // Re-renders on ANY state change

// Do:
const messages = useChatStore(state => state.messages); // Only on messages change
```

#### 3. RAF Throttling

**Without throttling:**
- SSE chunk arrives → setState → render → repeat 100+ times/sec
- React Native bridge overload
- Frame drops, UI jank

**With RAF throttling:**
- SSE chunks → queue (no render)
- RAF callback every 16ms → batch render
- Smooth 60fps, predictable performance

### Auto-Scroll Logic

**Requirement:** Auto-scroll only when user is "engaged" (near bottom)

**Implementation:**
```typescript
onScroll(event) {
  const { contentOffset, contentSize, layoutMeasurement } = event.nativeEvent;
  const distanceFromBottom = contentSize.height - contentOffset.y - layoutMeasurement.height;
  isNearBottom = distanceFromBottom < THRESHOLD; // 100px
}

onContentSizeChange(width, height) {
  if (isNearBottom && height > lastHeight) {
    scrollToEnd({ animated: true });
  }
  lastHeight = height;
}
```

**Edge Cases Handled:**
1. User scrolls up → disable auto-scroll
2. User scrolls to bottom → re-enable auto-scroll
3. New message while user at top → don't hijack scroll
4. User sends message → always scroll to bottom

### Testing Strategy

**Unit Tests (Jest):**
- SSE parser with mocked fetch
- Store actions in isolation
- Utility functions

**Integration Tests:**
- Full streaming flow with mocked network
- Concurrent request scenarios
- Cleanup verification

**Manual Tests (required for mobile-specific issues):**
- Actual device testing (iOS/Android)
- Scroll performance with 100+ messages
- Network interruption handling
- App backgrounding/foregrounding

**Why No E2E Tests?**
- Adds complexity (Detox setup)
- Mobile testing is flaky
- Manual testing catches UX issues better
- For production, add Detox or Maestro

## Technology Choices: Alternatives Considered

### State Management

| Option | Pros | Cons | Verdict |
|--------|------|------|---------|
| Redux Toolkit | Industry standard, DevTools | Boilerplate, overkill for this | ❌ |
| Context + useReducer | No dependencies | Re-render issues, verbose | ❌ |
| Jotai | Atomic, flexible | Less familiar, same size as Zustand | ⚠️ |
| Zustand | Minimal, fast, easy | Less features than Redux | ✅ |

### List Rendering

| Option | Pros | Cons | Verdict |
|--------|------|------|---------|
| FlatList | Built-in, no deps | Slow, memory issues | ❌ |
| RecyclerListView | Fast | Complex API, more code | ⚠️ |
| FlashList | Fastest, easy API | +50KB bundle | ✅ |

### Streaming Library

| Option | Pros | Cons | Verdict |
|--------|------|------|---------|
| react-native-sse | Easy to use | Violates constraint | ❌ |
| eventsource-parser | Tiny, focused | Still a library | ❌ |
| Custom (fetch + ReadableStream) | Full control | More code | ✅ |

### UI Library

| Option | Pros | Cons | Verdict |
|--------|------|------|---------|
| React Native Paper | Material Design, polished | +200KB, opinionated | ❌ |
| NativeBase | Comprehensive | +300KB, slow | ❌ |
| Custom Components | Lightweight, flexible | More design work | ✅ |

## Future Improvements

### Performance
- [ ] Implement virtual scrolling for very long messages
- [ ] Add message pagination (load older on scroll)
- [ ] Optimize re-renders with `useMemo` for complex calculations
- [ ] Add Hermes engine for faster JS execution

### Features
- [ ] Message editing and deletion
- [ ] Regenerate response
- [ ] Copy message to clipboard
- [ ] Search in conversation
- [ ] Export conversation
- [ ] Share conversation

### Technical Debt
- [ ] Add E2E tests (Detox or Maestro)
- [ ] Add error boundary for graceful failures
- [ ] Add analytics/telemetry
- [ ] Add crash reporting (Sentry)
- [ ] Add performance monitoring

### Scalability
- [ ] Support multiple conversations
- [ ] Cloud sync (Firebase/Supabase)
- [ ] Offline support with AsyncStorage
- [ ] Background streaming (when app is backgrounded)

---

This architecture prioritizes:
1. **Performance:** RAF throttling, FlashList, selective re-renders
2. **Reliability:** Comprehensive cleanup, error handling
3. **Maintainability:** Clear separation of concerns, TypeScript
4. **User Experience:** Smooth streaming, smart auto-scroll, haptic feedback
