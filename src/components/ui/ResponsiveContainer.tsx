import React from 'react';
import { type StyleProp, View, type ViewProps, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { type ContainerWidthVariant, useResponsive } from '@/hooks/useResponsive';

interface ResponsiveContainerProps extends ViewProps {
  /** Width ceiling on tablets & wide viewports. Defaults to 'standard' (920pt). */
  variant?: ContainerWidthVariant;
  /** Apply responsive horizontal padding (16pt compact / 20pt phone / 28pt tablet / 32pt desktop). */
  padded?: boolean;
  /** Respect left/right hardware safe areas (notches, rounded corners in landscape). Defaults to true. */
  safeHorizontal?: boolean;
  /** Fill vertical height (flex: 1). */
  fill?: boolean;
  children: React.ReactNode;
}

/**
 * Centered responsive content wrapper that adapts seamlessly across:
 * iPhone SE / iPad Slide Over (320-389pt), iPhones, iPad Portrait & Landscape,
 * Split View, and Web.
 */
export function ResponsiveContainer({
  variant = 'standard',
  padded = true,
  safeHorizontal = true,
  fill = false,
  style,
  children,
  ...rest
}: ResponsiveContainerProps) {
  const { horizontalPadding, getMaxWidth } = useResponsive();
  const insets = useSafeAreaInsets();
  const maxWidth = getMaxWidth(variant);

  const outerStyle: StyleProp<ViewStyle> = [
    {
      width: '100%',
      alignSelf: 'center',
      maxWidth,
      paddingLeft: safeHorizontal ? insets.left + (padded ? horizontalPadding : 0) : padded ? horizontalPadding : 0,
      paddingRight: safeHorizontal ? insets.right + (padded ? horizontalPadding : 0) : padded ? horizontalPadding : 0,
    },
    fill ? { flex: 1 } : undefined,
    style,
  ];

  return (
    <View style={outerStyle} {...rest}>
      {children}
    </View>
  );
}

interface ResponsiveGridProps {
  /** Number of columns on tablet/wide screens (defaults to 2). Always 1 on phones. */
  columns?: 2 | 3;
  /** Override column count explicitly regardless of breakpoint. */
  forceColumns?: number;
  /** Gap between grid items in points. Defaults to 14. */
  gap?: number;
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}

/**
 * Adaptive multi-column flex grid for card collections on iPad & wide screens.
 * Collapses cleanly to a single vertical column on phones & iPad Slide Over.
 */
export function ResponsiveGrid({
  columns = 2,
  forceColumns,
  gap = 14,
  children,
  style,
}: ResponsiveGridProps) {
  const { isTablet, isDesktop } = useResponsive();

  const resolvedCols =
    forceColumns ??
    (columns === 3 ? (isDesktop ? 3 : isTablet ? 2 : 1) : isTablet ? 2 : 1);

  const items = React.Children.toArray(children).filter(Boolean);

  if (resolvedCols <= 1) {
    return <View style={[{ gap }, style]}>{items}</View>;
  }

  // Group into explicit rows so cards in the same row share height & align cleanly
  const rows: React.ReactNode[][] = [];
  for (let i = 0; i < items.length; i += resolvedCols) {
    rows.push(items.slice(i, i + resolvedCols));
  }

  return (
    <View style={[{ gap }, style]}>
      {rows.map((row, rowIdx) => (
        <View key={rowIdx} style={{ flexDirection: 'row', gap }}>
          {row.map((child, colIdx) => (
            <View key={colIdx} style={{ flex: 1, minWidth: 0 }}>
              {child}
            </View>
          ))}
          {row.length < resolvedCols
            ? Array.from({ length: resolvedCols - row.length }).map((_, fillerIdx) => (
                <View key={`filler-${fillerIdx}`} style={{ flex: 1 }} />
              ))
            : null}
        </View>
      ))}
    </View>
  );
}
