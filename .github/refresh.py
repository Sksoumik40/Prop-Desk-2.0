"""Refresh only exact, size-specific rows from official plan tables."""
import re,html,urllib.request,json,datetime,os,sys
data={}
def get(url):
    req=urllib.request.Request(url,headers={'User-Agent':'Mozilla/5.0 (compatible; PropDesk/1.0)'})
    raw=urllib.request.urlopen(req,timeout=18).read().decode()
    return ' '.join(html.unescape(re.sub('<[^>]*>',' ',re.sub(r'<(script|style).*?</\1>','',raw,flags=re.S))).split())
def put(f,p,size,t,d,c=None):
    t,d=[int(str(x).replace(',','')) for x in [t,d]]
    if 100<=t<=int(size)*200 and 100<=d<=int(size)*200:
        data[f+'|'+p+'|'+str(size)+'K']=[t,d,int(c) if c else None]
def read(key,s):
    if key=='maxx':
        pre=s.split('LucidMaxx Pre Live (Step 2)')
        for a,t,c,d in re.findall(r'\$(25|50|100|150),000 \$([\d,]+) (\d+)% \$([\d,]+)',pre[0]):
            put('Lucid Trading','LucidMaxx',a,t,d,c)
        if len(pre)>1:
            for a,t,d in re.findall(r'\$(25|50|100|150),000 \$([\d,]+) \$([\d,]+)',pre[1][:290]):put('Lucid Trading','Pre Live',a,t,d)
    elif key=='daily':
        for a,t,d,c in re.findall(r'\$(25|50|100|150),000 \$([\d,]+) \$([\d,]+) (\d+)%',s):put('Lucid Trading','LucidDaily',a,t,d,c)
    elif key=='rapid':
        a,b,c,d=re.search(r'Rule \$25K \$50K Profit Target \$([\d,]+) \$([\d,]+) Max Loss \(EOD\) \$([\d,]+) \$([\d,]+)',s).groups()
        put('MyFundedFutures','Rapid EOD',25,a,c);put('MyFundedFutures','Rapid EOD',50,b,d)
    elif key=='select':
        for a,t,d in re.findall(r'(25|50|100|150)K Account Evaluation Profit Target: \$([\d,]+) Maximum Drawdown: \$([\d,]+)',s):put('Tradeify','Select',a,t,d)
    elif key=='ftmo':
        targets=re.findall(r'Profit Target \$([\d,]+) To complete',s)
        dd=re.findall(r'Max Drawdown EOD Trailing \$([\d,]+)',s)
        for i,a in enumerate([50,100,150]):
            if len(targets)>=3 and len(dd)>=3 and f'Initial Simulated Capital = ${a},000' in s:put('FTMO Futures','Growth',a,targets[i],dd[i])
    elif key=='top':
        for a,t,d in re.findall(r'\$(50|100|150)K Buying Power [^$]{0,180}\$[^/]{1,35}/month .{0,350}?Profit Target[^$]{0,180}\$([\d,]+) .{0,250}?Max Loss Limit \(One Rule\)[^$]{0,210}\$([\d,]+)',s):put('Topstep','Trading Combine',a,t,d)
sources={'top':'https://www.topstep.com/topstep-prop','ftmo':'https://ftmo.com/en/futures/trading-objectives-and-rules/','rapid':'https://myfundedfutures.com/plans/rapid-eod','daily':'https://support.lucidtrading.com/en/articles/15996664-luciddaily-evaluation','maxx':'https://support.lucidtrading.com/en/articles/17327076-new-lucidmaxx-program','select':'https://help.tradeify.co/en/articles/12853921-select-evaluation-accounts'}
try:
    raw=urllib.request.urlopen('https://takeprofittraderhelp.zendesk.com/api/v2/help_center/en-us/articles/15170265979165.json',timeout=15)
    article=json.load(raw)['article']['body']
    table=' '.join(html.unescape(re.sub('<[^>]*>',' ',article)).split()).split('Legacy Accounts')[0]
    for size,target,dd in re.findall(r'\$(25|50|150)K \d+ contracts? \$([\d,]+) \$([\d,]+)',table,re.I):
        for plan in ('Classic','Intraday','EOD'):put('Take Profit Trader',plan,size,target,dd,50)
except Exception as err:print('No refresh TPT',type(err).__name__)
for k,url in sources.items():
    try:
        n=len(data);read(k,get(url));print(k,len(data)-n)
    except Exception as err: print('No refresh',k,type(err).__name__)
if not data:sys.exit('No validated rows')
json.dump({'date':str(datetime.date.today()),'rows':data},open('limits.json','w'),indent=2)
