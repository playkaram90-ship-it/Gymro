import React from 'react';
import { Platform, View, type ViewProps } from 'react-native';
import { requireNativeView } from 'expo';
const native = Platform.OS === 'android';
export const GlassTarget = (native ? requireNativeView<ViewProps>('GymroNative', 'GlassTarget') : View) as React.ComponentType<ViewProps>;
export const GlassView = (native ? requireNativeView<ViewProps & { radius: number }>('GymroNative', 'GlassView')
  : ({ radius: _r, style, ...p }: ViewProps & { radius: number }) => <View {...p} style={[style, { backdropFilter: 'blur(14px) saturate(1.5)' } as object]} />) as React.ComponentType<ViewProps & { radius: number }>;
