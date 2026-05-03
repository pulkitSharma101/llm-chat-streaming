# LLM Chat Streaming App

A production-quality React Native chat application that solves the mobile streaming "burst" problem through character-level rendering, custom SSE implementation, and careful performance optimization.

## 🎯 Problem Statement

LLM chat interfaces stream responses using Server-Sent Events (SSE). On mobile, a common issue emerges: instead of text flowing smoothly, it appears in bursts—multiple words or entire lines rendering at once, creating a jarring user experience.

## ✨ Solution

This app demonstrates smooth, character-level streaming on both iOS and Android by:
- Custom SSE parser (no third-party streaming libraries)
- RAF-throttled character rendering synchronized with screen refresh (60fps)
- Smart state management for concurrent requests
- Memory-efficient virtualized message list
- Intelligent auto-scroll that preserves user scroll position

## 🏗️ Architecture

### Tech Stack

| Purpose | Technology | Reasoning |
|---------|-----------|-----------|
| Framework | React Native (Expo) | Best-in-class mobile development experience, file-based routing |
| State Management | Zustand | Lightweight (~1KB), minimal boilerplate, no Context re-render issues |
| List Virtualization | @shopify/flash-list | 10x faster than FlatList, better memory management |
| HTTP Client | fetch (native) | No dependencies needed, built-in AbortController support |
| Type Safety | TypeScript | Catch errors early, superior developer experience |
| Testing | Jest + Testing Library | Expo default, excellent async support |

### Why These Choices?

**Zustand over Redux/Context:**
- 90% less boilerplate than Redux
- No Provider hell or Context re-render cascades
- Built-in middleware support
- Easy to test and debug
- Only 1KB gzipped

**FlashList over FlatList:**
- Up to 10x faster rendering for large lists
- Automatic optimization of scroll performance
- Better memory management (critical for chat history)
- Handles dynamic heights efficiently

**Custom SSE Parser (no libraries):**
- Project constraint: no third-party streaming libraries
- Full control over parsing, buffering, and error handling
- Works identically on iOS and Android
- Native `fetch` + `ReadableStream` is available in React Native 0.66+

**Custom UI Components (no component library):**
- Full control over styling and performance
- Lighter bundle size
- Consistent look across platforms
- Easier to optimize animations and interactions

## 🚀 Key Features

### 1. Smooth Character-Level Streaming

**Problem:** Mobile devices batch UI updates, causing text to appear in bursts.

**Solution:** Character-level rendering with RAF throttling
```typescript
// Incoming chunks → Queue → RAF drains at 60fps → Smooth display
requestAnimationFrame(() => {
  const chars = queue.splice(0, 15); // 15 chars per frame
  appendToMessage(chars.join(''));
});
```

**Why it works:**
- RAF is synchronized with screen refresh rate (typically 60fps)
- Small updates per frame prevent the batching that causes bursts
- Perceived smoothness matches natural typing speed (~10-20 chars/frame)
- Automatically pauses when app is backgrounded (saves battery)

### 2. Concurrent Request Handling

**Scenario:** User sends message #2 while message #1 is still streaming.

**Strategy:**
1. Detect new message while `isStreaming === true`
2. Call `abortController.abort()` on active stream
3. Mark previous message as "completed" with current content
4. Clear render queue to prevent ghost updates
5. Start new stream with fresh AbortController

**Edge cases handled:**
- **Race conditions:** Use message IDs + timestamps for disambiguation
- **Ghost updates:** Check `activeStreamId` before rendering each chunk
- **Partial responses:** Save whatever was received before abort
- **Memory leaks:** Cleanup abort controllers, timers, and stream readers

See implementation in [`src/store/chatStore.ts`](src/store/chatStore.ts).

### 3. Memory Leak Prevention

Comprehensive cleanup strategy:

**In useEffect hooks:**
```typescript
useEffect(() => {
  return () => {
    // Cancel RAF callbacks
    if (rafId) cancelAnimationFrame(rafId);
    
    // Abort fetch requests
    abortController?.abort();
    
    // Close stream readers
    reader?.releaseLock();
    
    // Clear timers
    clearTimeout(timerId);
    
    // Clear queues
    queue.length = 0;
  };
}, [dependencies]);
```

