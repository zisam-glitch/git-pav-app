"""Write the ignored .expo/records-review-entry.cjs for one synthetic Records state.

Run from pavdental/: python3 docs/design-process/native-review/prepare-records.py STATE
Simulator-only review fixture; never imported by production startup.
"""
from pathlib import Path
import json, os, sys

STATES = ['populated', 'new', 'loading', 'error', 'cached-error', 'healthy']
state = sys.argv[1] if len(sys.argv) > 1 else ''
route_path = sys.argv[2] if len(sys.argv) > 2 else 'records'  # e.g. records/odontogram
assert state in STATES, f'State must be one of {STATES}'
app = Path(__file__).resolve().parents[3]
base = (Path(__file__).parent / 'home-entry.template.cjs').read_text().replace('pavdental://home', 'pavdental://' + route_path)

def tooth(n, notes=None, **surfaces):
    quadrant = 'UR' if n <= 8 else 'UL' if n <= 16 else 'LL' if n <= 24 else 'LR'
    return {'id': f'example-tooth-{n}', 'patientId': 'home-redesign-existing', 'toothNumber': n, 'quadrant': quadrant, 'notes': notes,
            'surfaces': {'mesial': 'healthy', 'distal': 'healthy', 'occlusal': 'healthy', 'buccal': 'healthy', 'lingual': 'healthy', **surfaces},
            'updatedAt': '2026-11-20T10:30:00Z'}

# 28 charted teeth: third molars (Universal 1, 16, 17, 32) are not recorded.
teeth = [tooth(n) for n in range(2, 16)] + [tooth(n) for n in range(18, 32)]
if state != 'healthy':
    byNumber = {t['toothNumber']: i for i, t in enumerate(teeth)}
    teeth[byNumber[3]] = tooth(3, 'Synthetic review note: small cavity to review at the next check-up.', occlusal='decay')
    teeth[byNumber[14]] = tooth(14, occlusal='filling')
    teeth[byNumber[19]] = tooth(19, mesial='decay')
    teeth[byNumber[30]] = tooth(30, occlusal='crown', mesial='crown', distal='crown', buccal='crown', lingual='crown')
from datetime import datetime
from zoneinfo import ZoneInfo
WEEK = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
today = WEEK[datetime.now(ZoneInfo('Europe/London')).weekday()]
# Earlier days this week are partly logged; today's sessions are left open so the log button shows.
pattern = [(True, True), (True, False), (True, True), (False, True), (True, True), (True, False), (False, False)]
weekly = []
for i, d in enumerate(WEEK):
    am, pm = pattern[i] if WEEK.index(d) < WEEK.index(today) else (False, False)
    weekly.append({'day': d, 'am': am, 'pm': pm, 'durationSec': 120 * (am + pm)})
insights = {'recallDaysRemaining': 84, 'weeklyBrushing': weekly, 'plaqueIndexPercent': 18, 'bleedingPercent': 6,
            'practitionerAdvice': 'Synthetic review advice: floss the lower molars once a day.'}
profile = {'id': 'home-redesign-existing', 'firstName': 'Alex', 'lastName': 'Morgan', 'email': 'preview@example.test', 'phone': '+44 7700 900123',
           'dob': '1990-01-01', 'gender': 'prefer_not_to_say',
           'address': {'line1': '1 Example Street', 'line2': None, 'city': 'London', 'postcode': 'SW1A 1AA'},
           'emergencyContact': {'name': 'Sam Example', 'phone': '+44 7700 900456', 'relationship': None, 'alternativePhone': None},
           'medicalHistory': {'hasAllergies': True, 'allergies': ['Latex'], 'allergyDetails': '', 'isTakingMedications': False, 'medications': [],
                              'medicationDetails': '', 'conditions': [], 'gpSurgery': 'Example Medical Practice', 'gpDoctorName': '', 'gpPhone': '', 'notes': ''}}
