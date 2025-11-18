import { useContext } from 'react';
import { LifePulseContext } from '@/context/LifePulseContext';

export const useLifePulse = () => {
  const context = useContext(LifePulseContext);
  if (!context) {
    throw new Error('useLifePulse must be used within LifePulseProvider');
  }
  return context;
};
