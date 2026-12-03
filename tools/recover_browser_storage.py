"""Read only BTNT application keys; never inspect cookies or password stores."""
from pathlib import Path
import sys,types,json,re,datetime
root=Path(__file__).resolve().parents[1]
vendor=root/'.recovery-tools'
sys.path.insert(0,str(vendor))
# Import only the localStorage reader, without unrelated HTTP-cache codecs.
package=types.ModuleType('ccl_chromium_reader');package.__path__=[str(vendor/'ccl_chromium_reader')]
sys.modules['ccl_chromium_reader']=package
from ccl_chromium_reader import ccl_chromium_localstorage
folder=root/'backups'/('browser-recovery-'+datetime.datetime.now(datetime.timezone.utc).strftime('%Y%m%dT%H%M%SZ'))
folder.mkdir(parents=True,exist_ok=False)
base=Path.home()/'AppData/Local/Google/Chrome/User Data'
summary=[]
for name in ['Default','Profile 1']:
    source=base/name/'Local Storage/leveldb'
    if not source.is_dir():continue
    records=[]
    with ccl_chromium_localstorage.LocalStoreDb(source) as db:
        for r in db.iter_records_for_script_key(
            lambda host:host.startswith('file://') or bool(re.match(r'https?://(?:127\.0\.0\.1|localhost)(?::\d+)?(?:$|/)',host)),
            lambda key:key.startswith('beton_') and not re.search('auth|password|token|session|permission|server_url',key,re.I),
            include_deletions=True,raise_on_no_result=False):
            records.append({'origin':r.storage_key,'key':r.script_key,'value':r.value,'sequence':r.leveldb_seq_number,'live':r.is_live})
    latest={}
    for r in sorted(records,key=lambda x:x['sequence']):latest[(r['origin'],r['key'])]=r
    (folder/(name.replace(' ','-')+'.json')).write_text(json.dumps({'profile':name,'records':records},ensure_ascii=False),encoding='utf-8')
    groups={}
    for r in latest.values():
        if not r['live'] or r['value'] is None:continue
        entry=groups.setdefault(r['origin'],{})
        try:
            value=json.loads(r['value']);entry[r['key']]=len(value) if isinstance(value,list) else {k:len(v) for k,v in value.items() if isinstance(v,list)} if isinstance(value,dict) else type(value).__name__
        except Exception:entry[r['key']]='text'
    summary.append({'profile':name,'savedRecords':len(records),'latestGroups':groups})
print(json.dumps({'folder':str(folder),'summary':summary},ensure_ascii=True))
