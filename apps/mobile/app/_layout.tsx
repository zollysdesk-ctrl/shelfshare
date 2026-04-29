import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AuthProvider } from '../src/lib/auth';

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <AuthProvider>
        <StatusBar style="dark" />
        <Stack
          screenOptions={{
            headerStyle: { backgroundColor: '#faf8f4' },
            headerTitleStyle: { fontFamily: 'Georgia' },
            headerTintColor: '#b35a2f',
            contentStyle: { backgroundColor: '#faf8f4' },
          }}
        >
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen name="auth/sign-in" options={{ title: 'Sign in' }} />
          <Stack.Screen name="auth/sign-up" options={{ title: 'Create account' }} />
          <Stack.Screen name="books/[id]" options={{ title: 'Book' }} />
          <Stack.Screen name="books/new" options={{ title: 'List a book' }} />
          <Stack.Screen name="messages/[claimId]" options={{ title: 'Chat' }} />
        </Stack>
      </AuthProvider>
    </SafeAreaProvider>
  );
}
