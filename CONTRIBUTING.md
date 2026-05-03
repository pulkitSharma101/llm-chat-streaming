# Contributing to LLM Chat Streaming

Thank you for your interest in contributing! This document provides guidelines and information for contributors.

## Code of Conduct

Be respectful, inclusive, and constructive. We're all here to learn and build together.

## Getting Started

1. Fork the repository
2. Clone your fork: `git clone https://github.com/YOUR_USERNAME/llm-chat-streaming.git`
3. Create a branch: `git checkout -b feature/your-feature-name`
4. Make your changes
5. Test thoroughly
6. Commit with clear messages
7. Push and create a Pull Request

## Development Setup

See [SETUP.md](SETUP.md) for detailed instructions.

Quick version:
```bash
npm install
npm run server  # Terminal 1
npm start       # Terminal 2
```

## Code Style

- **TypeScript:** Use strict mode, provide types for all functions
- **Formatting:** Prettier (runs automatically)
- **Linting:** ESLint (fix issues before committing)
- **Comments:** Explain "why" not "what"

Run before committing:
```bash
npm run lint
npm test
```

## Commit Messages

Follow conventional commits format:

```
type(scope): subject

body (optional)

footer (optional)
```

**Types:**
- `feat`: New feature
- `fix`: Bug fix
- `docs`: Documentation changes
- `style`: Formatting, missing semicolons, etc.
- `refactor`: Code restructuring
- `test`: Adding tests
- `chore`: Maintenance tasks

**Examples:**
```
feat(chat): add message deletion feature
fix(sse): handle reconnection after network error
docs(readme): add troubleshooting section
```

## Pull Request Process

1. **Update documentation** if you changed APIs or added features
2. **Add tests** for new functionality
3. **Ensure CI passes** (tests, lints, builds)
4. **Keep PRs focused** - one feature/fix per PR
5. **Describe changes** clearly in PR description

### PR Template

```markdown
## Description
Brief description of changes

## Type of Change
- [ ] Bug fix
- [ ] New feature
- [ ] Breaking change
- [ ] Documentation update

## Testing
- [ ] Added/updated tests
- [ ] Tested on iOS
- [ ] Tested on Android
- [ ] Manual testing performed

## Screenshots (if applicable)
Add screenshots or videos

## Checklist
- [ ] Code follows style guidelines
- [ ] Self-reviewed the code
- [ ] Commented complex code
- [ ] Updated documentation
- [ ] No console warnings
- [ ] Tested edge cases
```

## Areas for Contribution

### High Priority
- [ ] Real LLM API integration (OpenAI, Anthropic, local models)
- [ ] Message persistence (AsyncStorage)
- [ ] Dark mode support
- [ ] Markdown rendering in messages
- [ ] Code syntax highlighting

### Medium Priority
- [ ] Multiple conversation threads
- [ ] Message search functionality
- [ ] Export conversation feature
- [ ] Voice input support
- [ ] Accessibility improvements

### Low Priority
- [ ] Image/file attachments
- [ ] Custom themes
- [ ] Conversation templates
- [ ] Analytics integration

## Testing Guidelines

### Unit Tests
```typescript
// Test file: src/services/__tests__/myService.test.ts
import { myFunction } from '../myService';

describe('myFunction', () => {
  it('should handle normal input', () => {
    expect(myFunction('input')).toBe('output');
  });
  
  it('should handle edge cases', () => {
    expect(myFunction('')).toBe('');
    expect(myFunction(null)).toThrow();
  });
});
```

### Manual Testing Checklist
- [ ] Send message (basic flow)
- [ ] Send message while streaming (concurrent handling)
- [ ] Click Stop button (abort)
- [ ] Scroll up during streaming (position preservation)
- [ ] Clear chat
- [ ] Rotate device (orientation change)
- [ ] Background/foreground app
- [ ] Test with slow network (Chrome DevTools throttling)
- [ ] Test with 100+ messages (performance)

## Architecture Guidelines

Read [ARCHITECTURE.md](ARCHITECTURE.md) before making major changes.

**Key Principles:**
1. **Performance first:** Consider RAF, memoization, virtualization
2. **Clean up:** Every subscription/timer needs cleanup
3. **Type safety:** Use TypeScript strictly
4. **Separation of concerns:** UI, state, services, hooks
5. **Document trade-offs:** Explain why you chose approach A over B

## Documentation

Update these files when relevant:
- `README.md` - User-facing features and quick start
- `ARCHITECTURE.md` - Technical design decisions
- `SETUP.md` - Setup and troubleshooting
- `CONTRIBUTING.md` - This file
- Inline comments - Complex logic

## Release Process

(For maintainers)

1. Update version in `package.json`
2. Update `CHANGELOG.md`
3. Create git tag: `git tag v1.0.0`
4. Push tag: `git push origin v1.0.0`
5. GitHub Actions builds release
6. Publish to npm (if applicable)

## Questions?

- Open an issue for bugs
- Start a discussion for questions
- Reach out on Discord/Twitter (if applicable)

## License

By contributing, you agree your contributions will be licensed under the MIT License.
