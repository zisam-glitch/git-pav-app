import { fireEvent, render, screen } from '@testing-library/react-native';
import { homeSetupActions, type HomeSetupState } from '@/features/onboarding/home-actions';
import { HomeSetupActions } from '@/features/onboarding/home-setup-actions';

const state: HomeSetupState = {
  user: { id: 'synthetic', sub: 'synthetic', email: 'preview@example.test', role: 'patient', emailVerified: true, phoneVerified: false, isMfaEnabled: false, mfaEnabled: false },
  profile: {}, consents: [], protectionEnabled: false, hasChildren: false,
};
const completeProfile = { dob: '1990-01-01', address: { line1: '1 Example Street', postcode: 'SW1A 1AA' }, medicalHistory: { hasAllergies: false } };
const completeConsents = [{ consentType: 'data_processing', isGranted: true }, { consentType: 'clinical_records', isGranted: true }];

it('keeps required actions after tapping or leaving, and shows only one ordered setup card', () => {
  const onAction = jest.fn();
  const setup = homeSetupActions(state);
  const view = render(<HomeSetupActions {...setup} onAction={onAction} />);
  fireEvent.press(screen.getByRole('button', { name: 'Finish setting up your account' }));
  expect(onAction).toHaveBeenCalledWith(expect.objectContaining({ destination: '/(auth)/account-created?step=passcode' }));
  expect(screen.getByRole('button', { name: 'Verify your phone number' })).toBeOnTheScreen();
  view.rerender(<HomeSetupActions {...homeSetupActions(state)} onAction={onAction} />);
  expect(screen.getByRole('button', { name: 'Finish setting up your account' })).toBeOnTheScreen();
  expect(screen.queryByRole('button', { name: 'Complete your profile' })).toBeNull();
  expect(screen.queryByRole('button', { name: 'Actions' })).toBeNull();
  expect(screen.queryByRole('button', { name: 'Optional' })).toBeNull();
  expect(screen.queryByRole('button', { name: 'Set up passcode protection' })).toBeNull();
});
it('advances the setup action after protection is enabled and removes only verified actions', () => {
  const setup = homeSetupActions({ ...state, protectionEnabled: true, user: { ...state.user!, phoneVerified: true } });
  expect(setup.actions.map(a => a.id)).toEqual(['setup']);
  expect(setup.actions[0]).toMatchObject({ title: 'Complete your profile', destination: '/onboarding/profile' });
});
it('keeps optional suggestions in one queue until their destinations have been opened, including after leaving Home', () => {
  const setup = homeSetupActions({ ...state, user: { ...state.user!, phoneVerified: true }, profile: completeProfile, consents: completeConsents });
  const onOptionalViewed = jest.fn(), onAction = jest.fn();
  const view = render(<HomeSetupActions {...setup} onAction={onAction} onOptionalViewed={onOptionalViewed} />);
  fireEvent.press(screen.getByRole('button', { name: 'Add an emergency contact' }));
  expect(onOptionalViewed).toHaveBeenCalledTimes(1);
  expect(onAction).toHaveBeenCalledWith(expect.objectContaining({ id: 'emergency' }));
  view.rerender(<HomeSetupActions {...setup} optionalViewed active={false} onAction={onAction} />);
  expect(screen.getByRole('button', { name: 'Dependants & family' })).toBeOnTheScreen();
  const acknowledged = homeSetupActions({ ...state, user: { ...state.user!, phoneVerified: true }, profile: completeProfile, consents: completeConsents, progress: { optionalViewed: true, opened: { emergency: true, protection: true, child: true } } });
  view.rerender(<HomeSetupActions {...acknowledged} optionalViewed onAction={onAction} />);
  expect(screen.queryByTestId('home-setup-actions')).toBeNull();
});
it('mixes required and optional actions with at most three cards, refilling from remaining suggestions', () => {
  const setup = homeSetupActions({ ...state, hasPaymentMethod: false, notificationsConfigured: false });
  const view = render(<HomeSetupActions {...setup} onAction={jest.fn()} />);
  expect(screen.getByRole('button', { name: 'Verify your phone number' })).toBeOnTheScreen();
  expect(screen.getByRole('button', { name: 'Finish setting up your account' })).toBeOnTheScreen();
  expect(screen.getByRole('button', { name: 'Add an emergency contact' })).toBeOnTheScreen();
  expect(screen.queryByRole('button', { name: 'Choose notification preferences' })).toBeNull();
  const next = homeSetupActions({ ...state, notificationsConfigured: false, progress: { optionalViewed: false, opened: { emergency: true } } });
  view.rerender(<HomeSetupActions {...next} onAction={jest.fn()} />);
  expect(screen.queryByRole('button', { name: 'Add an emergency contact' })).toBeNull();
  expect(screen.getByRole('button', { name: 'Choose notification preferences' })).toBeOnTheScreen();
  expect(screen.queryByRole('button', { name: 'Dependants & family' })).toBeNull();
});
it('does not suggest existing emergency contacts, saved preferences, linked children or payment methods', () => {
  const setup = homeSetupActions({ ...state, profile: { ...completeProfile, emergencyContact: { name: 'Example contact', phone: '+447700900123' } }, consents: completeConsents, protectionEnabled: true, hasChildren: true, hasPaymentMethod: true, notificationsConfigured: true });
  expect(setup.optional).toEqual([]);
  const flat = homeSetupActions({ ...state, profile: { ...completeProfile, emergencyContactName: 'Example contact', emergencyContactPhone: '+447700900123' } });
  expect(flat.optional.some(a => a.id === 'emergency')).toBe(false);
});
it('opening optional pages acknowledges suggestions without completing any required setup', () => {
  const setup = homeSetupActions({ ...state, hasPaymentMethod: false, notificationsConfigured: false, progress: { optionalViewed: false, opened: { emergency: true, child: true, notifications: true, payment: true, protection: true } } });
  expect(setup.optional).toEqual([]);
  expect(setup.actions.map(a => a.id)).toEqual(['phone', 'setup']);
});
it('keeps setup for missing address, history or required consent, including withdrawn grants', () => {
  for (const patch of [
    { profile: { ...completeProfile, address: null } },
    { profile: { ...completeProfile, medicalHistory: {} } },
    { consents: [{ consentType: 'data_processing', isGranted: true }] },
    { consents: [{ consentType: 'data_processing', isGranted: true }, { consentType: 'clinical_records', isGranted: false }] },
  ]) {
    expect(homeSetupActions({ ...state, profile: completeProfile, consents: completeConsents, ...patch }).actions.some(a => a.id === 'setup')).toBe(true);
  }
});
it('does not turn unknown profile data into unfinished setup or offer a child already linked', () => {
  const setup = homeSetupActions({ ...state, profile: undefined, consents: undefined, hasChildren: true });
  expect(setup.actions.map(a => a.id)).toEqual(['phone']);
  expect(setup.optional.some(a => a.id === 'child')).toBe(false);
  expect(homeSetupActions({ ...state, user: null }).actions).toEqual([]);
});
