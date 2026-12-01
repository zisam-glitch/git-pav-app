import { fireEvent, render, screen } from '@testing-library/react-native';
import Home from '@/app/(patient)/(tabs)/home';
const mockPush = jest.fn(), mockSetService = jest.fn(), mockSetChannel = jest.fn(), mockRetryAppointments = jest.fn(), mockRetryServices = jest.fn();
let mockVisits: unknown[] | undefined = [], mockServices: unknown[] | undefined = [], mockAppointmentsLoading = false, mockAppointmentsError = false, mockServicesError = false, mockServicesLoading = false, mockVan: unknown = null;
const mockUser = { id: 'synthetic-home', email: 'preview@example.test', firstName: 'Alex', lastName: 'Morgan', emailVerified: true, phoneVerified: true, role: 'patient' };
jest.mock('expo-router', () => ({ useRouter: () => ({ push: mockPush }), useLocalSearchParams: () => ({}) }));
jest.mock('expo-font', () => ({ useFonts: () => [true, null] }));
jest.mock('@tanstack/react-query', () => ({ ...jest.requireActual('@tanstack/react-query'), useQuery: () => ({ data: mockVan }) }));
jest.mock('@/lib/pull-to-refresh', () => ({ usePullToRefresh: () => ({ refreshing: false, onRefresh: jest.fn() }) }));
jest.mock('@/lib/app-focus', () => ({ useScreenFocused: () => true, useScreenPollInterval: () => false }));
jest.mock('@/features/auth/auth-store', () => ({ useCurrentUser: () => mockUser }));
jest.mock('@/features/booking/booking-store', () => ({ useBookingStore: () => ({ setService: mockSetService, setChannel: mockSetChannel }) }));
jest.mock('@/features/hooks/use-dental-api', () => ({
  useServices: () => ({ data: mockServices, isLoading: mockServicesLoading, isError: mockServicesError, refetch: mockRetryServices }),
  useRewards: () => ({ data: {} }),
  useMyAppointments: () => ({ data: mockVisits, isLoading: mockAppointmentsLoading, isError: mockAppointmentsError, refetch: mockRetryAppointments }),
  usePatientProfile: () => ({ data: { dob: '1990-01-01', address: { line1: '1 Example Street', postcode: 'SW1A 1AA' }, medicalHistory: { hasAllergies: false }, emergencyContact: { name: 'Example contact', phone: '+447700900123' } } }),
}));
jest.mock('@/features/account/account-hooks', () => ({
  useCurrentConsents: () => ({ data: [{ consentType: 'data_processing', isGranted: true }, { consentType: 'clinical_records', isGranted: true }] }),
  useDependants: () => ({ data: [{}] }), usePaymentMethods: () => ({ data: [{}] }),
}));
jest.mock('@/features/notifications/notification-hooks', () => ({ useNotificationPreferences: () => ({ data: { updatedAt: '2026-11-01' } }) }));
jest.mock('@/features/app-lock/app-lock-store', () => ({ useAppLockStore: (select: (state: unknown) => unknown) => select({ requiresBiometric: true }) }));
jest.mock('@/features/onboarding/home-action-progress', () => ({
  useHomeActionProgress: () => ({ optionalViewed: true, opened: {} }),
  useHomeActionProgressStore: Object.assign((select: (state: unknown) => unknown) => select({ hydrated: true }), { getState: () => ({ openOptional: jest.fn() }) }),
}));
beforeEach(() => { jest.clearAllMocks(); mockVisits = []; mockServices = []; mockAppointmentsLoading = false; mockAppointmentsError = false; mockServicesError = false; mockServicesLoading = false; mockVan = null; });
it('keeps patient entry points working without invented appointments, points or health metrics', () => {
  render(<Home />);
  fireEvent.press(screen.getByRole('button', { name: 'Book a visit' }));
  expect(mockPush).toHaveBeenLastCalledWith('/(patient)/booking/service-catalog');
  fireEvent.press(screen.getAllByRole('button', { name: 'Dental van' })[0]);
  expect(mockPush).toHaveBeenLastCalledWith('/(patient)/booking/service-catalog?channel=van');
  expect(screen.queryByRole('button', { name: 'Message us' })).toBeNull();
  fireEvent.press(screen.getByRole('button', { name: /^New booking/ }));
  expect(mockPush).toHaveBeenLastCalledWith('/(patient)/booking/service-catalog');
  fireEvent.press(screen.getByRole('button', { name: 'Profile & settings' }));
  expect(mockPush).toHaveBeenLastCalledWith('/(patient)/(tabs)/profile');
  expect(screen.getByText('New booking')).toBeOnTheScreen();
  expect(screen.getByText('Perks')).toBeOnTheScreen();
  expect(screen.queryByText(/Confirmed/)).toBeNull();
  expect(screen.queryByTestId('home-setup-actions')).toBeNull();
});
it('shows only eligible upcoming visits and opens the actual appointment', () => {
  const confirmed = { id: 'visit-synthetic', status: 'confirmed', startTimeUtc: '2099-06-08T10:00:00Z', endTimeUtc: '2099-06-08T10:30:00Z', channel: 'clinic', service: { name: 'Synthetic check-up' }, clinic: { name: 'Example clinic' } };
  mockVisits = [{ ...confirmed, id: 'cancelled', status: 'cancelled', service: { name: 'Cancelled synthetic visit' } }, confirmed];
  render(<Home />);
  expect(screen.getByText('Synthetic check-up')).toBeOnTheScreen();
  expect(screen.queryByText('Cancelled synthetic visit')).toBeNull();
  fireEvent.press(screen.getByRole('button', { name: /Synthetic check-up/ }));
  expect(mockPush).toHaveBeenLastCalledWith({ pathname: '/(patient)/appointments/[id]', params: { id: 'visit-synthetic' } });
});
it('filters actual services and preserves their supported booking channel', () => {
  const service = { id: 'video-service', name: 'Synthetic video consultation', category: 'checkup', pricePence: 2500, durationMinutes: 20, supportedChannels: ['video'] };
  mockServices = [service, { ...service, id: 'hygiene-service', name: 'Synthetic hygiene', category: 'hygiene', supportedChannels: ['clinic'] }];
  render(<Home />);
  fireEvent.press(screen.getByRole('button', { name: 'Checkup' }));
  expect(screen.queryByText('Synthetic hygiene')).toBeNull();
  fireEvent.press(screen.getByRole('button', { name: /Synthetic video consultation/ }));
  expect(mockSetService).toHaveBeenCalledWith(service);
  expect(mockSetChannel).toHaveBeenCalledWith('video');
  expect(mockPush).toHaveBeenLastCalledWith('/(patient)/booking/clinician-picker');
});
it('distinguishes loading and error from an empty appointment list and supports retry', () => {
  mockAppointmentsLoading = true; mockVisits = undefined;
  const view = render(<Home />);
  expect(screen.getByText('Checking your visits…')).toBeOnTheScreen();
  expect(screen.queryByText('New booking')).toBeNull();
  mockAppointmentsLoading = false; mockAppointmentsError = true;
  view.rerender(<Home />);
  expect(screen.getByText("Couldn't load visits")).toBeOnTheScreen();
  expect(screen.queryByText('Plan your next visit')).toBeNull();
  fireEvent.press(screen.getByRole('button', { name: /Your next visit.*Couldn't load visits/ }));
  expect(mockRetryAppointments).toHaveBeenCalled();
});

it('keeps cached appointments and treatments actionable when a background refresh fails', () => {
  mockAppointmentsError = true; mockServicesError = true;
  mockVisits = [{ id: 'cached-visit', status: 'confirmed', startTimeUtc: '2099-06-08T10:00:00Z', endTimeUtc: '2099-06-08T10:30:00Z', channel: 'clinic', service: { name: 'Cached synthetic visit' }, clinic: { name: 'Example clinic' } }];
  mockServices = [{ id: 'cached-service', name: 'Cached synthetic treatment', category: 'checkup', pricePence: 5000, durationMinutes: 30, supportedChannels: ['clinic'] }];
  render(<Home />);
  expect(screen.getByText('Cached synthetic visit')).toBeOnTheScreen();
  expect(screen.getByText('Cached synthetic treatment')).toBeOnTheScreen();
  expect(screen.getByText('We couldn’t refresh your appointments. Showing the last update.')).toBeOnTheScreen();
  expect(screen.getByText('We couldn’t refresh treatments. Showing the last update.')).toBeOnTheScreen();
  fireEvent.press(screen.getByRole('button', { name: /^Your next visit/ }));
  expect(mockPush).toHaveBeenLastCalledWith({ pathname: '/(patient)/appointments/[id]', params: { id: 'cached-visit' } });
});

const syntheticVisit = { id: 'state-visit', status: 'confirmed', startTimeUtc: '2099-06-08T10:00:00Z', endTimeUtc: '2099-06-08T10:30:00Z', channel: 'clinic', service: { name: 'State matrix check-up' }, clinic: { name: 'Example clinic' } };
it.each(['draft_hold', 'cancelled', 'completed', 'no_show', 'unknown'])('keeps %s bookings out of upcoming cards and activity', status => {
  mockVisits = [{ ...syntheticVisit, status }]; render(<Home />);
  expect(screen.getByText('New booking')).toBeOnTheScreen();
  expect(screen.queryByText('State matrix check-up')).toBeNull();
});
it.each(['clinic', 'van', 'video'])('opens a confirmed %s appointment by its real ID', channel => {
  mockVisits = [{ ...syntheticVisit, channel }]; render(<Home />);
  fireEvent.press(screen.getByRole('button', { name: /^Your next visit/ }));
  expect(mockPush).toHaveBeenLastCalledWith({ pathname: '/(patient)/appointments/[id]', params: { id: 'state-visit' } });
});
it('keeps in-progress visits available but excludes past confirmed visits and orders the nearest first', () => {
  mockVisits = [{ ...syntheticVisit, id: 'past', startTimeUtc: '2020-01-01T10:00:00Z' }, { ...syntheticVisit, id: 'later', startTimeUtc: '2099-06-09T10:00:00Z' }, { ...syntheticVisit, id: 'in-progress', status: 'in_progress', startTimeUtc: '2020-01-01T10:00:00Z' }];
  render(<Home />); fireEvent.press(screen.getByRole('button', { name: /^Your next visit/ }));
  expect(mockPush).toHaveBeenLastCalledWith({ pathname: '/(patient)/appointments/[id]', params: { id: 'in-progress' } });
  expect(screen.getAllByText('State matrix check-up')).toHaveLength(2);
});
it('renders a loading service query, initial failure, retry and successful empty recovery separately', () => {
  mockServices = undefined; mockServicesLoading = true;
  const view = render(<Home />);
  expect(screen.queryByText('Explore available treatments')).toBeNull();
  mockServicesLoading = false; mockServicesError = true; view.rerender(<Home />);
  expect(screen.getByText("We couldn't load our services. Please try again.")).toBeOnTheScreen();
  fireEvent.press(screen.getByRole('button', { name: 'Try again' }));
  expect(mockRetryServices).toHaveBeenCalled();
  mockServicesError = false; mockServices = []; view.rerender(<Home />);
  expect(screen.getByText('Explore available treatments')).toBeOnTheScreen();
});
it('only offers van tracking for an actual active request', () => {
  const view = render(<Home />); expect(screen.queryByRole('button', { name: 'Track your dental van visit' })).toBeNull();
  mockVan = { id: 'synthetic-van', phase: 'en_route', etaLabel: '15 min' }; view.rerender(<Home />);
  fireEvent.press(screen.getByRole('button', { name: 'Track your dental van visit' }));
  expect(mockPush).toHaveBeenLastCalledWith({ pathname: '/(patient)/van/live-track', params: { requestId: 'synthetic-van' } });
});
it('discovery cards open the right destinations and dismiss independently without losing record access', () => {
  render(<Home />);
  fireEvent.press(screen.getByRole('button', { name: 'Care for your family' }));
  expect(mockPush).toHaveBeenLastCalledWith('/(patient)/(tabs)/profile/dependants');
  fireEvent.press(screen.getByRole('button', { name: 'Dismiss care for your family suggestion' }));
  expect(screen.queryByRole('button', { name: 'Care for your family' })).toBeNull();
  fireEvent.press(screen.getByRole('button', { name: 'View 3D Clean Progress Chart' }));
  expect(mockPush).toHaveBeenLastCalledWith('/(patient)/records/odontogram');
  fireEvent.press(screen.getByRole('button', { name: 'Dismiss your dental chart suggestion' }));
  expect(screen.queryByRole('button', { name: 'View 3D Clean Progress Chart' })).toBeNull();
  expect(screen.getByRole('button', { name: 'Your dental records' })).toBeOnTheScreen();
  fireEvent.press(screen.getByRole('button', { name: 'Help and contact' }));
  expect(mockPush).toHaveBeenLastCalledWith('/(patient)/help');
  fireEvent.press(screen.getByRole('button', { name: 'Your dental records' }));
  expect(mockPush).toHaveBeenLastCalledWith('/(patient)/(tabs)/records');
  fireEvent.press(screen.getByRole('button', { name: 'Dental van visits' }));
  expect(mockPush).toHaveBeenLastCalledWith('/(patient)/booking/service-catalog?channel=van');
  expect(screen.queryByText('Records and support')).toBeNull();
  expect(screen.getByRole('button', { name: 'Emergency dental triage' })).toBeOnTheScreen();
});
