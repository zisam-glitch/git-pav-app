"""Write the ignored .expo/records-review-entry.cjs for one synthetic Records state.

Run from pavdental/: python3 docs/design-process/native-review/prepare-records.py STATE
Simulator-only review fixture; never imported by production startup.
"""
from pathlib import Path
import json, sys

STATES = ['populated', 'new', 'loading', 'error', 'cached-error', 'healthy']
state = sys.argv[1] if len(sys.argv) > 1 else ''
assert state in STATES, f'State must be one of {STATES}'
app = Path(__file__).resolve().parents[3]
base = (Path(__file__).parent / 'home-entry.template.cjs').read_text().replace('pavdental://home', 'pavdental://records')

def tooth(n, **surfaces):
    return {'id': f'example-tooth-{n}', 'patientId': 'home-redesign-existing', 'toothNumber': n, 'quadrant': 'UR',
            'surfaces': {'mesial': 'healthy', 'distal': 'healthy', 'occlusal': 'healthy', 'buccal': 'healthy', 'lingual': 'healthy', **surfaces},
            'updatedAt': '2026-11-20T10:30:00Z'}

teeth = [tooth(n) for n in range(1, 29)]
if state != 'healthy':
    teeth[2] = tooth(3, occlusal='decay')
    teeth[13] = tooth(14, occlusal='filling')
    teeth[18] = tooth(19, mesial='decay')
insights = {'recallDaysRemaining': 84, 'weeklyBrushing': [], 'practitionerAdvice': None}
if state == 'new':
    teeth, insights = [], {'recallDaysRemaining': None, 'weeklyBrushing': [], 'practitionerAdvice': None}

route = ("if (/^\\/api\\/patients\\/[^/]+\\/odontogram$/.test(path)) body = " + json.dumps(teeth) + ";\n"
         " if (path === '/api/rewards/insights') body = " + json.dumps(insights) + ";\n")
if state == 'loading':
    route = ("if (/^\\/api\\/patients\\/[^/]+\\/odontogram$/.test(path) || path === '/api/rewards/insights') return new Promise(()=>{});\n")
if state == 'error':
    route = ("if (/^\\/api\\/patients\\/[^/]+\\/odontogram$/.test(path) || path === '/api/rewards/insights') {status=503;body={error:'Synthetic review failure'};}\n")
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