# The backend's PUT schema is strict: unknown keys are a 400 (backend/src/schemas/patients.ts).
# Pass BEFORE_FIELDS=1 to model the backend before it stored relationship and alternative phone, or said which session is current.
profile_keys = ['firstName', 'lastName', 'dob', 'gender', 'addressLine1', 'addressLine2', 'city', 'postcode', 'phone', 'phoneOtp',
                'emergencyContactName', 'emergencyContactPhone', 'emergencyContactRelationship', 'emergencyContactAlternativePhone', 'medicalHistory']
if os.environ.get('BEFORE_FIELDS'):
    profile_keys = [k for k in profile_keys if k not in ('emergencyContactRelationship', 'emergencyContactAlternativePhone')]
# Three signed-in devices. This one is the second, so "the newest is this device" would be wrong.
sessions = [
    {'id': 's1', 'deviceInfo': 'Pav Dental on iPad', 'createdAt': '2026-12-01T18:20:00Z', 'expiresAt': '2026-12-31T18:20:00Z', 'isCurrent': False},
    {'id': 's2', 'deviceInfo': 'Pav Dental on iPhone 17 Pro', 'createdAt': '2026-11-28T09:05:00Z', 'expiresAt': '2026-12-28T09:05:00Z', 'isCurrent': True},
    {'id': 's3', 'deviceInfo': 'Safari on Mac', 'createdAt': '2026-11-02T14:40:00Z', 'expiresAt': '2026-12-02T14:40:00Z', 'isCurrent': False},
]
if os.environ.get('BEFORE_FIELDS'):
    sessions = [{k: v for k, v in x.items() if k != 'isCurrent'} for x in sessions]  # the server before it said which one is current
consents = [{'consentType': 'data_processing', 'isGranted': True, 'version': 3, 'grantedAt': '2026-10-01T10:00:00Z'},
            {'consentType': 'clinical_records', 'isGranted': True, 'version': 2, 'grantedAt': '2026-10-01T10:00:00Z'},
            {'consentType': 'marketing', 'isGranted': False, 'version': 1, 'grantedAt': '2026-10-01T10:00:00Z'}]
consent_history = [{'id': 'h1', 'consentType': 'data_processing', 'version': 3, 'grantedAt': '2026-10-01T10:00:00Z', 'withdrawnAt': None},
                   {'id': 'h2', 'consentType': 'marketing', 'version': 1, 'grantedAt': '2026-09-12T08:30:00Z', 'withdrawnAt': '2026-10-01T10:00:00Z'}]
payment_methods = [{'id': 'pm1', 'brand': 'visa', 'last4': '4242', 'expMonth': 4, 'expYear': 2028, 'isDefault': True},
                   {'id': 'pm2', 'brand': 'mastercard', 'last4': '4444', 'expMonth': 11, 'expYear': 2027, 'isDefault': False}]
dependants = [{'id': 'd1', 'firstName': 'Leo', 'lastName': 'Example', 'dob': '2018-06-15', 'relationship': 'Son', 'consentSigned': True}]
referrals = {'code': 'EXAMPLE26', 'voucherPence': 2500, 'minVisitPence': 15000, 'friendsJoined': 1,
             'vouchers': [{'voucherCode': 'V-EX-0001', 'amountPence': 2500, 'issuedAt': '2026-11-20T10:00:00Z', 'usedAt': None}]}
def appt(id, status, channel, start, **extra):
    base = {'id': id, 'patientId': 'home-redesign-existing', 'serviceId': 'preview-checkup', 'status': status, 'channel': channel,
            'startTimeUtc': start, 'endTimeUtc': start.replace(':00:00Z', ':30:00Z') if False else start[:14] + '30:00Z',
            'service': {'name': 'Dental check-up', 'durationMinutes': 30},
            'clinic': {'name': 'Example clinic', 'address': '1 Example Street', 'postcode': 'SW1A 1AA'} if channel != 'video' else None,
            'clinicId': 'clinic-1' if channel != 'video' else None, 'clinicianId': 'clin-1',
            'clinician': {'fullName': 'Dr Example', 'photoUrl': None}, 'dependant': None,
            'totalPricePence': 6500, 'depositPaidPence': 2000, 'accessDetails': None, 'triageData': None}
    base.update(extra)
    return base
