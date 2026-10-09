import React from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { QueryClientProvider } from '@tanstack/react-query';
import { AuthProvider } from './src/hooks/useAuth';
import AppStack from './src/navigation/AppStack';
import { queryClient } from './src/utility/queryClient';

export default function App() {
  return (
    <SafeAreaProvider>
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <AppStack />
        </AuthProvider>
      </QueryClientProvider>
    </SafeAreaProvider>
  );
}
