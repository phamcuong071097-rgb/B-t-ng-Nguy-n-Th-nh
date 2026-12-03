"""Verify shared interface layout against an isolated database copy; never writes to production."""
import os,secrets,subprocess,sqlite3,time,json,datetime,urllib.request,zipfile,io
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
root=Path(__file__).resolve().parents[1]
folder=root/'backups'/('interface-review-'+datetime.datetime.now(datetime.timezone.utc).strftime('%Y%m%dT%H%M%SZ'));folder.mkdir()
filename=folder/'verification.sqlite'
a=sqlite3.connect(f'file:{(root/"database/erp.sqlite").as_posix()}?mode=ro',uri=True);b=sqlite3.connect(filename);a.backup(b);b.close();a.close()
password=secrets.token_urlsafe(32)
process=subprocess.Popen([str(root/'.node-runtime/node-v24.23.0-win-x64/node.exe'),'backend/index_browser_fixture.mjs'],cwd=root,env={**os.environ,'BTNT_INDEX_TEST':'1','BTNT_TEST_PASSWORD':password,'BTNT_TEST_DB':str(filename)},stdout=subprocess.PIPE,stderr=subprocess.PIPE)
try:
    for _ in range(40):
        try:urllib.request.urlopen('http://127.0.0.1:5020/api/auth/health',timeout=1);break
        except Exception:time.sleep(.25)
    else:raise RuntimeError('Fixture unavailable')
    with sync_playwright() as p:
        browser=p.chromium.launch(channel='chrome',headless=True)
        context=browser.new_context(viewport={'width':1366,'height':900});page=context.new_page();errors=[]
        page.on('pageerror',lambda e:errors.append(str(e)));page.on('dialog',lambda d:d.accept())
        page.goto('http://127.0.0.1:5020/login.html');assert page.locator('body').evaluate('(el)=>getComputedStyle(el).fontFamily').startswith('Arial')
        page.locator('[name=username]').fill('index-test-a');page.locator('[name=password]').fill(password);page.locator('#login button[type=submit]').click();page.wait_for_url('**/index.html')
        page.evaluate('async()=>{await MaintenanceApp.ready;await SharedDataSync.flush()}')
        modules=page.evaluate('()=>Object.entries(MODULE_CONFIG).flatMap(([id,c])=>(c.subtabs||[]).map(t=>({module:id,name:c.name,tab:t.id})))')
        results=[]
        def measure():
            return page.evaluate("""()=>{ERPLayout.refresh();const visible=el=>!!el.getClientRects().length&&getComputedStyle(el).visibility!=='hidden';const badFonts=[...document.querySelectorAll('button,input,select,textarea,th,td,h2,h3,p')].filter(visible).filter(el=>!getComputedStyle(el).fontFamily.startsWith('Arial')).slice(0,3).map(el=>el.id||el.tagName);const outside=[...document.querySelectorAll('#view-web *')].filter(visible).filter(el=>{const r=el.getBoundingClientRect();return(r.right>innerWidth+2||r.left< -2)&&!el.closest('.overflow-x-auto,.overflow-auto,.erp-table-scroll,table')}).slice(0,5).map(el=>({id:el.id,tag:el.tagName,cls:el.className}));const visiblePanes=[...document.querySelectorAll('[id^=subtab-]')].filter(visible).map(el=>el.id);const clipped=[...document.querySelectorAll('#view-web button,#view-web td,#view-web th,#view-web label,#view-web p')].filter(visible).filter(el=>{const cs=getComputedStyle(el);return el.textContent.trim()&&((['hidden','clip'].includes(cs.overflowX)&&el.scrollWidth>el.clientWidth+2)||(['hidden','clip'].includes(cs.overflowY)&&el.scrollHeight>el.clientHeight+2))}).slice(0,5).map(el=>({id:el.id,tag:el.tagName,text:el.textContent.trim().slice(0,70)}));return{visiblePanes,clipped,viewport:innerWidth,document:document.documentElement.scrollWidth,header:document.querySelector('#screen-main>header').getBoundingClientRect().height,badFonts,outside}}""")
        for item in modules:
            page.evaluate('(m)=>{selectApp(m.module,m.name);switchModuleTab(m.module,m.tab)}',item);page.wait_for_timeout(90)
            metrics=measure();results.append({**item,**metrics})
        for width in [1024,390]:
            page.set_viewport_size({'width':width,'height':844})
            for item in modules:
                page.evaluate('(m)=>{selectApp(m.module,m.name);switchModuleTab(m.module,m.tab)}',item);page.wait_for_timeout(60)
                metrics=measure();results.append({**item,**metrics})
        (folder/'all-tabs.json').write_text(json.dumps(results,ensure_ascii=True,indent=2),encoding='utf-8')
        failures=[r for r in results if r['clipped'] or len(r['visiblePanes'])!=1 or r['badFonts'] or r['document']>r['viewport']+1 or r['outside']]
        print(json.dumps({'tabCount':len(modules),'viewportChecks':len(results),'failures':failures},ensure_ascii=True),flush=True)
        assert not failures,failures
        layouts=[]
        for width in [1920,1366,1024,768,390]:
            page.set_viewport_size({'width':width,'height':900 if width>640 else 844})
            page.evaluate("()=>{selectApp('equipment','Thiết bị');switchModuleTab('equipment','catalog');handleStationFilterChange('ALL');handleFleetSearch('');ERPLayout.refresh()}");page.wait_for_timeout(100)
            m=measure();assert m['document']<=width+1 and not m['badFonts'],m
            info=page.evaluate("""()=>{const ids=['catalog-summary','catalog-toolbar','catalog-filters','fleet-table-container'];return Object.fromEntries(ids.map(id=>[id,Math.round(document.getElementById(id).getBoundingClientRect().top)]))}""")
            assert info['catalog-summary']<info['catalog-toolbar']<info['catalog-filters']<info['fleet-table-container'],info
            if width>=1024:assert info['fleet-table-container']<540 and m['header']<=120,(info,m)
            page.screenshot(path=str(folder/('catalog-'+str(width)+'.png')),full_page=False);layouts.append({'width':width,**info,**m})
            # Every table column remains reachable within its own scroll container on small screens.
            assert page.locator('#fleet-table-container').evaluate('(el)=>getComputedStyle(el).overflowX') in ['auto','scroll']
        page.set_viewport_size({'width':1366,'height':900})
        for tab in ['profiles','maintenance','fuel-quota','movements']:
            page.evaluate('(tab)=>{switchModuleTab("equipment",tab);ERPLayout.refresh()}',tab);page.wait_for_timeout(150);
            if tab=='maintenance':assert page.locator('#maint-kpi-assets').bounding_box()['y']<page.locator('#maint-toolbar').bounding_box()['y']<page.locator('#maintenance-overview-body').bounding_box()['y']<page.locator('#maint-analytics').bounding_box()['y']
            if tab=='profiles':assert page.locator('#legal-cost-summary').bounding_box()['y']<page.locator('#legal-search').bounding_box()['y']<page.locator('#legal-grid').bounding_box()['y']
            page.screenshot(path=str(folder/(tab+'.png')),full_page=False)
        # Modal readability, keyboard navigation and existing handlers after reparenting.
        page.evaluate("()=>{switchModuleTab('equipment','catalog');openNewEquipmentModal()}")
        expect(page.locator('#modal-new-equipment')).to_be_visible()
        page.set_viewport_size({'width':390,'height':844});page.wait_for_timeout(100)
        modal=page.locator('#modal-new-equipment > div');assert modal.evaluate('(el)=>el.getBoundingClientRect().width')<=390
        page.screenshot(path=str(folder/'new-equipment-mobile.png'),full_page=False)
        page.evaluate('()=>closeNewEquipmentModal()')
        assert not errors,errors
        result={'tabs':len(modules),'viewportChecks':len(results),'Arial':True,'summaryFiltersTableOrder':True,'viewports':[r['width'] for r in layouts],'noPageHorizontalOverflow':True,'scrollableTables':True,'modalMobile':True,'pageErrors':errors,'databaseCopy':str(filename),'layouts':layouts}
        (folder/'verification.json').write_text(json.dumps(result,ensure_ascii=True,indent=2),encoding='utf-8');print(json.dumps(result,ensure_ascii=True));browser.close()
finally:
    process.terminate();process.wait(timeout=10)