# Dates are relative to the 2 Dec 2026 review day: "far" is over 48 hours away (can be moved), "soon" is not.
appointments = {
    'far': appt('far', 'confirmed', 'clinic', '2026-12-10T10:00:00Z'),
    'soon': appt('soon', 'confirmed', 'clinic', '2026-12-03T10:00:00Z'),
    'video': appt('video', 'confirmed', 'video', '2026-12-10T14:00:00Z'),
    'cancelled': appt('cancelled', 'cancelled', 'clinic', '2026-12-10T10:00:00Z'),
}
clinics = [{'id': 'clinic-1', 'name': 'Example clinic', 'address': '1 Example Street', 'postcode': 'SW1A 1AA', 'operatingHours': 'Mon-Fri 09:00-17:30'},
           {'id': 'clinic-2', 'name': 'Example clinic North', 'address': '2 Example Road', 'postcode': 'M1 1AE', 'operatingHours': 'Mon-Sat 08:30-18:00'}]
clinicians = [
    {'id': 'clin-1', 'fullName': 'Dr Example', 'roleTitle': 'Principal dentist', 'gdcNumber': '000001', 'photoUrl': None,
     'bio': 'Synthetic review profile. Has an interest in preventive care and anxious patients.', 'specialisms': ['Preventive care', 'Anxious patients']},
    {'id': 'clin-2', 'fullName': 'Dr Sample', 'roleTitle': 'Dentist', 'gdcNumber': '000002', 'photoUrl': None, 'bio': '', 'specialisms': []},
    {'id': 'clin-3', 'fullName': 'Sam Hygienist', 'roleTitle': 'Dental hygienist', 'gdcNumber': '000003', 'photoUrl': None,
     'bio': 'Synthetic review profile.', 'specialisms': ['Gum health']},
]
# DRAFT=1 starts with a treatment and practice already chosen, as the later booking steps expect.
draft_js = ""
if os.environ.get('DRAFT'):
    draft_js = ("const bs=require('../src/features/booking/booking-store').useBookingStore;"
                "const DRAFT={channel:'clinic',service:{id:'preview-checkup',name:'Dental check-up',category:'checkup',description:'',durationMinutes:30,pricePence:5000,depositPence:1000,supportedChannels:['clinic','van'],prepInstructions:[],requiresPriorConsult:false,isActive:true},"
                "clinic:" + json.dumps(clinics[0]) + ",clinician:null," + ("slot:{id:'slot-1',clinicianId:'clin-1',startTimeUtc:'2026-12-10T10:00:00Z',endTimeUtc:'2026-12-10T10:30:00Z',displayTime:'10:00',dateFormatted:'Thu 10 Dec',channel:'clinic',isAvailable:true},holdExpiresAt:Date.now()+9*60*1000," if os.environ.get('DRAFT') == 'summary' else "") + "};"
                "const applyDraft=()=>bs.setState(DRAFT);bs.persist.onFinishHydration(applyDraft);if(bs.persist.hasHydrated())applyDraft();\n")
if state == 'new':
    teeth = []
    insights = {'recallDaysRemaining': None, 'weeklyBrushing': [{'day': d, 'am': False, 'pm': False, 'durationSec': 0} for d in WEEK],
                'plaqueIndexPercent': None, 'bleedingPercent': None, 'practitionerAdvice': None}

