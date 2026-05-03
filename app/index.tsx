import React, { useEffect } from 'react';
import {
  View,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  SafeAreaView,
  Text,
  TouchableOpacity,
  Alert,
} from 'react-native';
import { useChatStore } from '../src/store/chatStore';
import { MessageList } from '../src/components/MessageList';
import { ChatInput } from '../src/components/ChatInput';
import { useAutoScroll } from '../src/hooks/useAutoScroll';

/**
 * Main Chat Screen
 * 
 * Integrates:
 * - Zustand store for state management
 * - FlashList for virtualized message rendering
 * - Auto-scroll with smart user scroll preservation
 * - Keyboard handling for smooth UX
 * - Concurrent request handling (abort previous on new message)
 * - Memory leak prevention (cleanup on unmount)
 */

export default function ChatScreen() {
  const {
    messages,
    activeStreamId,
    isStreaming,
    error,
    sendMessage,
    stopStream,
    clearChat,
  } = useChatStore();

  const {
    scrollViewRef,
    handleScroll,
    handleContentSizeChange,
    scrollToBottom,
    reset: resetScroll,
  } = useAutoScroll({
    threshold: 100,
    enabled: true,
  });

  /**
   * Memory leak prevention:
   * Stop any active stream when component unmounts
   */
  useEffect(() => {
    return () => {
      if (isStreaming) {
        stopStream();
      }
    };
  }, []);

  /**
   * Error handling
   */
  useEffect(() => {
    if (error) {
      Alert.alert('Error', error, [{ text: 'OK' }]);
    }
  }, [error]);

  const handleSend = async (text: string) => {
    await sendMessage(text);
    scrollToBottom();
  };

  const handleClearChat = () => {
    Alert.alert(
      'Clear Chat',
      'Are you sure you want to clear all messages?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Clear',
          style: 'destructive',
          onPress: () => {
            clearChat();
            resetScroll();
          },
        },
      ]
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView
        style={styles.keyboardView}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 88 : 0}
      >
        {messages.length === 0 ? (
          <View style={styles.emptyState}>
            <Text style={styles.emptyTitle}>Welcome to LLM Chat</Text>
            <Text style={styles.emptySubtitle}>
              Experience smooth streaming with character-level rendering
            </Text>
            <Text style={styles.emptyHint}>
              Start by typing a message below
            </Text>
          </View>
        ) : (
          <View style={styles.messagesContainer}>
            <MessageList
              messages={messages}
              activeStreamId={activeStreamId}
              onScroll={handleScroll}
              onContentSizeChange={handleContentSizeChange}
              scrollViewRef={scrollViewRef}
            />
            
            {messages.length > 3 && (
              <TouchableOpacity
                style={styles.clearButton}
                onPress={handleClearChat}
                activeOpacity={0.7}
              >
                <Text style={styles.clearButtonText}>Clear Chat</Text>
              </TouchableOpacity>
            )}
          </View>
        )}

        <ChatInput
          onSend={handleSend}
          onStop={stopStream}
          isStreaming={isStreaming}
        />
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  keyboardView: {
    flex: 1,
  },
  messagesContainer: {
    flex: 1,
    position: 'relative',
  },
  emptyState: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 40,
  },
  emptyTitle: {
    fontSize: 24,
    fontWeight: '700',
    color: '#000000',
    marginBottom: 8,
    textAlign: 'center',
  },
  emptySubtitle: {
    fontSize: 16,
    color: '#8E8E93',
    textAlign: 'center',
    marginBottom: 24,
  },
  emptyHint: {
    fontSize: 14,
    color: '#C7C7CC',
    textAlign: 'center',
  },
  clearButton: {
    position: 'absolute',
    top: 12,
    right: 12,
    backgroundColor: '#FF3B30',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  clearButtonText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
  },
});
