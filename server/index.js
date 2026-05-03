/**
 * Mock SSE Backend for Testing
 * 
 * This Express server simulates an LLM streaming endpoint:
 * - Streams responses token-by-token
 * - Adds realistic delays (10-50ms per token) to test smoothness
 * - Returns OpenAI-compatible SSE format
 * - No API keys required for local testing
 */

const express = require('express');
const app = express();
const PORT = 3000;

app.use(express.json());

// CORS middleware for React Native development
app.use((req, res, next) => {
  res.header('Access-Control-Allow-Origin', '*');
  res.header('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.header('Access-Control-Allow-Headers', 'Content-Type, Accept');
  
  if (req.method === 'OPTIONS') {
    return res.sendStatus(200);
  }
  
  next();
});

/**
 * Mock responses that simulate different LLM outputs
 */
const mockResponses = [
  "Hello! I'm a streaming AI assistant. I'm here to demonstrate smooth character-by-character rendering on mobile devices. This helps prevent the 'bursting' effect where text appears in chunks.",
  
  "Here's a longer response to test performance: Lorem ipsum dolor sit amet, consectetur adipiscing elit. Sed do eiusmod tempor incididunt ut labore et dolore magna aliqua. Ut enim ad minim veniam, quis nostrud exercitation ullamco laboris nisi ut aliquip ex ea commodo consequat.",
  
  "Let me explain how SSE streaming works: Server-Sent Events (SSE) is a server push technology enabling a client to receive automatic updates from a server via HTTP connection. The server can send multiple messages over time, which is perfect for streaming LLM responses.",
  
  "Technical details: The client maintains a persistent connection, and the server sends data prefixed with 'data: '. Each event is separated by double newlines. This is much simpler than WebSockets for one-directional streaming!",
  
  "React Native optimization: To prevent UI jitter, we use requestAnimationFrame to throttle rendering at 60fps. This ensures smooth character-by-character display without overwhelming the React Native bridge.",
];

/**
 * Main streaming endpoint
 * POST /api/chat
 * Body: { message: string }
 */
app.post('/api/chat', async (req, res) => {
  const { message } = req.body;
  
  // Set SSE headers
  res.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache',
    'Connection': 'keep-alive',
  });

  // Select a response (cycle through based on message length)
  const responseText = mockResponses[message.length % mockResponses.length];
  
  // Split into tokens (words + spaces for realistic streaming)
  const tokens = responseText.split(/(\s+)/);
  
  console.log(`[${new Date().toISOString()}] Streaming ${tokens.length} tokens...`);

  try {
    for (let i = 0; i < tokens.length; i++) {
      const token = tokens[i];
      
      // Random delay between 10-50ms to simulate realistic LLM streaming
      const delay = Math.random() * 40 + 10;
      await sleep(delay);

      // Send in OpenAI streaming format
      const chunk = {
        id: `chatcmpl-${Date.now()}`,
        object: 'chat.completion.chunk',
        created: Date.now(),
        model: 'gpt-4',
        choices: [
          {
            index: 0,
            delta: {
              content: token,
            },
            finish_reason: null,
          },
        ],
      };

      res.write(`data: ${JSON.stringify(chunk)}\n\n`);

      // Check if client disconnected
      if (res.writableEnded) {
        console.log('Client disconnected');
        break;
      }
    }

    // Send completion signal
    res.write('data: [DONE]\n\n');
    res.end();
    
    console.log(`[${new Date().toISOString()}] Stream completed`);
  } catch (error) {
    console.error('Streaming error:', error);
    res.end();
  }
});

/**
 * Health check endpoint
 */
app.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

/**
 * Utility function for async delays
 */
function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

// Handle client disconnect gracefully
app.use((req, res, next) => {
  req.on('close', () => {
    console.log('Request closed by client');
  });
  next();
});

app.listen(PORT, () => {
  console.log(`Mock LLM Server running on http://localhost:${PORT}`);
  console.log(`Streaming endpoint: POST http://localhost:${PORT}/api/chat`);
  console.log(`Health check: GET http://localhost:${PORT}/health`);
});