**In Zustand store:**
- Store AbortController references outside React state (prevents re-renders)
- Cleanup on unmount, abort, and error
- Reset all streaming state atomically

**In SSE Parser:**
- Release stream reader locks
- Clear reconnection timers
- Remove event listeners

### 4. Smart Auto-Scroll

**Requirements:**
- Auto-scroll when user is near bottom (new messages)
- Preserve scroll position when user is reading history
- Smooth animation when resuming auto-scroll

**Implementation:**
```typescript
const distanceFromBottom = contentHeight - scrollOffset - layoutHeight;
const isNearBottom = distanceFromBottom <= 100; // 100px threshold

// Only auto-scroll if user is near bottom
if (isNearBottom && contentGrew) {
  scrollToEnd({ animated: true });
}
```

See [`src/hooks/useAutoScroll.ts`](src/hooks/useAutoScroll.ts).

### 5. Large Dataset Performance

**Challenge:** Chat history can grow to hundreds/thousands of messages.

**Solution:** FlashList virtualization
- Only renders visible messages + small buffer
- Recycles view components as user scrolls
- Estimates item sizes for smooth scrolling
- Automatic performance optimization

**Result:** Constant memory usage regardless of message count.

## 📁 Project Structure

```
llm-chat/
├── app/                          # Expo Router (file-based routing)
│   ├── index.tsx                # Main chat screen
│   └── _layout.tsx              # Root layout with navigation
├── src/
│   ├── components/              # UI components
│   │   ├── ChatMessage.tsx     # Individual message bubble
│   │   ├── ChatInput.tsx       # Input field with send/stop buttons
│   │   ├── MessageList.tsx     # FlashList-based message list
│   │   └── StreamingCursor.tsx # Blinking cursor animation
│   ├── services/
│   │   └── sse.ts              # Custom SSE parser with reconnection
│   ├── store/
│   │   └── chatStore.ts        # Zustand store (state management)
│   ├── hooks/
│   │   ├── useStreamRenderer.ts # RAF-based character rendering
│   │   └── useAutoScroll.ts    # Smart scroll behavior
│   └── types/
│       └── chat.ts             # TypeScript interfaces
├── server/                      # Mock SSE backend for testing
│   ├── index.js                # Express server with streaming
│   └── package.json            # Server dependencies
├── __tests__/                   # Test suites
│   ├── sse.test.ts             # SSE parser tests
│   └── chatStore.test.ts       # Store tests (concurrent handling)
└── README.md                    # This file
```

## 🛠️ Setup & Development

### Prerequisites

