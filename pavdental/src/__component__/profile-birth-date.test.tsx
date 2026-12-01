import { fireEvent, render, screen } from '@testing-library/react-native';
import ProfileScreen from '@/app/onboarding/profile';
const mockPush = jest.fn();
const mockSetProfile = jest.fn();
jest.mock('expo-router', () => ({ useRouter: () => ({ push: mockPush, back: jest.fn() }) }));
jest.mock('@/features/onboarding/onboarding-store', () => ({
  useOnboardingStore: (select: any) => select({ setProfile: mockSetProfile }),
}));
beforeEach(() => jest.clearAllMocks());
it('rejects an impossible date entered through the segmented fields', () => {
  render(<ProfileScreen />);
  fireEvent.changeText(screen.getByLabelText('Date of birth, day'), '31');
  fireEvent.press(screen.getByRole('button', { name: 'Date of birth, month' }));
  fireEvent.press(screen.getByRole('radio', { name: 'February' }));
  fireEvent.changeText(screen.getByLabelText('Date of birth, year'), '1990');
  fireEvent.press(screen.getByRole('button', { name: 'Continue to address' }));
  expect(screen.getByText(/Please enter a real date of birth/)).toBeOnTheScreen();
  expect(mockSetProfile).not.toHaveBeenCalled();
});
it('saves a valid segmented date in the same ISO format', () => {
  render(<ProfileScreen />);
  fireEvent.changeText(screen.getByLabelText('Date of birth, day'), '1');
  fireEvent.press(screen.getByRole('button', { name: 'Date of birth, month' }));
  fireEvent.press(screen.getByRole('radio', { name: 'January' }));
  fireEvent.changeText(screen.getByLabelText('Date of birth, year'), '1990');
  fireEvent.press(screen.getByRole('button', { name: 'Continue to address' }));
  expect(mockSetProfile).toHaveBeenCalledWith(expect.objectContaining({ dob: '1990-01-01' }));
  expect(mockPush).toHaveBeenCalledWith('/onboarding/address');
});

it('selects the supported residence country without resetting entered birth details', () => {
  render(<ProfileScreen />);
  fireEvent.changeText(screen.getByLabelText('Date of birth, day'), '17');
  fireEvent.press(screen.getByRole('button', { name: 'Country of residence, Select country' }));
  for (const name of ['England', 'Scotland', 'Wales', 'Northern Ireland'])
    expect(screen.getByRole('radio', { name })).toBeOnTheScreen();
  fireEvent.press(screen.getByRole('radio', { name: 'Scotland' }));
  expect(screen.getByRole('button', { name: 'Country of residence, Scotland' })).toBeOnTheScreen();
  fireEvent.press(screen.getByRole('button', { name: 'Country of residence, Scotland' }));
  expect(screen.getByRole('radio', { name: 'Scotland' })).toBeChecked();
  fireEvent.press(screen.getByRole('radio', { name: 'Northern Ireland' }));
  expect(screen.queryByRole('radio', { name: 'Scotland' })).not.toBeOnTheScreen();
  expect(screen.getByLabelText('Date of birth, day')).toHaveDisplayValue('17');
});
