import React from 'react';
import { StyleSheet, View, type ViewProps } from 'react-native';

import { cn } from '@/lib/cn';

interface InsetGroupProps extends ViewProps {
  children: React.ReactNode;
  /** Horizontal left inset for hairline separators between rows (default 16). */
  dividerInset?: number;
}

/**
 * Apple HIG / iOS grouped inset list container.
 * Renders a single clean white surface with hairline separators between children —
 * preventing "card inside card" visual clutter.
 */
export function InsetGroup({
  children,
  dividerInset = 16,
  className,
  ...rest
}: InsetGroupProps) {
  const items = React.Children.toArray(children).filter(Boolean);

  return (
    <View
      className={cn(
        'overflow-hidden rounded-[22px] border border-border/70 bg-white',
        className,
      )}
      style={{
        shadowColor: '#0F1A14',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.04,
        shadowRadius: 8,
        elevation: 1,
      }}
      {...rest}
    >
      {items.map((child, index) => (
        <React.Fragment key={index}>
          {child}
          {index < items.length - 1 ? (
            <View
              style={{
                height: StyleSheet.hairlineWidth || 1,
                marginLeft: dividerInset,
                backgroundColor: '#EAE6DD',
              }}
            />
          ) : null}
        </React.Fragment>
      ))}
    </View>
  );
}
