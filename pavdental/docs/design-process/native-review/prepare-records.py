"""Write the ignored .expo/records-review-entry.cjs for one synthetic Records state.

Run from pavdental/: python3 docs/design-process/native-review/prepare-records.py STATE
Simulator-only review fixture; never imported by production startup.
"""
from pathlib import Path
import json, sys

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
if state == 'new':
    plans = []
route = ("if (/^\\/api\\/patients\\/[^/]+\\/plans$/.test(path)) body = " + json.dumps(plans) + ";\n"
         " if (/^\\/api\\/patients\\/[^/]+\\/odontogram$/.test(path)) body = " + json.dumps(teeth) + ";\n"
         " if (path === '/api/rewards/insights') body = " + json.dumps(insights) + ";\n")
if state == 'loading':
    route = ("if (/^\\/api\\/patients\\/[^/]+\\/(odontogram|plans)$/.test(path) || path === '/api/rewards/insights') return new Promise(()=>{});\n")
if state == 'error':
    route = ("if (/^\\/api\\/patients\\/[^/]+\\/(odontogram|plans)$/.test(path) || path === '/api/rewards/insights') {status=503;body={error:'Synthetic review failure'};}\n")
if state == 'cached-error':
    route = ("if (/^\\/api\\/patients\\/[^/]+\\/odontogram$/.test(path) || path === '/api/rewards/insights') {recordRequests++;"
             "if(recordRequests>2){status=503;body={error:'Synthetic review failure'};}"
             "else body = path === '/api/rewards/insights' ? " + json.dumps(insights) + " : " + json.dumps(teeth) + ";}\n")
    base = 'let recordRequests=0;\n' + base
    base += "\nsetTimeout(()=>{const q=require('../src/lib/query-client').queryClient;q.invalidateQueries();},6000);\n"
marker = " if (path === '/api/rewards') body"
assert marker in base
base = base.replace(marker, ' ' + route + marker, 1)
(app / '.expo').mkdir(exist_ok=True)
(app / '.expo/records-review-entry.cjs').write_text(base)
print('Records native fixture:', state)
