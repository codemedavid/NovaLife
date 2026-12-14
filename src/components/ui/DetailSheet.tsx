import { X } from 'lucide-react-native';
import React, { useEffect } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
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
import { MODAL_SUPPORTED_ORIENTATIONS, useResponsive } from '@/hooks/useResponsive';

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
 * Adaptive modal sheet:
 * - Phones & narrow Split View: swipe-dismissible bottom sheet with drag physics.
 * - iPad & wide viewports (>= 700pt): centered elevated dialog card with constrained width
 *   so sheets never stretch awkwardly edge-to-edge across tablet displays.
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
  const { isTablet, isCompact, modalMaxWidth, modalMaxHeight } = useResponsive();
  const translateY = useSharedValue(0);

  useEffect(() => {
    if (visible) {
      translateY.set(0);
    }
  }, [visible, translateY]);

  const panGesture = Gesture.Pan()
    .enabled(!isTablet)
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

  const sheetHorizontalPad = isTablet ? 24 : isCompact ? 16 : 20;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      supportedOrientations={[...MODAL_SUPPORTED_ORIENTATIONS]}
      onRequestClose={onClose}
    >
      <GestureHandlerRootView style={{ flex: 1 }}>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={[
            styles.overlay,
            isTablet ? styles.overlayCentered : styles.overlayBottom,
            isTablet
              ? {
                  paddingHorizontal: Math.max(insets.left, insets.right, 24),
                  paddingTop: Math.max(insets.top, 20),
                  paddingBottom: Math.max(insets.bottom, 20),
                }
              : undefined,
          ]}
        >
          {/* Full-screen backdrop press target */}
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={onClose}
            accessibilityRole="button"
            accessibilityLabel="Close sheet"
          />

          <Animated.View
            style={[
              animatedSheetStyle,
              styles.cardBase,
              isTablet ? styles.cardTablet : styles.cardPhone,
              {
                maxHeight: modalMaxHeight,
                width: isTablet ? '100%' : '100%',
                maxWidth: isTablet ? modalMaxWidth : undefined,
                paddingHorizontal: sheetHorizontalPad,
                paddingTop: isTablet ? 20 : 10,
                paddingBottom: isTablet ? 22 : Math.max(insets.bottom, 20) + 8,
              },
            ]}
          >
            {/* Interactive drag handle zone (swipe-to-dismiss on phones) */}
            <GestureDetector gesture={panGesture}>
              <View className={isTablet ? 'pb-3.5' : 'pb-3 pt-1'}>
                {!isTablet ? (
                  <View className="mb-3.5 items-center">
                    <View className="h-1 w-10 rounded-full bg-black/15" />
                  </View>
                ) : null}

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
              style={{ flexShrink: 1 }}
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

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(10, 20, 15, 0.44)',
  },
  overlayBottom: {
    justifyContent: 'flex-end',
  },
  overlayCentered: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  cardBase: {
    backgroundColor: '#FFFFFF',
    overflow: 'hidden',
  },
  cardPhone: {
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
  },
  cardTablet: {
    borderRadius: 28,
    shadowColor: '#0F1A14',
    shadowOffset: { width: 0, height: 18 },
    shadowOpacity: 0.22,
    shadowRadius: 36,
    elevation: 16,
  },
});
