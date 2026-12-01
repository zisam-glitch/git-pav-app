from pathlib import Path
import json,sys,re
from datetime import datetime,timedelta,timezone
state=sys.argv[1];assert state in ['populated','empty','past-only','loading','error','cached-error','long','many']
app=Path(__file__).resolve().parents[3]
base=(Path(__file__).parent/'home-entry.template.cjs').read_text().replace("pavdental://home","pavdental://appointments")
def visit(id,channel,start,status='confirmed',name='Dental check-up',family=None):
 return {'id':id,'patientId':'home-redesign-existing','serviceId':'preview-checkup','status':status,'channel':channel,'startTimeUtc':start,'endTimeUtc':start.replace('10:30','11:00'),'service':{'name':name,'durationMinutes':30},'clinic':{'name':'Example clinic','address':'1 Example Street'},'clinician':{'fullName':'Dr Example','photoUrl':None},'dependant':family}
rows=[visit('preview-clinic','clinic','2026-12-04T10:30:00Z'),visit('preview-video','video','2026-12-07T10:30:00Z',name='Video consultation'),visit('preview-van','van','2026-12-10T10:30:00Z',name='Hygiene appointment',family={'id':'example-child','firstName':'Jamie','lastName':'Morgan'}),visit('preview-completed','clinic','2026-11-20T10:30:00Z','completed'),visit('preview-cancelled','video','2026-12-02T10:30:00Z','cancelled',name='Video consultation'),visit('preview-missed','van','2026-11-16T10:30:00Z','no_show')]
if state=='empty':rows=[]
if state=='past-only':rows=rows[3:]
if state=='long':rows=[visit('preview-long','clinic','2026-12-04T10:30:00Z',name='Comprehensive dental examination and treatment planning consultation',family={'id':'example-child','firstName':'Alexandria-Josephine','lastName':'Morgan'})]
if state=='many':rows=[visit('preview-'+str(i),'clinic',f'2026-12-{i+1:02}T10:30:00Z',name='Dental check-up') for i in range(25)]
today=datetime.now(timezone.utc).date()
anchor=datetime(2026,11,30).date()
for row in rows:
 for key in ['startTimeUtc','endTimeUtc']:
  old=datetime.fromisoformat(row[key].replace('Z','+00:00'))
  row[key]=(datetime.combine(today,old.timetz())+timedelta(days=(old.date()-anchor).days)).isoformat().replace('+00:00','Z')
replacement="if (path === '/api/booking/appointments') body = "+json.dumps(rows)+';'
base=re.sub(r"if \(path === '/api/booking/appointments'\) body = \[.*?\];",replacement,base)
if state=='loading':base=base.replace(replacement,"if (path === '/api/booking/appointments') return new Promise(()=>{});")
if state=='error':base=base.replace(replacement,"if (path === '/api/booking/appointments') {status=503;body={error:'Synthetic review failure'};}")
if state=='cached-error':
 base='let appointmentRequests=0;\n'+base.replace(replacement,"if (path === '/api/booking/appointments') {appointmentRequests++;if(appointmentRequests>1){status=503;body={error:'Synthetic review failure'};}else body="+json.dumps(rows)+';}')
 base+="\nsetTimeout(()=>require('../src/lib/query-client').queryClient.invalidateQueries({queryKey:['my-appointments']}),6000);\n"
(app/'.expo').mkdir(exist_ok=True)
(app/'.expo/bookings-review-entry.cjs').write_text(base)
print('Bookings native fixture:',state)
