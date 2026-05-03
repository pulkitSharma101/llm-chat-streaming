import React from 'react';
import { View, StyleSheet } from 'react-native';
import { FlashList } from '@shopify/flash-list';
import { Message } from '../types/chat';
import { ChatMessage } from './ChatMessage';

/**
 * Virtualized message list using FlashList
 * 
 * Why FlashList over FlatList:
 * - Up to 10x faster rendering
 * - Better memory management (critical for large chat histories)
 * - Auto-optimization of scroll performance
 * - Handles dynamic heights well
 * 
 * Performance considerations:
 * - Estimated item size provided for better initial layout
 * - KeyExtractor uses message ID (stable across renders)
 * - Pure component to prevent unnecessary re-renders
 */

interface MessageListProps {
  messages: Message[];
  activeStreamId: string | null;
  onScroll?: (event: any) => void;
  onContentSizeChange?: (width: number, height: number) => void;
  scrollViewRef?: React.RefObject<any>;
}

export const MessageList = React.memo(function MessageList({
  messages,
  activeStreamId,
  onScroll,
  onContentSizeChange,
  scrollViewRef,
}: MessageListProps) {
  const renderMessage = ({ item }: { item: Message }) => {
    const isStreaming = item.id === activeStreamId && item.status === 'streaming';
    return <ChatMessage message={item} isStreaming={isStreaming} />;
  };

  return (
    <View style={styles.container}>
      <FlashList
        ref={scrollViewRef}
        data={messages}
        renderItem={renderMessage}
        estimatedItemSize={80}
        keyExtractor={(item) => item.id}
        onScroll={onScroll}
        onContentSizeChange={onContentSizeChange}
        contentContainerStyle={styles.contentContainer}
        showsVerticalScrollIndicator={true}
        // Optimization: Remove clipped subviews for better performance
        removeClippedSubviews={true}
      />
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  contentContainer: {
    paddingVertical: 8,
  },
});
