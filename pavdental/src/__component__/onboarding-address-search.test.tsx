import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import AddressScreen from '@/app/onboarding/address';
const mockSearch = jest.fn();
const mockSetAddress = jest.fn();
const mockPush = jest.fn();
jest.mock('@/features/onboarding/address-search', () => ({
  searchUkAddresses: (...args: unknown[]) => mockSearch(...args),
}));
jest.mock('expo-router', () => ({ useRouter: () => ({ push: mockPush, back: jest.fn() }) }));
jest.mock('@/features/onboarding/onboarding-store', () => ({
  useOnboardingStore: (select: any) => select({ setAddress: mockSetAddress }),
}));
beforeEach(() => jest.clearAllMocks());
it('searches only on submit, then requires confirmation of a full address', async () => {
  mockSearch.mockResolvedValue([
    { postcode: 'SW1A 1AA', city: 'London', addressLine1: '', addressLine2: '' },
  ]);
  render(<AddressScreen />);
  fireEvent.changeText(screen.getByLabelText('Search address or postcode'), 'SW1A 1AA');
  expect(mockSearch).not.toHaveBeenCalled();
  fireEvent.press(screen.getByLabelText('Search addresses'));
  fireEvent.press(await screen.findByRole('button', { name: 'London, SW1A 1AA' }));
  expect(mockSetAddress).not.toHaveBeenCalled();
  fireEvent.press(screen.getByRole('button', { name: 'Confirm and continue' }));
  expect(screen.getByText('Address line 1 is required.')).toBeOnTheScreen();
  fireEvent.changeText(screen.getByLabelText('Address line 1'), '1 Example Street');
  fireEvent.press(screen.getByRole('button', { name: 'Confirm and continue' }));
  expect(mockSetAddress).toHaveBeenCalledWith({
    postcode: 'SW1A 1AA',
    city: 'London',
    addressLine1: '1 Example Street',
    addressLine2: '',
  });
  expect(mockPush).toHaveBeenCalledWith('/onboarding/medical-history');
});
it('keeps manual entry available after search failure', async () => {
  mockSearch.mockRejectedValue(new Error('offline'));
  render(<AddressScreen />);
  fireEvent.changeText(screen.getByLabelText('Search address or postcode'), 'SW1A 1AA');
  fireEvent.press(screen.getByLabelText('Search addresses'));
  await screen.findByText(
    'Address search is unavailable. Try again or enter your address manually.'
  );
  fireEvent.press(screen.getByRole('button', { name: 'Enter address manually' }));
  expect(screen.getByDisplayValue('SW1A 1AA')).toBeOnTheScreen();
  expect(screen.getByLabelText('Address line 1')).toBeOnTheScreen();
});
it('discards a result when the query changed while it was pending', async () => {
  let resolve!: (value: unknown) => void;
  mockSearch.mockReturnValue(
    new Promise((done) => {
      resolve = done;
    })
  );
  render(<AddressScreen />);
  fireEvent.changeText(screen.getByLabelText('Search address or postcode'), 'SW1A 1AA');
  fireEvent.press(screen.getByLabelText('Search addresses'));
  fireEvent.changeText(screen.getByLabelText('Search address or postcode'), 'BD3');
  resolve([{ postcode: 'SW1A 1AA', city: 'London', addressLine1: '', addressLine2: '' }]);
  await waitFor(() =>
    expect(screen.queryByRole('button', { name: 'London, SW1A 1AA' })).toBeNull()
  );
});

it('shows field loading, blocks duplicate searches and cancels pending results on clear', async () => {
  let resolve!: (value: unknown) => void;
  mockSearch.mockReturnValue(
    new Promise((done) => {
      resolve = done;
    })
  );
  render(<AddressScreen />);
  fireEvent.changeText(screen.getByLabelText('Search address or postcode'), 'SW1A 1AA');
  fireEvent.press(screen.getByLabelText('Search addresses'));
  expect(screen.getByLabelText('Searching addresses')).toBeOnTheScreen();
  fireEvent.press(screen.getByLabelText('Search addresses'));
  expect(mockSearch).toHaveBeenCalledTimes(1);
  fireEvent.press(screen.getByLabelText('Clear address search'));
  expect(screen.queryByLabelText('Searching addresses')).toBeNull();
  resolve([{ postcode: 'SW1A 1AA', city: 'London', addressLine1: '', addressLine2: '' }]);
  await waitFor(() =>
    expect(screen.queryByRole('button', { name: 'London, SW1A 1AA' })).toBeNull()
  );
  expect(screen.getByLabelText('Search address or postcode')).toHaveDisplayValue('');
});