clinician = {'fullName': 'Dr Example', 'roleTitle': 'Dentist', 'gdcNumber': '00000'}
plans = [
    {'id': 'example-plan-1', 'title': 'Restorative treatment', 'status': 'proposed', 'createdAt': '2026-11-20T10:30:00Z',
     'clinician': clinician, 'totalCostPence': 31500, 'items': [
        {'id': 'i1', 'code': 'F2', 'description': 'White filling', 'toothNumber': 3, 'costPence': 12500},
        {'id': 'i2', 'code': 'F2', 'description': 'White filling', 'toothNumber': 19, 'costPence': 12500},
        {'id': 'i3', 'code': 'SC', 'description': 'Scale and polish', 'costPence': 6500}]},
    {'id': 'example-plan-2', 'title': 'Crown review', 'status': 'accepted', 'createdAt': '2026-09-02T10:30:00Z',
     'patientSignedAt': '2026-09-03T09:00:00Z', 'clinician': clinician, 'totalCostPence': 0, 'items': [
        {'id': 'i4', 'code': 'RV', 'description': 'Crown check', 'toothNumber': 30, 'costPence': 0}]},
]
rxs = [
    {'id': 'example-rx-1', 'drugName': 'Amoxicillin', 'strength': '500 mg', 'form': 'Capsules', 'dosageInstructions': 'One capsule three times a day',
     'durationDays': 7, 'createdAt': '2026-11-28T10:30:00Z', 'status': 'active', 'dispensingPharmacy': 'Example Pharmacy, 1 Example Street',
     'clinician': clinician, 'refillsRemaining': 0, 'reference': 'RX-EXAMPLE-001', 'hasPdf': True,
     'notes': 'Synthetic review note: finish the whole course.'},
    {'id': 'example-rx-2', 'drugName': 'Chlorhexidine mouthwash', 'strength': '0.2%', 'form': 'Mouthwash', 'dosageInstructions': 'Rinse 10 ml twice a day',
     'durationDays': 14, 'createdAt': '2026-11-25T10:30:00Z', 'status': 'active', 'clinician': clinician, 'refillsRemaining': 1, 'hasPdf': False},
    {'id': 'example-rx-3', 'drugName': 'Ibuprofen', 'strength': '400 mg', 'form': 'Tablets', 'dosageInstructions': 'One tablet up to three times a day with food',
     'durationDays': 3, 'createdAt': '2026-09-02T10:30:00Z', 'status': 'completed', 'clinician': clinician, 'refillsRemaining': 0, 'hasPdf': True},
]
docs = [
    {'id': 'example-doc-1', 'docType': 'xray', 'title': 'Bitewing X-rays', 'fileSizeBytes': 482000, 'createdAt': '2026-11-20T10:30:00Z',
     'downloadUrl': 'https://example.test/documents/1', 'expiresAt': '2099-01-01T00:00:00Z'},
    {'id': 'example-doc-2', 'docType': 'invoice', 'title': 'Invoice for check-up', 'fileSizeBytes': '91000', 'createdAt': '2026-11-20T11:00:00Z',
     'downloadUrl': 'https://example.test/documents/2', 'expiresAt': '2099-01-01T00:00:00Z'},
    {'id': 'example-doc-3', 'docType': 'letter', 'title': 'Referral letter', 'createdAt': '2026-09-02T10:30:00Z', 'downloadUrl': ''},
]
threads = [
    {'id': 'example-thread-1', 'subject': 'Sensitivity after your filling', 'clinicianName': 'Dr Example', 'clinicianRole': 'Dentist',
     'preview': 'Some sensitivity for a few days is common. Let us know if it gets worse.', 'sentAtIso': '2026-11-30T15:20:00Z', 'isRead': False, 'hasAttachment': False},
    {'id': 'example-thread-2', 'subject': 'Your appointment on 4 December', 'from': 'Pav Dental care team',
     'preview': 'Please arrive ten minutes early so we can check your details.', 'sentAtIso': '2026-11-27T09:05:00Z', 'isRead': True, 'hasAttachment': False},
    {'id': 'example-thread-3', 'subject': 'Photo of the swelling', 'clinicianName': 'Dr Example', 'clinicianRole': 'Dentist',
     'preview': 'Thanks for the photo. It looks like it is settling.', 'sentAtIso': '2026-11-12T11:40:00Z', 'isRead': True, 'hasAttachment': True},
]
thread_page = {'id': 'example-thread-1', 'subject': 'Sensitivity after your filling', 'isRead': False, 'hasMore': False, 'nextBefore': None, 'messages': [
    {'id': 'm1', 'senderRole': 'patient', 'senderName': 'Alex Morgan', 'body': 'My new filling feels sensitive when I drink something cold. Is that normal?', 'sentAtIso': '2026-11-30T14:02:00Z'},
    {'id': 'm2', 'senderRole': 'clinician', 'senderName': 'Dr Example', 'body': 'Some sensitivity for a few days is common. Let us know if it gets worse.', 'sentAtIso': '2026-11-30T15:20:00Z'},
]}
if state == 'new':
    plans = []
    rxs = []
    docs = []
    threads = []
