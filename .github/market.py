"""Public reference data only. Retain dated snapshots during feed outages."""
import datetime as dt
import json, math, urllib.request, pathlib

def fetch(url):
    request=urllib.request.Request(url,headers={'User-Agent':'Mozilla/5.0 (compatible; PropDesk/2.0)'})
    with urllib.request.urlopen(request,timeout=12) as response:
        return json.load(response)

path=pathlib.Path('market-data.json')
data=json.loads(path.read_text()) if path.exists() else {'events':[], 'quotes':{}}
for code in ['NQ','ES','GC']:
    try:
        url='https://query1.finance.yahoo.com/v8/finance/chart/'+code+'%3DF?interval=1d&range=5d'
        result=fetch(url)['chart']['result'][0]
        closes=[x for x in result['indicators']['quote'][0]['close'] if x is not None]
        meta=result['meta']
        last=meta['regularMarketPrice']
        prev=closes[-2]
        assert all(math.isfinite(v) and v>0 for v in [last,prev])
        data['quotes'][code]={'last':last,'prev':prev,'at':int(meta['regularMarketTime'])}
    except Exception as exc: print(code,type(exc).__name__)
try:
    events=[]
    for row in fetch('https://nfs.faireconomy.media/ff_calendar_thisweek.json'):
        if row['country']!='USD':continue
        dt.datetime.fromisoformat(row['date'])
        events.append({k:str(row.get(k) or '')[:140] for k in ['date','title','previous','forecast','impact','actual']})
    if events:data.update(events=events,updated=dt.datetime.now(dt.timezone.utc).isoformat())
except Exception as exc: print('Calendar',type(exc).__name__)
print('Markets',list(data['quotes']),'Events',len(data['events']))
path.write_text(json.dumps(data,indent=2))
