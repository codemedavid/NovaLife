import { X } from 'lucide-react-native';
import React, { useEffect } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Text,
  View,
} from 'react-native';
import { Gesture, GestureDetector, GestureHandlerRootView } from 'react-native-gesture-handler';
import Animated, {
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Palette } from '@/constants/palette';

interface DetailSheetProps {
  visible: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  headerLeading?: React.ReactNode;
  footer?: React.ReactNode;
  children: React.ReactNode;
}

const DISMISS_THRESHOLD = 90;

/**
 * Swipe-dismissible native-feel bottom sheet built with Gesture Handler + Reanimated.
 * Replaces static Modal boxes with real drag physics, safe-area insets, and 44pt close target.
 */
export function DetailSheet({
  visible,
  onClose,
  title,
  subtitle,
  headerLeading,
  footer,
  children,
}: DetailSheetProps) {
  const insets = useSafeAreaInsets();
  const translateY = useSharedValue(0);

  useEffect(() => {
    if (visible) {
      translateY.set(0);
    }
  }, [visible, translateY]);

  const panGesture = Gesture.Pan()
    .onUpdate((event) => {
      if (event.translationY > 0) {
        translateY.set(event.translationY);
      }
    })
    .onEnd((event) => {
      if (event.translationY > DISMISS_THRESHOLD || event.velocityY > 750) {
        translateY.set(
          withTiming(420, { duration: 180 }, (finished) => {
            if (finished) {
              runOnJS(onClose)();
            }
          }),
        );
      } else {
        translateY.set(withSpring(0, { damping: 24, stiffness: 280 }));
      }
    });

  const animatedSheetStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: translateY.value }],
  }));

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <GestureHandlerRootView style={{ flex: 1 }}>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          className="flex-1 justify-end bg-black/40"
        >
          <Pressable
            className="flex-1"
            onPress={onClose}
            accessibilityRole="button"
            accessibilityLabel="Close sheet"
          />

          <Animated.View
            style={[
              animatedSheetStyle,
              { paddingBottom: Math.max(insets.bottom, 20) + 8 },
            ]}
            className="max-h-[88%] rounded-t-[28px] bg-white px-5 pt-2.5"
          >
            {/* Interactive drag handle zone */}
            <GestureDetector gesture={panGesture}>
              <View className="pb-3 pt-1">
                <View className="mb-3.5 items-center">
                  <View className="h-1 w-10 rounded-full bg-black/15" />
                </View>

                <View className="flex-row items-start justify-between gap-3">
                  {headerLeading ? <View className="pt-0.5">{headerLeading}</View> : null}

                  <View className="flex-1 pt-0.5">
                    <Text className="font-serif text-[24px] leading-[30px] tracking-[-0.2px] text-ink">
                      {title}
                    </Text>
                    {subtitle ? (
                      <Text className="mt-0.5 font-sans text-[14px] leading-[20px] text-ink-secondary">
                        {subtitle}
                      </Text>
                    ) : null}
                  </View>

                  <Pressable
                    onPress={onClose}
                    accessibilityRole="button"
                    accessibilityLabel="Close"
                    className="h-11 w-11 items-center justify-center rounded-full bg-surface active:bg-stone"
                  >
                    <X size={18} color={Palette.inkSecondary} strokeWidth={2.2} />
                  </Pressable>
                </View>
              </View>
            </GestureDetector>

            <ScrollView
              showsVerticalScrollIndicator={false}
              bounces={false}
              keyboardShouldPersistTaps="handled"
            >
              {children}
            </ScrollView>

            {footer ? (
              <View className="border-t border-border/60 bg-white pt-3">{footer}</View>
            ) : null}
          </Animated.View>
        </KeyboardAvoidingView>
      </GestureHandlerRootView>
    </Modal>
  );
}
