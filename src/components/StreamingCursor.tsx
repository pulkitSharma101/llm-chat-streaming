import React, { useEffect, useRef } from 'react';
import { Animated, StyleSheet } from 'react-native';

/**
 * Blinking cursor component for streaming messages
 * Shows ▍ character with opacity animation at 60fps
 */

interface StreamingCursorProps {
  visible: boolean;
}

export function StreamingCursor({ visible }: StreamingCursorProps) {
  const opacity = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (!visible) {
      opacity.setValue(0);
      return;
    }

    // Blinking animation (1 blink per second)
    const animation = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, {
          toValue: 0,
          duration: 500,
          useNativeDriver: true,
        }),
        Animated.timing(opacity, {
          toValue: 1,
          duration: 500,
          useNativeDriver: true,
        }),
      ])
    );

    animation.start();

    return () => {
      animation.stop();
    };
  }, [visible, opacity]);

  if (!visible) return null;

  return (
    <Animated.Text style={[styles.cursor, { opacity }]}>
      ▍
    </Animated.Text>
  );
}

const styles = StyleSheet.create({
  cursor: {
    fontSize: 16,
    color: '#007AFF',
    marginLeft: 2,
  },
});
