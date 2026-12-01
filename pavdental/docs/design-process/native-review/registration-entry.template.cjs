// Offline visual verification: native screens/modules, synthetic network and storage only.
const memory = new Map();
const storage = require('expo-secure-store');
storage.getItemAsync = async key => memory.get(key) ?? null;
storage.setItemAsync = async (key, value) => { memory.set(key, value); };
storage.deleteItemAsync = async key => { memory.delete(key); };
const originalFetch = global.fetch;
const user = { id: 'signup-review', sub: 'signup-review', profileId: 'signup-review-profile', role: 'patient', email: 'preview@example.test', firstName: 'Alex', lastName: 'Morgan', emailVerified: false, phoneVerified: false, isMfaEnabled: false, mfaEnabled: false };
const session = () => ({ accessToken: 'offline-visual-session', refreshToken: 'offline-refresh', user: { ...user } });
global.fetch = async (input, init) => {
 const url = String(input);
 let parsedUrl;
 try { parsedUrl = new URL(url); } catch { return originalFetch(input, init); }
 if (parsedUrl.origin !== 'https://example.test') return originalFetch(input, init);
 const path = parsedUrl.pathname;
 const data = typeof init?.body === 'string' ? JSON.parse(init.body) : {};
 let status = 200, body = {};
 if (path === '/api/services') body = [];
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
 if (path.includes('/profile')) body = { ...user, ...data };
 return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
};
require('../index.ts');
