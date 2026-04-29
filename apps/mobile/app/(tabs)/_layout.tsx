import { Tabs, Redirect } from 'expo-router';
import { useAuth } from '../../src/lib/auth';
import { ActivityIndicator, View } from 'react-native';

export default function TabsLayout() {
  const { loading } = useAuth();
  if (loading) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
        <ActivityIndicator />
      </View>
    );
  }
  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: '#b35a2f',
        tabBarInactiveTintColor: '#7d6b4a',
        headerStyle: { backgroundColor: '#faf8f4' },
        tabBarStyle: { backgroundColor: '#faf8f4' },
      }}
    >
      <Tabs.Screen name="index" options={{ title: 'Browse' }} />
      <Tabs.Screen name="messages" options={{ title: 'Messages' }} />
      <Tabs.Screen name="profile" options={{ title: 'Profile' }} />
    </Tabs>
  );
}
