import { Pressable, StyleSheet, Text } from 'react-native';

export const green = '#116451';
export const s = StyleSheet.create({
  page: {
    flex: 1,
    width: '100%',
    maxWidth: 620,
    alignSelf: 'center',
    paddingHorizontal: 20,
  },
  title: {
    fontSize: 32,
    fontWeight: '800',
    letterSpacing: -1,
    color: '#152F29',
    marginVertical: 12,
  },
  label: { fontWeight: '700', fontSize: 16, color: '#183C34' },
  muted: { color: '#576B65', fontSize: 15, lineHeight: 22 },
  link: { color: green, fontWeight: '700', fontSize: 16, paddingVertical: 12 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  box: {
    backgroundColor: 'white',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: '#DBE4DD',
    gap: 8,
  },
  input: {
    fontSize: 17,
    color: '#152F29',
    padding: 15,
    borderWidth: 1,
    borderColor: '#BBCAC2',
    borderRadius: 12,
    backgroundColor: 'white',
  },
});

export function Action({
  title,
  onPress,
}: {
  title: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => ({
        backgroundColor: green,
        opacity: pressed ? 0.75 : 1,
        borderRadius: 15,
        padding: 17,
        marginVertical: 14,
      })}
    >
      <Text
        style={{
          color: 'white',
          fontSize: 17,
          fontWeight: '700',
          textAlign: 'center',
        }}
      >
        {title}
      </Text>
    </Pressable>
  );
}