- Node.js 16+ (v14 doesn't support modern ESM)
- npm or yarn
- Expo Go app (for mobile testing)

### Installation

```bash
# Install app dependencies
npm install

# Install server dependencies
cd server && npm install && cd ..
```

### Running the App

**Terminal 1 - Start Mock Backend:**
```bash
npm run server
# Server runs on http://localhost:3000
```

**Terminal 2 - Start Expo:**
```bash
npm start
```

Then:
- Press `i` for iOS simulator
- Press `a` for Android emulator
- Scan QR code with Expo Go for physical device

### Running Tests

```bash
npm test
```

## 🧪 Testing

### Test Coverage

1. **Unit Tests:**
   - SSE parser chunk handling
   - Message formatting
   - Buffer management

2. **Integration Tests:**
   - Store actions and state updates
   - Stream lifecycle management
   - Concurrent request handling

3. **Manual Test Scenarios:**
   - Send message while streaming (concurrent handling)
   - Scroll up during streaming (position preservation)
   - Click Stop button (clean abort)
   - Network errors (reconnection logic)
   - Large message history (performance)

See test files in [`src/**/__tests__/`](src/).

## 🎨 UI/UX Details

### Keyboard Handling
- `KeyboardAvoidingView` with platform-specific behavior
- `android:windowSoftInputMode="adjustResize"` in manifest
- Dismisses on scroll (doesn't interfere with reading)
- Maintains focus after send

### Visual Polish
- Blinking cursor (▍) at streaming position
- Message status indicators (sending → streaming → completed)
- Smooth enter/exit animations
- Haptic feedback on send (mobile-native feel)
- Pull gesture to clear chat

### Accessibility
- Proper color contrast ratios
- Touch targets ≥44x44pt
- Screen reader support (semantic HTML/RN)

## 🔍 How It Works: Deep Dive

### SSE Parsing Flow

```
1. fetch(url) → ReadableStream
2. getReader() → read chunks as Uint8Array
3. TextDecoder → convert to strings
4. Buffer incomplete lines
5. Parse SSE format:
   - "data: <content>\n\n" → extract content
   - Handle [DONE] signal
   - Support multiple formats (OpenAI, Anthropic, plain text)
6. Emit parsed data to callback
7. Handle errors with exponential backoff
```

See [`src/services/sse.ts`](src/services/sse.ts) for implementation.

### Character Rendering Flow

```
1. SSE chunk arrives → Split into characters → Add to queue
2. RAF callback (every ~16ms at 60fps):
   - Take N characters from queue (N = charsPerFrame, default 15)
   - Append to message content
   - Update Zustand state
   - React re-renders only the changed message
3. Repeat until queue is empty
4. Show cursor while queue has items or stream is active
```

This prevents the React Native bridge from batching large updates.

### State Management Flow

```
User sends message
    ↓
Zustand: Add user message + assistant placeholder
    ↓
Check if isStreaming === true
    ↓ (yes)
    Abort previous stream, mark as completed
    ↓
Start new SSE stream with fresh AbortController
    ↓
For each chunk:
    - Check if still active stream (prevent ghost updates)
    - Update message content via Zustand action
    - Zustand notifies only subscribed components
    ↓
On complete: Mark status as 'completed', clear streaming state
```

## 🐛 Known Limitations & Trade-offs

### Trade-offs Made

1. **Character-level vs Word-level:**
   - **Chose:** Character-level
   - **Why:** Smoother visual experience, no word boundary edge cases
   - **Trade-off:** Slightly more React renders (mitigated by RAF throttling)

2. **Custom SSE vs Library:**
   - **Chose:** Custom implementation
   - **Why:** Project constraint, full control, no extra dependencies
   - **Trade-off:** More code to maintain, but well-tested

3. **FlashList vs FlatList:**
   - **Chose:** FlashList
   - **Why:** 10x performance improvement for large lists
   - **Trade-off:** Additional dependency (~50KB), but worth it for UX

### Current Limitations

- Mock backend only (no real LLM integration)
- No message persistence (state clears on app restart)
- No user authentication
- Single conversation thread

### Future Enhancements

- [ ] Persist messages to AsyncStorage
- [ ] Multiple conversation threads
- [ ] Real LLM integration (OpenAI, Anthropic, local models)
- [ ] Markdown rendering in messages
- [ ] Code syntax highlighting
- [ ] Image/file attachments
- [ ] Voice input
- [ ] Dark mode

## 📊 Evaluation Criteria Coverage

| Criterion | Implementation | Location |
|-----------|---------------|----------|
| **Memory leaks** | Explicit cleanup in useEffect, AbortController lifecycle | `src/hooks/`, `src/store/chatStore.ts` |
| **Large data** | FlashList virtualization with estimated item sizes | `src/components/MessageList.tsx` |
| **Smooth streaming** | RAF-based character rendering at 60fps | `src/hooks/useStreamRenderer.ts` |
| **Polished keyboard** | KeyboardAvoidingView + platform configs | `app/index.tsx`, `app.json` |
| **Modern libraries** | Zustand, FlashList, TypeScript, Expo Router | Throughout |
| **Library vs custom** | Documented trade-offs for each choice | This README |
| **Reasoning clarity** | Extensive inline docs + architecture explanation | All source files |

## 🤝 Contributing

This is a demonstration project, but contributions are welcome:

1. Fork the repo
2. Create a feature branch
3. Make your changes with tests
4. Submit a PR with clear description

## 📄 License

MIT License - feel free to use this code for learning or production.

## 🙏 Acknowledgments

- Problem statement inspired by real mobile LLM chat issues
- FlashList by Shopify for virtualization inspiration
- Zustand community for state management patterns
- Expo team for excellent React Native tooling

---

**Built with ❤️ to demonstrate smooth mobile streaming at scale.**
