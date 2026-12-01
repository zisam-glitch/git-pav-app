import { fireEvent, render, screen } from '@testing-library/react-native';
import CompleteScreen from '@/app/onboarding/complete';
const mockReplace = jest.fn();
let mockSignedIn = true;
jest.mock('expo-router', () => ({ useRouter: () => ({ replace: mockReplace }) }));
jest.mock('@/features/auth/auth-store', () => ({
  useAuthStore: () => ({
    user: mockSignedIn ? { id: 'synthetic-review' } : null,
    accessToken: mockSignedIn ? 'offline' : null,
  }),
}));
beforeEach(() => {
  mockReplace.mockClear();
  mockSignedIn = true;
});
it.each([
  ['Book online', '/(patient)/booking/service-catalog?channel=video'],
  ['Visit a dental van', '/(patient)/booking/service-catalog?channel=van'],
])('routes %s to the matching booking channel', (label, path) => {
  render(<CompleteScreen />);
  fireEvent.press(screen.getByRole('button', { name: label }));
  expect(mockReplace).toHaveBeenCalledWith(path);
});
it('keeps home exploration available', () => {
  render(<CompleteScreen />);
  fireEvent.press(screen.getAllByRole('button', { name: 'Explore Pav Dental' })[1]);
  expect(mockReplace).toHaveBeenCalledWith('/(patient)/(tabs)/home');
});
it('requires a session before opening booking', () => {
  mockSignedIn = false;
  render(<CompleteScreen />);
  fireEvent.press(screen.getByRole('button', { name: 'Book online' }));
  expect(mockReplace).toHaveBeenCalledWith('/(auth)/sign-in');
});
