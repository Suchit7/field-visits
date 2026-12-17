import * as Picker from 'expo-image-picker';
import { useState } from 'react';
import { Image, Pressable, Text, View } from 'react-native';
import { s } from './ui';

export function Photo({ uri }: { uri: string }) {
  return (
    <Image
      accessibilityLabel="Visit photo"
      source={{ uri }}
      style={{ width: '100%', height: 180, borderRadius: 12 }}
    />
  );
}

export function PhotoPicker({
  uri,
  onPick,
}: {
  uri?: string;
  onPick: (uri: string) => void;
}) {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  async function pick(camera: boolean) {
    setError('');
    setBusy(true);
    try {
      if (camera && !(await Picker.requestCameraPermissionsAsync()).granted) {
        setError('Allow camera access in Settings or choose a photo.');
        return;
      }
      const options: Picker.ImagePickerOptions = {
        mediaTypes: ['images'],
        quality: 0.75,
      };
      const result = camera
        ? await Picker.launchCameraAsync(options)
        : await Picker.launchImageLibraryAsync(options);
      if (!result.canceled) onPick(result.assets[0].uri);
    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : 'Couldn’t add this photo. Please try again.'
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <View>
      <Text style={s.label}>Visit photo (optional)</Text>
      {!!uri && <Photo uri={uri} />}
      <View style={s.row}>
        <Pressable
          accessibilityRole="button"
          disabled={busy}
          onPress={() => pick(true)}
        >
          <Text style={s.link}>Take photo</Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          disabled={busy}
          onPress={() => pick(false)}
        >
          <Text style={s.link}>Choose photo</Text>
        </Pressable>
      </View>
      {!!uri && (
        <Pressable
          accessibilityRole="button"
          disabled={busy}
          onPress={() => onPick('')}
        >
          <Text style={s.link}>Remove photo</Text>
        </Pressable>
      )}
      {!!error && (
        <Text accessibilityRole="alert" style={{ color: '#A2341D' }}>
          {error}
        </Text>
      )}
    </View>
  );
}
