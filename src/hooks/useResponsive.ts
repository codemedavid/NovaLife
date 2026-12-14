import { useMemo } from 'react';
import { useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export type ScreenSizeClass = 'compact' | 'regular' | 'tablet' | 'desktop';
export type ContainerWidthVariant = 'narrow' | 'reading' | 'standard' | 'wide';

export const MODAL_SUPPORTED_ORIENTATIONS = [
  'portrait',
  'portrait-upside-down',
  'landscape',
  'landscape-left',
  'landscape-right',
] as const;

const CONTAINER_MAX_WIDTHS: Record<ContainerWidthVariant, number> = {
  narrow: 540,
  reading: 760,
  standard: 920,
  wide: 1080,
};

export interface ResponsiveMetrics {
  /** Live window width in logical points (updates on iPad rotation, Split View & Slide Over) */
  width: number;
  /** Live window height in logical points */
  height: number;
  /** Safe usable width after left/right safe-area insets */
  safeWidth: number;
  isLandscape: boolean;
  sizeClass: ScreenSizeClass;
  /** Narrow phones (iPhone SE) or iPad Slide Over (< 390pt) */
  isCompact: boolean;
  /** Standard phones (< 700pt) */
  isPhone: boolean;
  /** iPad portrait / landscape, tablets & wide Split View (>= 700pt) */
  isTablet: boolean;
  /** Large iPad landscape, iPad Pro & desktop web (>= 1024pt) */
  isDesktop: boolean;
  /** Landscape phone or compact vertical Split View (< 620pt height) */
  isShortHeight: boolean;
  /** Recommended horizontal gutter for screen content */
  horizontalPadding: number;
  /** Bottom scroll clearance so content stays visible above FloatingTabBar */
  tabBarBottomClearance: number;
  /** Max width for centered modal/sheet dialogs on tablet+ */
  modalMaxWidth: number;
  /** Max height for sheet/modal content relative to live window height */
  modalMaxHeight: number;
  /** Standard grid columns for card collections (1 on phone, 2 on tablet/desktop) */
  cardColumns: 1 | 2;
  /** Wide grid columns for compact KPI/metric cards (2 on phone, 4 on desktop) */
  metricColumns: 2 | 4;
  /** Resolve max width for a semantic container variant */
  getMaxWidth: (variant?: ContainerWidthVariant) => number | undefined;
}

export function useResponsive(): ResponsiveMetrics {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();

  return useMemo(() => {
    const safeWidth = Math.max(0, width - insets.left - insets.right);
    const isLandscape = width > height;

    let sizeClass: ScreenSizeClass = 'regular';
    if (safeWidth < 390) {
      sizeClass = 'compact';
    } else if (safeWidth >= 1024) {
      sizeClass = 'desktop';
    } else if (safeWidth >= 700) {
      sizeClass = 'tablet';
    }

    const isCompact = sizeClass === 'compact';
    const isTablet = sizeClass === 'tablet' || sizeClass === 'desktop';
    const isDesktop = sizeClass === 'desktop';
    const isPhone = !isTablet;
    const isShortHeight = height < 620;

    const horizontalPadding = isDesktop ? 32 : isTablet ? 28 : isCompact ? 16 : 20;
    const tabBarBottomClearance = Math.max(insets.bottom, 12) + (isTablet ? 104 : 98);
    const modalMaxWidth = isTablet ? Math.min(safeWidth - 48, 620) : safeWidth;
    const modalMaxHeight = Math.round(height * (isTablet ? 0.86 : isShortHeight ? 0.92 : 0.88));
    const cardColumns: 1 | 2 = isTablet ? 2 : 1;
    const metricColumns: 2 | 4 = isDesktop ? 4 : 2;

    const getMaxWidth = (variant: ContainerWidthVariant = 'standard'): number | undefined => {
      const cap = CONTAINER_MAX_WIDTHS[variant];
      if (safeWidth > cap) return cap;
      return undefined;
    };

    return {
      width,
      height,
      safeWidth,
      isLandscape,
      sizeClass,
      isCompact,
      isPhone,
      isTablet,
      isDesktop,
      isShortHeight,
      horizontalPadding,
      tabBarBottomClearance,
      modalMaxWidth,
      modalMaxHeight,
      cardColumns,
      metricColumns,
      getMaxWidth,
    };
  }, [width, height, insets.left, insets.right, insets.bottom]);
}
