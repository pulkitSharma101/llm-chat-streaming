import { useRef, useCallback, useEffect } from 'react';
import { NativeScrollEvent, NativeSyntheticEvent } from 'react-native';

/**
 * Smart auto-scroll behavior for chat
 * 
 * Requirements:
 * - Auto-scroll to bottom when new messages arrive (if user is near bottom)
 * - Preserve scroll position if user has scrolled up to read history
 * - Smooth scroll animation when resuming auto-scroll
 * 
 * Why this matters:
 * Without smart scrolling, the app either:
 * 1. Always scrolls (annoying when reading history)
 * 2. Never scrolls (user must manually scroll for each message)
 */

interface UseAutoScrollOptions {
  threshold?: number; // Distance from bottom (px) to trigger auto-scroll (default: 100)
  enabled?: boolean;
}

interface ScrollMetrics {
  contentHeight: number;
  contentOffsetY: number;
  layoutHeight: number;
}

export function useAutoScroll({ threshold = 100, enabled = true }: UseAutoScrollOptions = {}) {
  const scrollViewRef = useRef<any>(null);
  const isNearBottomRef = useRef(true);
  const lastContentHeightRef = useRef(0);

  /**
   * Check if user is near the bottom of the scroll view
   */
  const checkIfNearBottom = useCallback(
    (metrics: ScrollMetrics): boolean => {
      const { contentHeight, contentOffsetY, layoutHeight } = metrics;
      
      // Distance from bottom
      const distanceFromBottom = contentHeight - contentOffsetY - layoutHeight;
      
      return distanceFromBottom <= threshold;
    },
    [threshold]
  );

  /**
   * Handle scroll events to track user's scroll position
   */
  const handleScroll = useCallback(
    (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      if (!enabled) return;

      const { contentOffset, contentSize, layoutMeasurement } = event.nativeEvent;

      const metrics: ScrollMetrics = {
        contentHeight: contentSize.height,
        contentOffsetY: contentOffset.y,
        layoutHeight: layoutMeasurement.height,
      };

      isNearBottomRef.current = checkIfNearBottom(metrics);
    },
    [enabled, checkIfNearBottom]
  );

  /**
   * Scroll to bottom with animation
   */
  const scrollToBottom = useCallback(
    (animated: boolean = true) => {
      if (!scrollViewRef.current) return;

      scrollViewRef.current.scrollToEnd({ animated });
    },
    []
  );

  /**
   * Auto-scroll on content size change (new messages)
   * Only scrolls if user is near bottom
   */
  const handleContentSizeChange = useCallback(
    (width: number, height: number) => {
      if (!enabled) return;

      // Only auto-scroll if:
      // 1. User is near bottom (not reading history)
      // 2. Content actually grew (new message added)
      const contentGrew = height > lastContentHeightRef.current;
      
      if (isNearBottomRef.current && contentGrew) {
        scrollToBottom(true);
      }

      lastContentHeightRef.current = height;
    },
    [enabled, scrollToBottom]
  );

  /**
   * Force scroll to bottom (e.g., when user sends a message)
   */
  const forceScrollToBottom = useCallback(() => {
    scrollToBottom(true);
    isNearBottomRef.current = true;
  }, [scrollToBottom]);

  /**
   * Reset scroll state (e.g., when chat is cleared)
   */
  const reset = useCallback(() => {
    isNearBottomRef.current = true;
    lastContentHeightRef.current = 0;
  }, []);

  return {
    scrollViewRef,
    handleScroll,
    handleContentSizeChange,
    scrollToBottom: forceScrollToBottom,
    reset,
    isNearBottom: isNearBottomRef.current,
  };
}
