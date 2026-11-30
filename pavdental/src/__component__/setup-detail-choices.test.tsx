import { fireEvent, render, screen } from '@testing-library/react-native';
import MedicalHistory from '@/app/onboarding/medical-history';
import Consents from '@/app/onboarding/consents';
const mockSetHistory = jest.fn();
const mockSetConsents = jest.fn();
const mockPush = jest.fn();
const mockComplete = jest.fn();
const mockDraft = {
  setMedicalHistory: mockSetHistory,
  setConsents: mockSetConsents,
  medicalHistory: {
    hasAllergies: false,
    allergyDetails: '',
    isTakingMeds: false,
    medDetails: '',
    isBleedingRisk: false,
    gpSurgery: '',
  },
};
jest.mock('expo-router', () => ({ useRouter: () => ({ push: mockPush, back: jest.fn() }) }));
jest.mock('@/features/onboarding/onboarding-store', () => ({
  useOnboardingStore: (select?: (draft: unknown) => unknown) =>
    select ? select(mockDraft) : mockDraft,
}));
jest.mock('@/features/account/account-hooks', () => ({
  useCompleteOnboardingMutation: () => ({ isPending: false, mutateAsync: mockComplete }),
}));
jest.mock('@/features/auth/auth-store', () => ({
  useAuthStore: () => ({ user: { profileId: 'synthetic-review' } }),
}));
beforeEach(() => jest.clearAllMocks());

it('opens medical details from an arrow row, saves the toggle and text, and retains them for submission', () => {
  render(<MedicalHistory />);
  expect(screen.queryByRole('switch')).toBeNull();
  fireEvent.press(screen.getByRole('button', { name: 'Known Allergies' }));
  fireEvent(screen.getByRole('switch', { name: 'Known Allergies' }), 'valueChange', true);
  fireEvent.changeText(screen.getByLabelText('Allergy details'), 'Synthetic review allergy');
  fireEvent.press(screen.getByRole('button', { name: 'Save choice' }));
  expect(screen.queryByLabelText('Allergy details')).toBeNull();
  fireEvent.press(screen.getByRole('button', { name: 'Known Allergies' }));
  expect(screen.getByLabelText('Allergy details')).toHaveDisplayValue('Synthetic review allergy');
  fireEvent.press(screen.getByRole('button', { name: 'Close known allergies' }));
  fireEvent.press(screen.getByRole('button', { name: 'Continue to consents' }));
  expect(mockSetHistory).toHaveBeenCalledWith(
    expect.objectContaining({ hasAllergies: true, allergyDetails: 'Synthetic review allergy' })
  );
  expect(mockPush).toHaveBeenCalledWith('/onboarding/consents');
});

it('discards unsaved medical changes and edits GP details in a sheet', () => {
  render(<MedicalHistory />);
  fireEvent.press(screen.getByRole('button', { name: 'Regular Medications' }));
  fireEvent(screen.getByRole('switch', { name: 'Regular Medications' }), 'valueChange', true);
  fireEvent.changeText(screen.getByLabelText('Medication details'), 'Synthetic medication');
  fireEvent.press(screen.getByRole('button', { name: 'Close regular medications' }));
  fireEvent.press(screen.getByRole('button', { name: 'Regular Medications' }));
  expect(screen.getByRole('switch', { name: 'Regular Medications' }).props.value).toBe(false);
  fireEvent.press(screen.getByRole('button', { name: 'Close regular medications' }));
  fireEvent.press(screen.getByRole('button', { name: 'GP surgery / practice name' }));
  fireEvent.changeText(screen.getByPlaceholderText('e.g. High Street Medical Centre'), 'Example Practice');
  fireEvent.press(screen.getByRole('button', { name: 'Save choice' }));
  expect(screen.getByText('Example Practice')).toBeOnTheScreen();
});

it('preserves the full consent text and does not accept an unsaved choice', () => {
  render(<Consents />);
  expect(screen.queryByRole('switch')).toBeNull();
  fireEvent.press(screen.getByRole('button', { name: 'Special Category Health Data Consent' }));
  expect(
    screen.getByText(
      'I consent to Pav Dental storing and processing my sensitive medical and dental history to provide clinical triage, examinations, and healthcare.'
    )
  ).toBeOnTheScreen();
  fireEvent(
    screen.getByRole('switch', { name: 'Special Category Health Data Consent' }),
    'valueChange',
    true
  );
  fireEvent.press(screen.getByRole('button', { name: 'Close health data processing' }));
  fireEvent.press(screen.getByRole('button', { name: 'Complete registration' }));
  expect(screen.getByText('Choose both required consents to continue.')).toBeOnTheScreen();
  expect(mockComplete).not.toHaveBeenCalled();
});

it('saves consent choices locally and keeps the required-consent gate', () => {
  render(<Consents />);
  fireEvent.press(screen.getByRole('button', { name: 'Special Category Health Data Consent' }));
  fireEvent(
    screen.getByRole('switch', { name: 'Special Category Health Data Consent' }),
    'valueChange',
    true
  );
  fireEvent.press(screen.getByRole('button', { name: 'Save choice' }));
  expect(screen.getByText('Required · Selected')).toBeOnTheScreen();
  fireEvent.press(screen.getByRole('button', { name: 'Complete registration' }));
  expect(screen.getByText('Choose both required consents to continue.')).toBeOnTheScreen();
  expect(mockComplete).not.toHaveBeenCalled();
  expect(mockSetConsents).not.toHaveBeenCalled();
});