route = ("if (path === '/api/services/clinics') body = " + json.dumps(clinics) + ";\n"
         " if (path === '/api/services/clinicians') body = " + json.dumps(clinicians) + ";\n"
         " const apptMatch = path.match(/^\\/api\\/booking\\/appointments\\/([^/]+)$/); const appts = " + json.dumps(appointments) + ";\n"
         " if (apptMatch && (init?.method||'GET')==='GET') { if (appts[apptMatch[1]]) body = appts[apptMatch[1]]; else { status = 404; body = {error: 'Not found'}; } }\n"
         " if (path === '/api/booking/slots') { const d = parsedUrl.searchParams.get('date') || '2026-12-10'; body = ['09:00','09:30','10:30','11:00','14:00','15:30'].map((t, i) => ({id: 'slot-' + i, startTimeUtc: d + 'T' + t + ':00Z', endTimeUtc: d + 'T' + t + ':00Z', available: i !== 2})); }\n"
         " if (path === '/api/payments/methods') body = " + json.dumps(payment_methods) + ";\n"
         " if (path === '/api/patients/dependants') body = " + json.dumps(dependants) + ";\n"
         " if (path === '/api/referrals') body = " + json.dumps(referrals) + ";\n"
         " if (path === '/api/auth/sessions') body = " + json.dumps(sessions) + ";\n"
         " if (path === '/api/consents/current') body = " + json.dumps(consents) + ";\n"
         " if (path.startsWith('/api/consents/history')) body = " + json.dumps(consent_history) + ";\n"
         " if (/^\\/api\\/patients\\/[^/]+\\/profile$/.test(path)) { const bad = Object.keys(data).filter(k => !" + json.dumps(profile_keys) + ".includes(k));"
         " body = bad.length ? {error:'Invalid request body'} : " + json.dumps(profile) + "; if (bad.length) status = 400; }\n"
         "if (path === '/api/messages') body = " + json.dumps(threads) + ";\n"
         " if (/^\\/api\\/messages\\/[^/]+$/.test(path) && path !== '/api/messages/meta') body = " + json.dumps(thread_page) + ";\n"
         " if (/^\\/api\\/patients\\/[^/]+\\/documents$/.test(path)) body = " + json.dumps(docs) + ";\n"
         " if (/^\\/api\\/prescriptions\\/patient\\/[^/]+$/.test(path)) body = " + json.dumps(rxs) + ";\n"
         " if (/^\\/api\\/patients\\/[^/]+\\/plans$/.test(path)) body = " + json.dumps(plans) + ";\n"
         " if (/^\\/api\\/patients\\/[^/]+\\/odontogram$/.test(path)) body = " + json.dumps(teeth) + ";\n"
         " if (path === '/api/rewards/insights') body = " + json.dumps(insights) + ";\n")
if state == 'loading':
    route = ("if (/^\\/api\\/patients\\/[^/]+\\/(odontogram|plans|documents|profile)$/.test(path) || /^\\/api\\/prescriptions\\/patient\\//.test(path) || path.startsWith('/api/messages') || path === '/api/services/clinics' || path === '/api/services/clinicians' || path === '/api/auth/sessions' || path.startsWith('/api/booking/appointments/') || path === '/api/booking/slots' || path === '/api/payments/methods' || path === '/api/patients/dependants' || path === '/api/referrals' || path === '/api/notifications/preferences' || path.startsWith('/api/consents/') || path === '/api/rewards/insights') return new Promise(()=>{});\n")
