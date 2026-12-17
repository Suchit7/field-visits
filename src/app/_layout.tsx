import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { AppState, Button, Text, View } from 'react-native';
import { restore, retry, watchNetwork } from '@/visits';

export default function Layout() {
  const [state, setState] = useState('loading');
  const [reason, setReason] = useState('');
  useEffect(() => {
    if (state === 'loading') {
      try {
        restore();
        setState('ready');
      } catch (error) {
        console.warn('Visit storage failed to start', error);
        setReason(error instanceof Error ? error.message : String(error));
        setState('error');
      }
    }
    if (state !== 'ready') return;
    const sync = () => {
      if (AppState.currentState === 'active') void retry();
    };
    void retry();
    const unsubscribe = watchNetwork();
    const interval = setInterval(sync, 30000);
    const listener = AppState.addEventListener('change', sync);
    return () => {
      unsubscribe();
      clearInterval(interval);
      listener.remove();
    };
  }, [state]);
  if (state === 'error')
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
        <Text>Couldn’t load saved visits.</Text>
        <Text selectable style={{ padding: 16, textAlign: 'center' }}>
          {reason}
        </Text>
        <Button title="Try again" onPress={() => setState('loading')} />
      </View>
    );
  if (state !== 'ready') return null;
  return (
    <>
      <StatusBar style="dark" />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: '#F4F6F2' },
        }}
      />
    </>
  );
}
