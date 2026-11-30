import { render, waitFor } from '@testing-library/react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useHomeActionProgressStore } from '@/features/onboarding/home-action-progress';
import ProfileLayout from '@/app/(patient)/(tabs)/profile/_layout';
let mockSegments: string[] = ['(patient)', '(tabs)', 'profile', 'index'];
const mockUser = { id: 'synthetic-a' };
jest.mock('expo-router', () => ({
  useSegments: () => mockSegments,
  Stack: Object.assign(() => null, { Screen: () => null }),
}));
jest.mock('@/features/auth/auth-store', () => ({ useCurrentUser: () => mockUser }));
beforeEach(async () => {
  await AsyncStorage.clear();
  useHomeActionProgressStore.setState({ accounts: {}, hydrated: true });
  mockSegments = ['(patient)', '(tabs)', 'profile', 'index'];
});
it('records a destination opened through Profile without requiring a save, and only that suggestion', () => {
  const view = render(<ProfileLayout />);
  expect(useHomeActionProgressStore.getState().accounts['synthetic-a']).toBeUndefined();
  mockSegments = ['(patient)', '(tabs)', 'profile', 'emergency-contact'];
  view.rerender(<ProfileLayout />);
  expect(useHomeActionProgressStore.getState().accounts['synthetic-a']).toEqual({ optionalViewed: false, opened: { emergency: true } });
  mockSegments = ['(patient)', '(tabs)', 'profile', 'notifications'];
  view.rerender(<ProfileLayout />);
  expect(useHomeActionProgressStore.getState().accounts['synthetic-a'].opened).toEqual({ emergency: true, notifications: true });
});
it('persists acknowledgements across hydration and scopes them to the account', async () => {
  const store = useHomeActionProgressStore.getState();
  store.openItem('synthetic-a', 'child');
  store.openOptional('synthetic-a');
  store.openItem('synthetic-b', 'notifications');
  await waitFor(() => expect(AsyncStorage.setItem).toHaveBeenCalled());
  const saved = await AsyncStorage.getItem('pav-home-action-progress-v1');
  expect(saved).toBeTruthy();
  useHomeActionProgressStore.setState({ accounts: {} });
  await AsyncStorage.setItem('pav-home-action-progress-v1', saved!);
  await useHomeActionProgressStore.persist.rehydrate();
  expect(useHomeActionProgressStore.getState().accounts['synthetic-a']).toEqual({ optionalViewed: true, opened: { child: true } });
  expect(useHomeActionProgressStore.getState().accounts['synthetic-b']).toEqual({ optionalViewed: false, opened: { notifications: true } });
});