if state == 'error':
    route = ("if (/^\\/api\\/patients\\/[^/]+\\/(odontogram|plans|documents|profile)$/.test(path) || /^\\/api\\/prescriptions\\/patient\\//.test(path) || path.startsWith('/api/messages') || path.startsWith('/api/booking/appointments/') || path === '/api/booking/slots' || path === '/api/auth/sessions' || path === '/api/payments/methods' || path === '/api/patients/dependants' || path === '/api/referrals' || path === '/api/notifications/preferences' || path.startsWith('/api/consents/') || path === '/api/rewards/insights') {status=503;body={error:'Synthetic review failure'};}\n")
if state == 'cached-error':
    route = ("if (/^\\/api\\/patients\\/[^/]+\\/odontogram$/.test(path) || path === '/api/rewards/insights') {recordRequests++;"
             "if(recordRequests>2){status=503;body={error:'Synthetic review failure'};}"
             "else body = path === '/api/rewards/insights' ? " + json.dumps(insights) + " : " + json.dumps(teeth) + ";}\n")
    base = 'let recordRequests=0;\n' + base
    base += "\nsetTimeout(()=>{const q=require('../src/lib/query-client').queryClient;q.invalidateQueries();},6000);\n"
base = base.replace("if (path.includes('/profile')) body =", "if (path.includes('/profile') && !/^\\/api\\/patients\\/[^/]+\\/profile$/.test(path)) body =")
base = base.replace("if (path === '/api/payments/methods') body = [];", "if (false) body = [];")
base = base.replace("if (path === '/api/patients/dependants') body = [];", "if (false) body = [];")
rewards = {'pointsBalance': 120, 'pointsPerCompletedVisit': 50,
           'vouchers': [{'id': 'v1', 'voucherCode': 'V-EX-0001', 'rewardTitle': 'Deposit voucher', 'discountPence': 500}],
           'catalog': [{'id': 'r1', 'title': '£5 off a deposit', 'category': 'Voucher', 'pointsCost': 100, 'discountPence': 500, 'description': 'Synthetic review reward: money off your next deposit.'},
                       {'id': 'r2', 'title': '£15 off a deposit', 'category': 'Voucher', 'pointsCost': 250, 'discountPence': 1500, 'description': 'Synthetic review reward: money off your next deposit.'}]}
notifications = [{'id': 'n1', 'type': 'push', 'title': 'Appointment reminder', 'body': 'Your check-up is tomorrow at 10:00.', 'sentAt': '2026-12-02T10:00:00Z', 'data': {'type': 'appointment', 'appointmentId': 'far'}},
                 {'id': 'n2', 'type': 'push', 'title': 'New message', 'body': 'Dr Example replied to your message.', 'sentAt': '2026-11-30T15:20:00Z', 'data': {}}]
if state == 'new':
    notifications = []
base = base.replace("if (path === '/api/rewards') body = {pointsBalance:120};", "if (path === '/api/notifications/history') body = (parsedUrl.searchParams.get('offset') || '0') === '0' ? " + json.dumps(notifications) + " : [];\n if (path === '/api/rewards') body = " + json.dumps(rewards) + ";")
base = base.replace("if (path === '/api/consents/current') body = [{consentType:", "if (false) body = [{consentType:")
base = base.replace("if (path === '/api/services/clinics' || path === '/api/messages') body = [];", "if (false) body = [];")
marker = " if (path === '/api/notifications/history') body"
assert marker in base
base = base.replace(marker, ' ' + route + marker, 1)
if draft_js:
    base = base.replace("require('../index.ts');", draft_js + "require('../index.ts');")
(app / '.expo').mkdir(exist_ok=True)
(app / '.expo/records-review-entry.cjs').write_text(base)
print('Records native fixture:', state)
