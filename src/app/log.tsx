import { PhotoPicker } from '@/PhotoPicker';
import { router } from 'expo-router';
import { useRef, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { save } from '@/visits';
import { Action, green, s } from '@/ui';

function close() {
  if (router.canGoBack()) router.back();
  else router.replace('/');
}

export default function Log() {
  const [shop, setShop] = useState('');
  const [outcome, setOutcome] = useState('');
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const [photo, setPhoto] = useState('');
  const saving = useRef(false);
  const [busy, setBusy] = useState(false);
  async function submit() {
    if (saving.current) return;
    if (!shop.trim() || !outcome)
      return setError('Enter the shop name and choose an outcome.');
    if (!photo) return setError('Take or choose a visit photo before saving.');
    saving.current = true;
    setBusy(true);
    setError('');
    try {
      await save({ shop: shop.trim(), outcome, note: note.trim() }, photo);
    } catch (error) {
      saving.current = false;
      setBusy(false);
      console.warn('Visit save failed', error);
      setError(error instanceof Error ? error.message : String(error));
      return;
    }
    close();
  }
  return (
    <SafeAreaView style={s.page}>
      <KeyboardAvoidingView
        pointerEvents={busy ? 'none' : 'auto'}
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ gap: 12, paddingVertical: 12 }}
        >
          <Pressable onPress={close} accessibilityRole="button">
            <Text style={s.link}>‹ Back</Text>
          </Pressable>
          <Text style={s.title}>Log visit</Text>
          <Text style={s.label}>Shop name</Text>
          <TextInput
            accessibilityLabel="Shop name"
            style={s.input}
            placeholder="Enter shop name"
            placeholderTextColor="#687971"
            value={shop}
            onChangeText={setShop}
            autoCapitalize="words"
          />
          <Text style={[s.label, { marginTop: 12 }]}>Outcome</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {[
              'Order placed',
              'Follow up',
              'No order',
              'Shop closed',
              'Other',
            ].map((value) => {
              const active = outcome === value;
              return (
                <Pressable
                  key={value}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: active }}
                  onPress={() => setOutcome(value)}
                  style={[
                    s.box,
                    { padding: 13 },
                    active && { backgroundColor: green },
                  ]}
                >
                  <Text
                    style={{
                      color: active ? 'white' : green,
                      fontWeight: '600',
                    }}
                  >
                    {value}
                  </Text>
                </Pressable>
              );
            })}
          </View>
          <Text style={[s.label, { marginTop: 12 }]}>Note (optional)</Text>
          <TextInput
            accessibilityLabel="Note"
            multiline
            style={[s.input, { minHeight: 110, textAlignVertical: 'top' }]}
            placeholder="Add details or next steps"
            placeholderTextColor="#687971"
            value={note}
            onChangeText={setNote}
          />
          <PhotoPicker
            uri={photo}
            onPick={(uri) => {
              setPhoto(uri);
              setError('');
            }}
          />
          <Text style={s.muted}>
            Visits save on this device and sync when online.
          </Text>
          {!!error && (
            <Text accessibilityRole="alert" style={{ color: '#A2341D' }}>
              {error}
            </Text>
          )}
          <Action title={busy ? 'Saving…' : 'Save visit'} onPress={submit} />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
