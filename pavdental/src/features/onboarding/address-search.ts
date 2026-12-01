import { Platform } from 'react-native';
import * as Location from 'expo-location';
import { normalisePostcode } from './validation';

export type AddressSuggestion = {
  addressLine1: string;
  addressLine2: string;
  city: string;
  postcode: string;
};

/** Explicit searches only: no device position is read, and no keystrokes are sent. */
export async function searchUkAddresses(query: string): Promise<AddressSuggestion[]> {
  if (Platform.OS === 'android') {
    const permission = await Location.requestForegroundPermissionsAsync();
    if (!permission.granted) throw new Error('permission');
  }
  const postcodeOnly = normalisePostcode(query);
  const locations = await Location.geocodeAsync(`${query.trim()}, United Kingdom`);
  const addresses = (
    await Promise.all(locations.slice(0, 5).map((point) => Location.reverseGeocodeAsync(point)))
  ).flat();
  const unique = new Map<string, AddressSuggestion>();
  for (const address of addresses) {
    if (address.isoCountryCode?.toUpperCase() !== 'GB') continue;
    // A postcode points at an area, not a house. Never infer a patient's house from its centroid.
    const suggestion = {
      addressLine1: postcodeOnly
        ? ''
        : [address.streetNumber, address.street].filter(Boolean).join(' '),
      addressLine2: '',
      city: address.city || address.subregion || address.district || '',
      postcode: postcodeOnly || normalisePostcode(address.postalCode || '') || '',
    };
    if (!suggestion.city && !suggestion.postcode && !suggestion.addressLine1) continue;
    unique.set(JSON.stringify(suggestion), suggestion);
  }
  return [...unique.values()];
}
