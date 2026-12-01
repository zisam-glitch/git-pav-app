import { searchUkAddresses } from '@/features/onboarding/address-search';
import * as Location from 'expo-location';
jest.mock('expo-location', () => ({
  geocodeAsync: jest.fn(),
  reverseGeocodeAsync: jest.fn(),
  requestForegroundPermissionsAsync: jest.fn(),
}));
beforeEach(() => {
  jest.clearAllMocks();
  (Location.geocodeAsync as jest.Mock).mockResolvedValue([{ latitude: 51, longitude: 0 }]);
});
it("does not mistake a postcode centroid for a patient's house", async () => {
  (Location.reverseGeocodeAsync as jest.Mock).mockResolvedValue([
    {
      isoCountryCode: 'GB',
      city: 'London',
      street: 'Example Street',
      streetNumber: '99',
      postalCode: 'SW1A 1AA',
    },
  ]);
  expect(await searchUkAddresses('SW1A 1AA')).toEqual([
    { city: 'London', postcode: 'SW1A 1AA', addressLine1: '', addressLine2: '' },
  ]);
});
it('filters foreign matches and deduplicates results', async () => {
  const uk = {
    isoCountryCode: 'GB',
    city: 'London',
    street: 'Example Street',
    streetNumber: '1',
    postalCode: 'SW1A 1AA',
  };
  (Location.reverseGeocodeAsync as jest.Mock).mockResolvedValue([
    uk,
    uk,
    { ...uk, isoCountryCode: 'US' },
  ]);
  expect(await searchUkAddresses('1 Example Street London')).toEqual([
    { city: 'London', postcode: 'SW1A 1AA', addressLine1: '1 Example Street', addressLine2: '' },
  ]);
});
