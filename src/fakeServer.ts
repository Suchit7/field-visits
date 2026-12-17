import NetInfo, { type NetInfoState } from '@react-native-community/netinfo';
import type { Visit } from './visits';

const accepted = new Map<string, Visit>();
let simulatedOffline = false;

export function setSimulatedOffline(value: boolean) {
  simulatedOffline = value;
}

export function isSimulatedOffline() {
  return simulatedOffline;
}

export function isOnline(state: NetInfoState) {
  return state.isConnected === true && state.isInternetReachable !== false;
}

export function acceptedCount() {
  return accepted.size;
}

export async function sendVisit(visit: Visit, signal?: AbortSignal) {
  const delay = 300 + Math.floor(Math.random() * 1201);
  await new Promise<void>((resolve) => setTimeout(resolve, delay));
  if (simulatedOffline) throw new Error('Simulate offline is on.');
  // A cached disconnected state can outlive a Wi-Fi reconnection.
  let network = await NetInfo.fetch();
  if (!isOnline(network)) network = await NetInfo.refresh();
  if (signal?.aborted) throw new Error('Sync timed out.');
  if (simulatedOffline) throw new Error('Simulate offline is on.');
  if (network.isConnected !== true)
    throw new Error('No network connection detected.');
  if (network.isInternetReachable === false) {
    throw new Error(
      'Connected to a network, but the phone reports no internet access.'
    );
  }
  if (accepted.has(visit.id)) return;
  if (Math.random() < 0.2)
    throw new Error('The fake server simulated a temporary failure.');
  accepted.set(visit.id, { ...visit });
}
