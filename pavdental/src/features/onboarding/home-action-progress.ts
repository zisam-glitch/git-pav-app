import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

export type OptionalHomeActionId = 'protection' | 'child' | 'emergency' | 'notifications' | 'payment';
export type HomeActionProgress = { optionalViewed: boolean; opened: Partial<Record<OptionalHomeActionId, true>> };
export const EMPTY_HOME_ACTION_PROGRESS: HomeActionProgress = { optionalViewed: false, opened: {} };
interface ProgressState {
  // Only UI acknowledgements, scoped by account. No profile/health data is stored.
  accounts: Record<string, HomeActionProgress>;
  hydrated: boolean;
  openOptional: (userId: string) => void;
  openItem: (userId: string, item: OptionalHomeActionId) => void;
}
export const useHomeActionProgressStore = create<ProgressState>()(persist((set) => ({
  accounts: {}, hydrated: false,
  openOptional: userId => set(state => ({ accounts: { ...state.accounts, [userId]: { ...(state.accounts[userId] ?? EMPTY_HOME_ACTION_PROGRESS), optionalViewed: true } } })),
  openItem: (userId, item) => set(state => {
    const previous = state.accounts[userId] ?? EMPTY_HOME_ACTION_PROGRESS;
    if (previous.opened[item]) return state;
    return { accounts: { ...state.accounts, [userId]: { ...previous, opened: { ...previous.opened, [item]: true } } } };
  }),
}), {
  name: 'pav-home-action-progress-v1',
  storage: createJSONStorage(() => AsyncStorage),
  partialize: state => ({ accounts: state.accounts }),
  onRehydrateStorage: () => () => useHomeActionProgressStore.setState({ hydrated: true }),
}));

export function useHomeActionProgress(userId?: string) {
  return useHomeActionProgressStore(state => userId ? state.accounts[userId] ?? EMPTY_HOME_ACTION_PROGRESS : EMPTY_HOME_ACTION_PROGRESS);
}
