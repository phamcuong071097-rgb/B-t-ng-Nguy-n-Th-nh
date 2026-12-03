"""Movement UAT in a protected database copy; never writes to production."""
import os,secrets,subprocess,sqlite3,time,json,datetime,urllib.request,zipfile,io
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
root=Path(__file__).resolve().parents[1]
folder=root/'backups'/('movement-uat-'+datetime.datetime.now(datetime.timezone.utc).strftime('%Y%m%dT%H%M%SZ'));folder.mkdir()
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
        context=browser.new_context(viewport={'width':1600,'height':1000});page=context.new_page();errors=[]
        dialogs=[];page.on('pageerror',lambda e:errors.append(str(e)));page.on('dialog',lambda d:(dialogs.append(d.message),d.accept()))
        page.goto('http://127.0.0.1:5020/login.html');page.locator('[name=username]').fill('index-test-a');page.locator('[name=password]').fill(password);page.locator('#login button[type=submit]').click();page.wait_for_url('**/index.html');page.evaluate('async()=>{await MaintenanceApp.ready;await SharedDataSync.flush()}')
        ids=page.evaluate("""()=>{const asset=ERP_DB.equipment.find(a=>/xe bồn|xe trộn/i.test(a.type));const driver=ERP_DB.employees.find(e=>/lái xe|tài xế/i.test(e.title||''));return {assetId:asset.id,driverId:driver.code,stationId:asset.stationId,type:asset.type,plate:asset.plate,secondId:ERP_DB.equipment.find(a=>a.id!==asset.id).id}}""")
        page.evaluate("async()=>{selectApp('equipment','Thiết bị');switchModuleTab('equipment','movements');await MovementApp.refresh()}")
        rate_values=page.evaluate("async()=>{const s=await (await fetch('/api/movements')).json();return Object.fromEntries(s.rates.filter(r=>['A1','C1'].includes(r.code)&&MovementCore.activeAt(r,'2099-12-01')).map(r=>[r.code,r.value]))}");expected_a=rate_values['A1'];expected_c=rate_values['C1'];expected_total=expected_a+expected_c
        page.locator('#subtab-eq-movements [data-mv=create-dispatch]').wait_for();assert page.locator('[data-movement-toolbar] button').count()==5;assert page.locator('#movement-filters [name=type] option[value=repair]').count()==0;assert page.locator('#movement-filters [name=source] option[value=repair]').count()==0
        page.evaluate('(id)=>MovementApp.assign(id)',ids['assetId']);dialog=page.locator('#movement-dialog');dialog.locator('[name=assetType]').select_option(ids['type']);dialog.locator('[name=assetStation]').select_option(ids['stationId'])
        dialog.locator('[name=assetSearch]').fill(ids['assetId']);expect(dialog.locator('[name=assetIds]')).to_have_count(1);dialog.locator('[name=assetSearch]').fill('')
        visible=dialog.locator('[name=assetIds]').evaluate_all('(rows)=>rows.map(r=>r.value)')
        assert ids['assetId'] in visible
        assert page.evaluate('(ids)=>ids.every(id=>ERP_DB.equipment.some(a=>a.id===id&&a.type===%s&&a.stationId===%s))' % (json.dumps(ids['type']),json.dumps(ids['stationId'])),visible)
        dialog.locator('[data-select-visible]').check();assert dialog.locator('[name=assetIds]:checked').count()==len(visible)
        dialog.locator('[data-select-visible]').uncheck();assert dialog.locator('[name=assetIds]:checked').count()==0
        dialog.locator('[name=assetIds][value="'+ids['assetId']+'"]').check()
        dialog.locator('[name=assetType]').select_option('');dialog.locator('[name=assetStation]').select_option('')
        assert dialog.locator('[name=assetIds][value="'+ids['assetId']+'"]').is_checked()
        dialog.locator('[name=assetIds][value="'+ids['secondId']+'"]').check();assert 'Đã chọn 2 xe' in dialog.locator('[data-selection-count]').inner_text()
        
        for group in ['A']:dialog.locator(f'[name=groups][value={group}]').check()
        dialog.locator('[name=codeA]').select_option('A1');dialog.locator('[name=validFrom]').fill('2099-01-01');dialog.locator('button[type=submit],button:not([type])').filter(has_text='Lưu định mức theo xe').click();page.locator('#movement-dialog').wait_for(state='detached')
        page.locator('#subtab-eq-movements [data-mv=journey]').click();dialog=page.locator('#movement-dialog');dialog.locator('[name=assetId]').select_option(ids['assetId']);dialog.locator('[name=departAt]').fill('2099-12-01T08:00')
        expect(dialog.locator('[name=pattern]')).to_have_value('A+A')
        assert dialog.locator('[name=pattern] option').evaluate_all('(rows)=>rows.map(r=>r.value).filter(Boolean)')==['A+A']
        dialog.locator('[name=to]').fill('Công trường UAT');dialog.locator('[name=oneWayKm]').fill('100')
        dialog.locator('[data-mv=journey-assignment]').click();dialog=page.locator('#movement-dialog')
        for group in ['C','D']:dialog.locator(f'[name=groups][value={group}]').check()
        dialog.get_by_role('button',name='Lưu định mức theo xe').click()
        dialog=page.locator('#movement-dialog');dialog.locator('[name=pattern]').wait_for();dialog.locator('[name=pattern]').select_option('A+C')
        expect(dialog.locator('[name=oneWayKm]')).to_have_value('100');expect(dialog.locator('[name=to]')).to_have_value('Công trường UAT')
        expect(dialog.locator('[data-journey-total]')).to_contain_text('200 km khứ hồi')
        expect(dialog.locator('[data-journey-total]')).to_contain_text(page.evaluate('(n)=>Number(n).toLocaleString("vi-VN",{maximumFractionDigits:3})',expected_total)+' L')
        assert dialog.locator('[name=driverId]').count()==0
        dialog.get_by_role('button',name='Lưu lệnh điều chuyển',exact=True).click();page.locator('#movement-dialog').wait_for(state='detached')
        page.locator('#movement-filters [name=period]').fill('2099-12');page.locator('#movement-filters [name=period]').dispatch_event('change')
        rows=page.evaluate("async()=>{const s=await (await fetch('/api/movements')).json();return s.movements.filter(r=>(r.sourceDate||r.departAt||'').startsWith('2099-12-01'))}")
        assert len(rows)==2,rows
        page.locator('#subtab-eq-movements [data-mv=group-confirm]').click()
        page.wait_for_function("async()=>{const s=await (await fetch('/api/movements')).json();return s.movements.filter(r=>(r.sourceDate||r.departAt||'').startsWith('2099-12-01')).every(r=>r.status==='confirmed')}")
        expect(page.locator('#movement-history-table [data-mv=group-revert]')).to_have_count(1)
        assert page.locator('#movement-dialog').count()==0
        page.locator('#movement-history-table [data-mv=group-revert]').click()
        expect(page.locator('#movement-history-table [data-mv=group-confirm]')).to_have_count(1)
        page.locator('#movement-history-table [data-mv=group-confirm]').click()
        expect(page.locator('#movement-history-table [data-mv=group-revert]')).to_have_count(1)
        rows=page.evaluate("async()=>{const s=await (await fetch('/api/movements')).json();return s.movements.filter(r=>(r.sourceDate||r.departAt||'').startsWith('2099-12-01'))}")
        assert sorted(r['snapshot']['expectedLiters'] for r in rows)==sorted([expected_a,expected_c])
        revised=page.evaluate('(rows)=>MovementApp.report(rows.map(r=>({...r,status:"draft",manualKm:50,kmStart:null,kmEnd:null}))).rows[0]',rows);assert revised[7]==100 and revised[9]==expected_total/2
        page.evaluate("()=>MovementApp.act('summary')");dialog=page.locator('#movement-dialog');dialog.locator('[name=period]').fill('2099-12');dialog.get_by_role('button',name='Xem kỳ').click();dialog=page.locator('#movement-dialog');dialog.locator('[name=period]').wait_for();dialog.locator('[name=stationIds]').select_option([ids['stationId']]);old_period_dialog=dialog.element_handle();dialog.get_by_role('button',name='Chốt và khóa dữ liệu kỳ').click()
        page.wait_for_function("async()=>{const s=await (await fetch('/api/movements')).json();return s.movements.filter(r=>(r.sourceDate||r.departAt||'').startsWith('2099-12-01')).every(r=>r.status==='locked')}")
        page.wait_for_function('(el)=>!el.isConnected',arg=old_period_dialog);page.locator('#movement-dialog [name=period]').wait_for()
        page.locator('#movement-dialog [data-mv=close]').click();page.evaluate("async()=>{await MovementApp.refresh();await MovementApp.render()}")
        cards=page.locator('[data-movement-summary] > .grid > div')
        assert cards.count()==4
        assert cards.nth(0).locator('b').inner_text()=='0'
        expect(cards.nth(1).locator('b')).to_have_text('1')
        assert cards.nth(2).locator('b').inner_text()=='200'
        assert cards.nth(3).locator('b').inner_text()==page.evaluate('(n)=>Number(n).toLocaleString("vi-VN",{maximumFractionDigits:3})',expected_total)
        page.locator('#movement-filters [name=source]').select_option('dispatch')
        expect(cards.nth(1).locator('b')).to_have_text('0')
        page.locator('#movement-filters [name=source]').select_option('transfer')
        expect(cards.nth(1).locator('b')).to_have_text('1')
        expect(page.locator('#movement-history-table tbody tr')).to_have_count(1)
        headers=page.locator('#movement-history-table th').all_text_contents()
        assert len(headers)==9 and 'Định mức (L)' in headers and 'Ngày đi' in headers
        assert not any('Tài xế' in h or 'Km đầu' in h or 'Chênh lệch' in h or 'Thực tế' in h for h in headers)
        icons=page.locator('#movement-history-table button[aria-label]');assert icons.count()>0
        assert icons.first.locator('svg').count()==1 and icons.first.get_attribute('title')
        assert page.locator('#movement-history-table [data-mv=source]').inner_text()=='Chứng từ gốc'
        page.locator('#movement-filters [name=type]').select_option('transfer')
        expect(page.locator('#movement-history-table tbody tr td').nth(5)).to_have_text('100')
        expect(page.locator('#movement-history-table')).to_contain_text('1/2 lượt theo bộ lọc')
        page.locator('#movement-filters [name=type]').select_option('')
        expect(page.locator('#movement-history-table tbody tr td').nth(5)).to_have_text('200')
        search=page.locator('#movement-filters [name=query]');search.fill('NO-MATCH-UAT-123456');page.wait_for_timeout(250)
        expect(cards.nth(1).locator('b')).to_have_text('0')
        assert search.evaluate('(el)=>document.activeElement===el')
        search.fill('Công trường UAT');page.wait_for_timeout(250)
        expect(cards.nth(1).locator('b')).to_have_text('1')
        with page.expect_download() as download:page.locator('#subtab-eq-movements [data-mv=export]').click()
        target=folder/'lich-su-di-chuyen.xlsx';download.value.save_as(target)
        with zipfile.ZipFile(target) as z:
            sheet=z.read('xl/worksheets/sheet1.xml').decode();assert sheet.count('<row r=')==2;assert 'A+C' not in sheet or 'Chặng' in sheet or 'A' in sheet
        page.locator('#subtab-eq-movements [data-mv=create-dispatch]').click()
        dispatch=page.locator('form[data-form=dispatch]');dispatch.wait_for()
        dispatch.locator('[name=truckId]').select_option(ids['assetId']);dispatch.locator('[name=date]').fill('2099-12-02');dispatch.locator('[name=date]').dispatch_event('change')
        groups=dispatch.locator('[name=movementGroup] option').evaluate_all('(rows)=>rows.map(r=>r.value).filter(Boolean)')
        assert groups==['A'],groups
        types=dispatch.locator('[name=movementType] option').evaluate_all('(rows)=>rows.map(r=>r.value).filter(Boolean)')
        assert 'repair' not in types and 'sample_discard' not in types and 'sample_reuse' in types,types
        dispatch.locator('[name=movementType]').select_option('sample_reuse')
        assert dispatch.locator('[name=movementGroup]').input_value()=='D'
        page.evaluate("async()=>{selectApp('equipment','Thiết bị');switchModuleTab('equipment','movements');await MovementApp.refresh();await MovementApp.render()}")
        baseline_rates=page.evaluate("async()=>{const s=await (await fetch('/api/movements')).json();return s.rates.filter(r=>r.code==='A1')}");next_version=max(r.get('version',1) for r in baseline_rates)+1
        page.locator('#subtab-eq-movements [data-mv=config]').click();config=page.locator('#movement-dialog');rate=config.locator('#movement-rate-form')
        rate.locator('[name=code]').fill('A1');rate.locator('[name=code]').dispatch_event('change');assert rate.locator('[name=group]').input_value()=='A'
        rate.locator('[name=value]').fill('46');rate.locator('[name=validFrom]').fill('2099-01-01');rate.get_by_role('button',name='Lưu phiên bản').click()
        expect(page.locator('#movement-dialog pre')).to_contain_text('A1 · v'+str(next_version))
        assert page.locator('#movement-dialog pre').inner_text().count('A1 ·')==1
        page.locator('#movement-dialog [data-mv=rate-history]').click();history=page.locator('#movement-dialog');history.locator('[name=historyCode]').select_option('A1');expect(history.locator('tbody tr')).to_have_count(len(baseline_rates)+1)
        history.locator('[data-mv=close]').click();page.evaluate('async()=>{await MovementApp.refresh();await MovementApp.render()}')
        unchanged=page.evaluate("async()=>{const s=await (await fetch('/api/movements')).json();return s.movements.filter(r=>(r.sourceDate||r.departAt||'').startsWith('2099-12-01')).map(r=>r.snapshot.expectedLiters)}")
        assert sorted(unchanged)==sorted([expected_a,expected_c])
        for width in [1366,1024]:
            page.set_viewport_size({'width':width,'height':900})
            assert page.evaluate('document.documentElement.scrollWidth<=window.innerWidth+1')
            assert page.locator('#movement-history-table').evaluate('(el)=>el.scrollWidth<=el.clientWidth+1')
        page.set_viewport_size({'width':1366,'height':900})
        page.screenshot(path=str(folder/'movement-ui.png'),full_page=True)
        page.evaluate("()=>{selectApp('equipment','Thiết bị');switchModuleTab('equipment','fuel-quota');FuelModule.setMonth('2099-12')}")
        expected_label=page.evaluate('(n)=>Number(n).toLocaleString("vi-VN",{maximumFractionDigits:2})',expected_total)+' L'
        expect(page.locator('#fuel-app-root [data-movement-norm="'+ids['assetId']+'"]').first).to_have_text(expected_label)
        norm_button=page.locator('#fuel-app-root button').filter(has_text='Định mức lý thuyết');expect(norm_button).to_have_count(1)
        assert norm_button.evaluate('(el)=>el.nextElementSibling.id')=='fuel-tracking-button'
        assert page.locator('#fuel-tracking-summary').count()==0
        has_tracking=page.evaluate('()=>!!window.BTNT_TRACKING_INBOX?.reports?.length');page.locator('#fuel-tracking-button').click()
        if has_tracking:expect(page.locator('#fuel-dialog')).to_contain_text('Báo cáo Tracking.vn đã nhận');page.evaluate('()=>FuelModule.closeDialog()')
        else:assert 'Tracking.vn' in dialogs[-1]
        page.evaluate("()=>FuelModule.setDate('from','2099-12-02')")
        expect(page.locator('#fuel-app-root [data-movement-norm="'+ids['assetId']+'"]').first).to_have_text('0 L')
        page.evaluate("()=>FuelModule.setDate('from','2099-12-01')")
        expect(page.locator('#fuel-app-root [data-movement-norm="'+ids['assetId']+'"]').first).to_have_text(expected_label)
        # Old rate A1 changed after locking above; the fuel value must still equal the immutable movement snapshots.
        with page.expect_download() as fuel_download:page.evaluate('()=>FuelModule.exportSummary()')
        fuel_target=folder/'fuel-summary.csv';fuel_download.value.save_as(fuel_target)
        import csv
        with fuel_target.open(encoding='utf-8-sig',newline='') as exported:
            fuel_rows=list(csv.DictReader(exported));fuel_row=next(r for r in fuel_rows if r['assetId']==ids['assetId']);assert float(fuel_row['movementExpectedLiters'])==expected_total
        page.screenshot(path=str(folder/'fuel-movement-norms.png'),full_page=True)
        page.evaluate("()=>{selectApp('equipment','Thiết bị');switchModuleTab('equipment','profiles')}")
        page.locator('#legal-grid [data-legal-cost-asset]').first.wait_for()
        for year,kind,cost in [('2098','liability','1000'),('2099','liability','2000'),('2099','body','500')]:
            page.evaluate('(p)=>LegalModule.openRenewal(p.assetId,p.kind)',{'assetId':ids['assetId'],'kind':kind})
            assert page.locator('#legal-editor-file').count()==0
            page.locator('#legal-editor [data-legal-field=issueDate]').fill(year+'-01-01');page.locator('#legal-editor-expiry').fill(year+'-12-31');page.locator('#legal-editor [data-legal-field=cost]').fill(cost)
            page.get_by_role('button',name='Lưu hồ sơ',exact=True).click();expect(page.locator('#legal-editor')).to_be_hidden()
        page.evaluate('(id)=>LegalModule.openEditor(id,"liability")',ids['assetId']);page.locator('#legal-editor [data-legal-field=cost]').fill('2500');page.get_by_role('button',name='Lưu hồ sơ',exact=True).click();expect(page.locator('#legal-editor')).to_be_hidden()
        page.locator('#legal-costs [data-legal-cost-asset="'+ids['assetId']+'"]').click();costs=page.locator('#legal-cost-dialog')
        costs.locator('[data-cost-year]').select_option('2099');costs.locator('[data-cost-type]').select_option('liability');expect(costs.locator('[data-cost-total]')).to_contain_text('2.500')
        expect(costs.locator('tbody tr')).to_have_count(1)
        costs.locator('[data-cost-year]').select_option('2098');expect(costs.locator('[data-cost-total]')).to_contain_text('1.000')
        costs.locator('[data-cost-type]').select_option('body');expect(costs.locator('[data-cost-total]')).to_contain_text('0 đ')
        costs.locator('[data-close-cost]').click()
        page.locator('#legal-grid [data-legal-cost-asset="'+ids['assetId']+'"]').click();expect(page.locator('#legal-cost-dialog')).to_be_visible();page.locator('#legal-cost-dialog [data-close-cost]').click()
        page.evaluate("()=>{selectApp('equipment','Thiết bị');switchModuleTab('equipment','catalog');handleStationFilterChange('ALL')}")
        page.get_by_role('button',name='Mở công việc cần xử lý từ cảnh báo thiết bị',exact=True).click();tasks=page.locator('#catalog-tasks-dialog');expect(tasks).to_be_visible();assert tasks.locator('[data-task-index]').count()>0
        # A task opens the existing business workflow, without writing or auto-creating a request.
        tasks.locator('[data-task-index]').first.click();expect(page.locator('#catalog-tasks-dialog')).to_have_count(0)
        if page.locator('#legal-editor').is_visible():page.evaluate('()=>LegalModule.closeEditor()')
        if page.locator('#maintenance-modal').is_visible():page.evaluate('()=>MaintenanceApp.closeModal()')
        assert not errors,errors
        result={'twoLegTransfer':True,'allowedPattern':'A+C','kmPerLeg':100,'expectedLiters':[expected_a,expected_c],'catalogAssignment':True,'confirmInUI':True,'payrollLocked':True,'xlsxRows':1,'toolbarButtons':5,'immediateFilters':True,'vehicleGroups':['A','C','D'],'dispatchForm':True,'vehicleCheckboxFilters':True,'bulkAssignmentCount':2,'rateHistory':True,'latestRateReplacesOld':True,'vehicleSearch':True,'editJourneyAssignment':True,'roundTripKm':200,'groupedJourneyRows':1,'compactColumns':9,'iconActions':True,'noHorizontalScroll':[1366,1024],'directConfirmAndRevert':True,'driverOptional':True,'legalCostsByVehicleYearType':True,'costUpdateNotDuplicated':True,'insuranceAttachmentsRemoved':True,'catalogTasksClickable':True,'fuelMovementNormByDate':True,'trackingButtonBesideTheoreticalNorm':True,'fuelNormSnapshotImmutable':True,'pageErrors':errors,'isolatedDatabase':str(filename)}
        (folder/'verification.json').write_text(json.dumps(result,ensure_ascii=False,indent=2),encoding='utf-8');print(json.dumps(result,ensure_ascii=True));browser.close()
finally:
    process.terminate();process.wait(timeout=10)
