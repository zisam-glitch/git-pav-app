# Mobile App Store Listing & Metadata Specification (RB-10)

**App Name:** Pav Dental — Mobile & Clinic Care  
**Bundle ID (iOS):** `com.pavdental.app`  
**Package Name (Android):** `com.zisam.pavdental` (updates the existing Play listing; can never change)  
**Target Category:** Medical  
**Age Rating:** 17+ (Medical / Treatment Information)  
**Primary Language:** English (UK)

---

## 1. Store Copy & Descriptions

### Short Description (Google Play — max 80 chars)
Private dental care at our clinics, mobile dental vans, or via video consults.

### Subtitle (Apple App Store — max 30 chars)
Dental Care & Mobile Vans

### Full Description (Apple App Store & Google Play)
Welcome to Pav Dental — private oral healthcare across the UK with in-clinic appointments, mobile dental van visits to your home or workplace, and tele-dentistry video consultations.

Whether you need a routine dental examination, emergency triage advice, hygiene appointments, or ongoing dental treatment, Pav Dental connects you with General Dental Council (GDC) registered dentists and clinical teams directly from your smartphone.

KEY FEATURES:
• Comprehensive Booking: Choose from in-person clinic appointments, mobile dental van visits, or tele-dentistry video consultations.
• Digital Odontogram: View your interactive 32-tooth dental records and charted conditions recorded by your clinician.
• Treatment Estimates & Clear Pricing: Transparent, itemised treatment estimates. Review and acknowledge treatment plans with clear deposit and visit balance amounts.
• Secure Document Vault: Access your treatment documents, diagnostic records, and signed consents streamed via encrypted access.
• Mobile Dental Van Tracking: Track your scheduled dental van on shift with live arrival updates.
• Private Prescriptions: View private prescription references and official PDF copies issued by your dentist for dispensing at your pharmacy.
• Biometric Account Security: Protect your health and consultation records with Face ID, Touch ID, or device passcode.
• Oral Health Habits & Perks: Log your daily brushing sessions, view recall advice, and earn perk vouchers toward your dental visits.

Clinical care you can trust: All procedures and consultations are delivered exclusively by UK GDC-registered dental practitioners.

---

## 2. Required Device Permissions & User Rationale

| Platform | Permission | Rationale Displayed to User | Mandatory / Optional |
|---|---|---|---|
| iOS & Android | **Camera** (`NSCameraUsageDescription`, `CAMERA`) | "Pav Dental uses the camera for video consultations with your dentist, and so you can take photos of your teeth to send to them." | Optional |
| iOS & Android | **Photo Library** (`NSPhotoLibraryUsageDescription`; Android uses the system photo picker and asks for no photo permission) | "Pav Dental needs photo library access so you can attach dental photos and clinical documents." | Optional |
| iOS & Android | **Location (When In Use)** (`NSLocationWhenInUseUsageDescription`, `ACCESS_FINE_LOCATION`) | "Pav Dental uses your location to check whether our dental van can visit you and to fill in your postcode. If you drive a Pav Dental van, it also shares the van's position with that day's patients during your shift." | Optional |
| iOS & Android | **Location (Background / Shifts)** (`NSLocationAlwaysAndWhenInUseUsageDescription`, `ACCESS_BACKGROUND_LOCATION`) | "During a van shift, Pav Dental shares the van's position with that day's patients even when the app is in the background, so their arrival times stay accurate. It stops when you end your shift." | Optional (Operator role during active shifts only) |
| iOS & Android | **Face ID / Biometrics** (`NSFaceIDUsageDescription`, `USE_BIOMETRIC`) | "Use Face ID to unlock your Pav Dental account" | Optional (biometric app lock) |
| iOS & Android | **Push Notifications** (`POST_NOTIFICATIONS`) | "Receive timely appointment reminders, van arrival alerts, and care team messages." | Optional |
| iOS & Android | **Microphone** (`NSMicrophoneUsageDescription`, `RECORD_AUDIO`) | "Pav Dental uses the microphone so your dentist can hear you during a video consultation." | Optional (video consultations only) |

---

## 3. App Privacy Declarations & Nutrition Labels

### Apple App Store Privacy Details
1. **Health & Medical Data:**
   - *Clinical Health Records:* Odontogram chart, medical history questionnaires, prescriptions, and triage intake photos. Linked to user identity for clinical care delivery.
2. **Contact Info:**
   - *Name, Email Address, Phone Number, Postal Address:* Linked to user identity for account management, appointment confirmation, and domiciliary van dispatch.
3. **Financial Info:**
   - *Payment Details:* Handled securely by the Stripe SDK. Only payment methods (card brand, last 4 digits) and deposit transaction receipts are stored.
4. **Location Data:**
   - *Precise Location:* Collected during active van shifts for van tracking. For patients, used strictly on-device to check postcode service area.
5. **Diagnostics & Usage:**
   - *Crash logs and error diagnostics:* Handled via Sentry with strict PII scrubbing (all emails, names, postcodes, and record identifiers stripped before sending).

*Tracking Declaration:* Pav Dental **does not** track users across third-party apps or websites for targeted advertising.

---

## 4. Google Play Console forms

Drafted from the code on 27 Dec 2026. The owner must check and submit these; they are legal declarations.

### Data safety

- **Encrypted in transit:** yes (HTTPS).
- **Deletion:** yes. In the app: Profile > Delete account. On the web: `/delete-account` on the website
  (Play asks for this address; the page must be live on the public site first).

| Play data type | Collected | Why | Optional |
|---|---|---|---|
| Name, email, phone, address, date of birth | Yes | Account, appointments, van visits | Phone and address depend on the service |
| Health info | Yes | Medical history, chart, prescriptions, triage | Needed for care |
| Photos | Yes | Photos of teeth the patient chooses to send | Yes |
| Messages (in-app) | Yes | Messages with the care team | Yes |
| Precise location | Yes | Van staff on shift; patients who tap to use their location | Yes |
| Payment info | Handled by Stripe's SDK | Deposits and payments | Needed to pay |
| Purchase history | Yes | Payments and refunds | No |
| Crash logs, diagnostics | Yes | Fixing faults (Sentry, personal data scrubbed) | No |
| Device or other IDs | Yes | Push token for reminders | Yes |

Service providers acting for the practice (Stripe, Daily, Postmark, Twilio, WhatsApp code sender if used,
Sentry, Expo and Firebase for push, hosting) are not "sharing" under Play's definition if a data
processing agreement is in place. Confirm each one in `docs/compliance/dpa-tracker.md`.

### Background location declaration

- **Feature:** live van position for that day's patients while a van operator is on shift.
- **Why background:** the operator drives with the phone locked or in a navigation app.
- **Explanation in the app:** on the Dispatch screen, before Android's own request.
- **Video for review:** sign in as an operator, start a shift, show the explanation, tap Continue, allow
  "All the time", then show the patient's tracking screen moving and End shift stopping it.

### Foreground services

- **Location:** the shift location above.
- **Camera and microphone:** keeps a video consultation running when the dentist or patient switches app.

### Health apps declaration

Declare the medical features the practice actually offers. Whether triage counts as a medical device
is an open question for the owner's adviser (LG-06); answer it before submitting.

---

## 5. Test Account for App Review

- **Email:** `app-review-tester@pavdental.com`
- **Password:** [Ephemeral secure reviewer credential configured in App Store Connect / Play Console notes]
- **Role:** Patient. Give reviewers an operator account too, or they can't check background location.
- **Reviewer Notes:** Includes explanation of mobile van dispatch, video triage flow, and clinical practitioner oversight.
