// Offline visual verification: native screens/modules, synthetic network and storage only.
const memory = new Map();
const storage = require('expo-secure-store');
storage.getItemAsync = async key => memory.get(key) ?? null;
storage.setItemAsync = async (key, value) => { memory.set(key, value); };
storage.deleteItemAsync = async key => { memory.delete(key); };
const originalFetch = global.fetch;
const user = { id: 'home-redesign-existing', sub: 'home-redesign-existing', profileId: 'signup-review-profile', role: 'patient', email: 'preview@example.test', firstName: 'Alex', lastName: 'Morgan', emailVerified: true, phoneVerified: true, isMfaEnabled: false, mfaEnabled: false };
const session = () => ({ accessToken: 'offline-visual-session', refreshToken: 'offline-refresh', user: { ...user } });
global.fetch = async (input, init) => {
 const url = String(input);
 let parsedUrl;
 try { parsedUrl = new URL(url); } catch { return originalFetch(input, init); }
 if (parsedUrl.origin !== 'https://example.test') return originalFetch(input, init);
 const path = parsedUrl.pathname;
 const data = typeof init?.body === 'string' ? JSON.parse(init.body) : {};
 let status = 200, body = {};
 if (path === '/api/payments/methods') body = [];
 if (path === '/api/notifications/preferences') body = {pushEnabled:true,emailEnabled:true,smsEnabled:false,appointmentReminders:true,appointmentConfirmations:true,marketingUpdates:false};
 if (path === '/api/booking/appointments') body = [{id:'preview-appointment',patientId:user.id,serviceId:'preview-checkup',status:'confirmed',channel:'clinic',startTimeUtc:'2026-12-04T10:30:00Z',endTimeUtc:'2026-12-04T11:00:00Z',service:{name:'Dental check-up',durationMinutes:30},clinic:{name:'Example clinic',address:'1 Example Street'},clinician:{fullName:'Example clinician',photoUrl:null},dependant:null}];
 if (path === '/api/van/requests/mine/active') body = null;
 if (path === '/api/services') body = [
 {id:'preview-checkup',name:'Dental check-up',category:'checkup',description:'Synthetic review service',durationMinutes:30,pricePence:5000,depositPence:1000,supportedChannels:['clinic','van'],prepInstructions:[],requiresPriorConsult:false,isActive:true},
 {id:'preview-hygiene',name:'Hygiene appointment',category:'hygiene',description:'Synthetic review service',durationMinutes:40,pricePence:8000,depositPence:1000,supportedChannels:['clinic','van'],prepInstructions:[],requiresPriorConsult:false,isActive:true},
 {id:'preview-video',name:'Video consultation',category:'checkup',description:'Synthetic review service',durationMinutes:20,pricePence:2500,depositPence:500,supportedChannels:['video'],prepInstructions:[],requiresPriorConsult:false,isActive:true}];
 if (path === '/api/rewards') body = {pointsBalance:120};
 if (path === '/api/services/clinics' || path === '/api/messages') body = [];
 if (path === '/api/auth/check-email') body = { exists: data.email === 'patient@example.test' };
 if (path === '/api/auth/register') { Object.assign(user, { email: data.email, firstName: data.firstName, lastName: data.lastName }); body = { ...session(), verificationEmail: 'sent' }; status = 201; }
 if (path === '/api/auth/verify-email/confirm') {
  if (data.code !== '246810') { status = 400; body = { error: 'Invalid or expired verification code' }; }
  else { user.emailVerified = true; body = { verified: true }; }
 }
 if (path === '/api/auth/login' || path === '/api/auth/refresh') body = session();
 if (path === '/api/auth/otp/request') body = { success: true };
 if (path === '/api/auth/otp/verify') body = session();
 if (path === '/api/auth/me') body = user;
 if (path === '/api/patients/dependants') body = [];
 if (path === '/api/consents/current') body = [{consentType:'data_processing',isGranted:true},{consentType:'clinical_records',isGranted:true}];
 if (path.includes('/profile')) body = { ...user, dob:'1990-01-01', address:{line1:'1 Example Street',postcode:'SW1A 1AA'},medicalHistory:{hasAllergies:false},consents:{data_processing:true,clinical_records:true}, ...data };
 return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
};
const asyncStorage=require('@react-native-async-storage/async-storage').default;
const originalGet=asyncStorage.getItem.bind(asyncStorage);
asyncStorage.getItem=async key=>key==='pav-home-action-progress-v1'?JSON.stringify({state:{accounts:{[user.id]:{optionalViewed:true,opened:{emergency:true,notifications:true,child:true,payment:true,protection:true}}}},version:0}):originalGet(key);
const reviewUser={...user,emailVerified:true};
require('../src/features/auth/auth-store').useAuthStore.getState().setAuth('offline-visual-session',reviewUser);
require('expo-router');
require('expo-router/build/link/linking').getInitialURL=()=> 'pavdental://home';
require('../index.ts');
