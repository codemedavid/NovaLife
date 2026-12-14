import React from 'react';

import { DetailSheet } from '@/components/ui/DetailSheet';

interface ModalSheetProps {
  visible: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
}

export function ModalSheet(props: ModalSheetProps) {
  return <DetailSheet {...props} />;
}
