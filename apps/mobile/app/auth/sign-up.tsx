import { useState } from 'react';
import { View, Text, TextInput, Pressable, StyleSheet } from 'react-native';
import { router } from 'expo-router';
import { useAuth } from '../../src/lib/auth';

export default function SignUpScreen() {
  const { signUp } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  async function submit() {
    setError(null);
    setBusy(true);
    const { error: e } = await signUp(email, password);
    setBusy(false);
    if (e) setError(e);
    else setDone(true);
  }

  if (done) {
    return (
      <View style={{ padding: 24 }}>
        <Text style={{ fontFamily: 'Georgia', fontSize: 24, marginBottom: 8 }}>
          Check your email
        </Text>
        <Text style={{ color: '#7d6b4a' }}>
          We sent you a confirmation link. Once confirmed, sign in.
        </Text>
        <Pressable
          onPress={() => router.replace('/auth/sign-in')}
          style={{
            backgroundColor: '#b35a2f',
            padding: 12,
            borderRadius: 6,
            marginTop: 20,
            alignItems: 'center',
          }}
        >
          <Text style={{ color: 'white', fontWeight: '600' }}>Go to sign in</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <Text style={styles.h1}>Create your account</Text>
      <TextInput
        placeholder="Email"
        value={email}
        onChangeText={setEmail}
        autoCapitalize="none"
        keyboardType="email-address"
        style={styles.input}
      />
      <TextInput
        placeholder="Password (min 8 chars)"
        value={password}
        onChangeText={setPassword}
        secureTextEntry
        style={styles.input}
      />
      {error && <Text style={{ color: '#b91c1c' }}>{error}</Text>}
      <Pressable onPress={submit} disabled={busy} style={styles.primary}>
        <Text style={styles.primaryText}>{busy ? 'Creating…' : 'Create account'}</Text>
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
});
