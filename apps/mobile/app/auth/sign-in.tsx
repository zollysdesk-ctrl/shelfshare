import { useState } from 'react';
import { View, Text, TextInput, Pressable, StyleSheet } from 'react-native';
import { router } from 'expo-router';
import { useAuth } from '../../src/lib/auth';

export default function SignInScreen() {
  const { signIn } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit() {
    setError(null);
    setBusy(true);
    const { error: e } = await signIn(email, password);
    setBusy(false);
    if (e) setError(e);
    else router.replace('/');
  }

  return (
    <View style={styles.container}>
      <Text style={styles.h1}>Welcome back</Text>
      <TextInput
        placeholder="Email"
        value={email}
        onChangeText={setEmail}
        autoCapitalize="none"
        keyboardType="email-address"
        style={styles.input}
      />
      <TextInput
        placeholder="Password"
        value={password}
        onChangeText={setPassword}
        secureTextEntry
        style={styles.input}
      />
      {error && <Text style={{ color: '#b91c1c' }}>{error}</Text>}
      <Pressable onPress={submit} disabled={busy} style={styles.primary}>
        <Text style={styles.primaryText}>{busy ? 'Signing in…' : 'Sign in'}</Text>
      </Pressable>
      <Pressable onPress={() => router.push('/auth/sign-up')}>
        <Text style={styles.link}>Create an account</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { padding: 24, gap: 12 },
  h1: { fontFamily: 'Georgia', fontSize: 28, marginBottom: 12, color: '#1a1408' },
  input: {
    backgroundColor: 'white',
    borderColor: '#e5dac3',
    borderWidth: 1,
    borderRadius: 6,
    padding: 10,
  },
  primary: {
    backgroundColor: '#b35a2f',
    paddingVertical: 12,
    borderRadius: 6,
    alignItems: 'center',
  },
  primaryText: { color: 'white', fontWeight: '600' },
  link: { color: '#b35a2f', textAlign: 'center', marginTop: 8 },
});
