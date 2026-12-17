import { isSimulatedOffline, setSimulatedOffline } from '@/fakeServer';
import { Photo } from '@/PhotoPicker';
import { photoUri } from '@/photos';
import { router } from 'expo-router';
import { useEffect, useState, useSyncExternalStore } from 'react';
import {
  AppState,
  FlatList,
  Pressable,
  Switch,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { retry, snapshot, subscribe, Visit } from '@/visits';
import { Action, green, s } from '@/ui';

function Card({ visit, earlier }: { visit: Visit; earlier: boolean }) {
  const date = new Date(visit.time);
  const done = visit.status === 'Synced';
  return (
    <View style={[s.box, { marginBottom: 12 }]}>
      <Text style={[s.label, { fontSize: 19 }]}>{visit.shop}</Text>
      <View style={s.row}>
        <Text
          style={{
            color: done ? green : '#864710',
            backgroundColor: done ? '#DEF4E8' : '#FFF0DA',
            paddingVertical: 5,
            paddingHorizontal: 10,
            borderRadius: 20,
            fontWeight: '600',
          }}
        >
          {done
            ? '✓ Synced'
            : visit.status === 'Syncing'
            ? 'Syncing…'
            : 'Saved · waiting to sync'}
        </Text>
      </View>
      {!!visit.syncError && <Text style={s.muted}>{visit.syncError}</Text>}
      <Text style={{ color: green, fontWeight: '600' }}>{visit.outcome}</Text>
      {visit.photo && <Photo uri={photoUri(visit.photo)} />}
      {!!visit.note && <Text style={s.muted}>{visit.note}</Text>}
      <View style={s.row}>
        <Text style={s.muted}>
          {earlier && date.toLocaleDateString() + ' · '}
          {date.toLocaleTimeString(undefined, {
            hour: 'numeric',
            minute: '2-digit',
          })}
        </Text>
        {(visit.status === 'Failed' || visit.status === 'Pending') && (
          <Pressable accessibilityRole="button" onPress={() => retry(visit.id)}>
            <Text style={s.link}>Retry now</Text>
          </Pressable>
        )}
      </View>
    </View>
  );
}

export default function Today() {
  const visits = useSyncExternalStore(subscribe, snapshot, snapshot);
  const [now, setNow] = useState(new Date());
  const [offline, setOffline] = useState(isSimulatedOffline);
  const [earlier, setEarlier] = useState(false);
  useEffect(() => {
    const refresh = () => setNow(new Date());
    const interval = setInterval(refresh, 15000);
    const sub = AppState.addEventListener('change', refresh);
    return () => {
      clearInterval(interval);
      sub.remove();
    };
  }, []);
  const rows = visits.filter(
    (v) => (new Date(v.time).toDateString() !== now.toDateString()) === earlier
  );
  const count = rows.filter((v) => v.status === 'Synced').length;
  return (
    <SafeAreaView style={s.page}>
      <View style={[s.row, { marginTop: 12 }]}>
        <Text style={s.muted}>
          {now.toLocaleDateString(undefined, {
            weekday: 'short',
            day: 'numeric',
            month: 'short',
          })}
        </Text>
        <Pressable
          accessibilityRole="button"
          onPress={() => setEarlier(!earlier)}
        >
          <Text style={s.link}>{earlier ? 'Today' : 'Earlier visits'}</Text>
        </Pressable>
      </View>
      <Text style={s.title}>
        {earlier ? 'Earlier visits' : 'Today’s visits'}
      </Text>
      <View
        style={[
          s.row,
          {
            backgroundColor: '#DDEEE4',
            padding: 16,
            borderRadius: 14,
            marginBottom: 18,
          },
        ]}
      >
        <Text style={s.label}>{rows.length} logged</Text>
        <Text style={{ color: green }}>
          {count} synced · {rows.length - count} waiting
        </Text>
      </View>
      <View style={[s.row, { marginBottom: 8, flexWrap: 'wrap' }]}>
        <View style={s.row}>
          <Switch
            accessibilityLabel="Simulate offline"
            value={offline}
            onValueChange={(value) => {
              setSimulatedOffline(value);
              setOffline(value);
              if (!value) void retry();
            }}
          />
          <Text style={s.label}>Simulate offline</Text>
        </View>
        <Pressable accessibilityRole="button" onPress={() => void retry()}>
          <Text style={s.link}>Sync now</Text>
        </Pressable>
      </View>
      <FlatList
        key={String(earlier)}
        data={rows}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => <Card visit={item} earlier={earlier} />}
        contentContainerStyle={{ flexGrow: 1 }}
        ListEmptyComponent={
          <View
            style={{
              flex: 1,
              alignItems: 'center',
              justifyContent: 'center',
              gap: 8,
            }}
          >
            <Text style={[s.label, { fontSize: 20 }]}>
              {earlier ? 'No earlier visits' : 'No visits yet today'}
            </Text>
            {!earlier && (
              <Text style={s.muted}>
                Log your first shop visit, even offline.
              </Text>
            )}
          </View>
        }
      />
      {rows.some((v) => v.status === 'Failed') && (
        <Text style={s.muted}>
          Saved on this device. Sync will retry automatically.
        </Text>
      )}
      <Action
        title="＋  Log visit"
        onPress={() => {
          setEarlier(false);
          router.push('/log');
        }}
      />
    </SafeAreaView>
  );
}
