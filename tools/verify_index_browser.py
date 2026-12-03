"""Validate index and shared persistence against a protected copy, never real business writes."""
import os,secrets,subprocess,sqlite3,time,json,urllib.request,datetime
from pathlib import Path
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
folder=root/'backups'/('index-verification-'+datetime.datetime.now(datetime.timezone.utc).strftime('%Y%m%dT%H%M%SZ'));folder.mkdir()
filename=folder/'verification.sqlite'
source=sqlite3.connect(f'file:{(root/"database/erp.sqlite").as_posix()}?mode=ro',uri=True);dest=sqlite3.connect(filename);source.backup(dest);dest.close();source.close()
password=secrets.token_urlsafe(32)
env={**os.environ,'BTNT_INDEX_TEST':'1','BTNT_TEST_PASSWORD':password,'BTNT_TEST_DB':str(filename)}
process=subprocess.Popen([str(root/'.node-runtime/node-v24.23.0-win-x64/node.exe'),'backend/index_browser_fixture.mjs'],cwd=root,env=env,stdout=subprocess.PIPE,stderr=subprocess.PIPE)
local_http=urllib.request.build_opener(urllib.request.ProxyHandler({}))
try:
    for _ in range(120):
        if process.poll() is not None:
            raise RuntimeError('Private fixture exited: '+process.stderr.read().decode('utf-8',errors='replace'))
        try:
            local_http.open('http://127.0.0.1:5020/api/auth/health',timeout=1);break
        except Exception:time.sleep(.25)
    else:
        process.terminate()
        out,err=process.communicate(timeout=10)
        raise RuntimeError('Private fixture did not start: '+(out+err).decode('utf-8',errors='replace'))
    with sync_playwright() as p:
        browser=p.chromium.launch(channel='chrome',headless=True)
        a=browser.new_context();b=browser.new_context();pa=a.new_page();pb=b.new_page();errors=[]
        for page,username in [(pa,'index-test-a'),(pb,'index-test-b')]:
            page.on('pageerror',lambda e:errors.append(str(e)))
            page.goto('http://127.0.0.1:5020/index.html');page.wait_for_url('**/login.html')
            page.locator('[name=username]').fill(username);page.locator('[name=password]').fill(password);page.locator('#login button[type=submit]').click();page.wait_for_url('**/index.html');page.locator('#current-app-name').wait_for()
            assert page.locator('#app-drawer').is_visible(), 'Menu phân hệ phải hiện sau đăng nhập'
            page.locator('#app-drawer button[onclick^="selectApp(\'sales\'"]').click()
            assert page.locator('#app-drawer').is_hidden(), 'Chọn phân hệ phải đóng menu'
            page.locator('button[title="Danh mục các Ứng dụng"]').click()
            assert page.locator('#app-drawer').is_visible(), 'Có thể mở lại menu từ thanh đầu trang'
            page.evaluate('async()=>{await MaintenanceApp.ready;await SharedDataSync.flush()}')
            assert page.evaluate('()=>ERP_DB.equipment.length')==134
            assert page.evaluate('()=>MaintenanceStorage.getSnapshot().repairRequests.length')>=2180
        # Refresh each initial revision after the other account's first migration.
        pa.reload();pa.locator('#current-app-name').wait_for();assert pa.locator('#app-drawer').is_visible();pa.evaluate('async()=>{await MaintenanceApp.ready;await SharedDataSync.flush()}')
        assert pa.evaluate('()=>SharedDataSync.status().pending')==0,pa.evaluate('()=>SharedDataSync.status()')
        pa.evaluate('''async()=>{const d=JSON.parse(localStorage.getItem('beton_sales_module_v2'));d.quotes.push({id:'INDEX-VERIFY',stationId:'T01',status:'Nháp',note:'Saved from account A'});localStorage.setItem('beton_sales_module_v2',JSON.stringify(d));await SharedDataSync.flush()}''')
        assert pa.evaluate('()=>SharedDataSync.status().pending')==0,pa.evaluate('()=>SharedDataSync.status()')
        pb.reload();pb.locator('#current-app-name').wait_for();pb.evaluate('async()=>{await MaintenanceApp.ready}')
        assert pb.evaluate('()=>JSON.parse(localStorage.getItem("beton_sales_module_v2")).quotes.find(r=>r.id==="INDEX-VERIFY").note')=='Saved from account A'
        pb.evaluate('''async()=>{const d=JSON.parse(localStorage.getItem('beton_sales_module_v2'));d.quotes.find(r=>r.id==='INDEX-VERIFY').note='Saved from account B';localStorage.setItem('beton_sales_module_v2',JSON.stringify(d));await SharedDataSync.flush()}''')
        assert pb.evaluate('()=>SharedDataSync.status().pending')==0
        pa.reload();pa.locator('#current-app-name').wait_for();pa.evaluate('async()=>{await MaintenanceApp.ready}')
        assert pa.evaluate('()=>JSON.parse(localStorage.getItem("beton_sales_module_v2")).quotes.find(r=>r.id==="INDEX-VERIFY").note')=='Saved from account B'
        with pa.expect_response(lambda r:'/api/shared/batch' in r.url and r.request.method=='POST' and 'beton_dataset_employees' in (r.request.post_data or '')) as saved_employee:
            pa.evaluate('''()=>{ERP_DB.employees.push({id:'EMP-INDEX-VERIFY',code:'EMP-INDEX-VERIFY',name:'Isolated copy test',stationId:'T01'});document.dispatchEvent(new Event('change',{bubbles:true}))}''')
        assert saved_employee.value.status==200
        pb.reload();pb.locator('#current-app-name').wait_for();pb.evaluate('async()=>{await MaintenanceApp.ready}')
        assert pb.evaluate('()=>ERP_DB.employees.some(r=>r.code==="EMP-INDEX-VERIFY")')
        assert not errors,errors
        for page in [pa,pb]:
            awaitable=page.evaluate('async()=>SharedDataSync.flush()')
        # Prompt regression checks use this isolated copy only.
        pa.evaluate("async()=>{await MaintenanceApp.ready;await SharedDataSync.flush()}")
        reviewed=pa.evaluate(r"""async()=>{
          const visited=[];for(const [module,cfg]of Object.entries(MODULE_CONFIG)){selectApp(module,cfg.name);for(const tab of cfg.subtabs||[]){switchModuleTab(module,tab.id);visited.push(module+'/'+tab.id);for(const el of document.querySelectorAll('[onclick],[onchange],[onsubmit]'))for(const attr of ['onclick','onchange','onsubmit'])if(el.hasAttribute(attr))new Function('event',el.getAttribute(attr));}}
          if(visited.length<20)throw Error('Chưa kiểm tra đủ tab');
          selectApp('sales','Kinh doanh');SalesModule.open('deliveries');document.querySelector('#sales-workspace [data-act="delivery"]')?.click();const deliveryForm=document.querySelector('#sales-workspace form[data-form="delivery"]');if(!deliveryForm)throw Error('Không mở được form giao hàng');for(const option of deliveryForm.elements.truckId.options){const vehicle=ERP_DB.equipment.find(e=>e.id===option.value);if(vehicle&&vehicle.stationId!==deliveryForm.elements.stationId.value)throw Error('Form giao hàng có xe sai trạm');}
          selectApp('equipment','Thiết bị');switchModuleTab('equipment','catalog');
          const eq=ERP_DB.equipment.find(e=>e.chassis||e.engine||e.model),query=eq.chassis||eq.engine||eq.model;handleStationFilterChange('ALL');handleFleetSearch(query);if(!document.getElementById('fleet-table-body').innerHTML.includes(eq.id))throw Error('Tìm số khung/máy không tìm thấy thiết bị');handleFleetSearch('');
          const before=ERP_DB.equipment,plans=ERP_DB.maintPlans;syncRealFleetItems(false);syncRealFleetItems(false);if(before!==ERP_DB.equipment||plans!==ERP_DB.maintPlans)throw Error('Render thay tham chiếu mảng dữ liệu');
          const oldCost=eq.cost,oldOdo=eq.odoCurrent;await importEquipmentCSV({files:[{text:async()=>`id;cost;model\n${eq.id};;CSV_TEST_MODEL\n${eq.id};INVALID;SHOULD_NOT_APPLY`}],value:''});if(eq.cost!==oldCost||eq.odoCurrent!==oldOdo||eq.model!=='CSV_TEST_MODEL')throw Error('CSV ô trống/số sai ghi đè dữ liệu');
          openEditEquipmentModal(eq.id);document.getElementById('edit-eq-deprec').value='2.5';document.getElementById('edit-eq-cost').value='123.45';handleSaveEditEquipment({preventDefault(){}});if(ERP_DB.equipment.find(e=>e.id===eq.id).deprecMonths!==30)throw Error('Khấu hao không cập nhật tháng');closeEditEquipmentModal();
          const all=getAssetMaintenanceBoms();all[eq.id]=[{level:'CAP2',cycle:1000,maintenanceType:'KM',materials:[{name:'<img src=x onerror=alert(1)>',unit:'Cái',qty:1,price:100,vat:0}]}];localStorage.setItem('beton_asset_maintenance_boms',JSON.stringify(all));openMaintenanceBomEditor([eq.id],'CAP2');if(document.getElementById('bom-cycle').value!=='1000')throw Error('Mở BOM làm sai chu kỳ gốc');if(document.querySelector('#bom-materials-body img'))throw Error('Tên vật tư được thực thi như HTML');document.getElementById('bom-cycle').value=1500;saveAssetMaintenanceBom();const saved=getAssetMaintenanceBoms()[eq.id][0];if(saved.baseCycle!==1500||saved.accumulatedCycle!==3000)throw Error('BOM lưu sai công thức');
          const warnings=(window.ALL_ASSETS||[]).reduce((s,e)=>s+catalogWarningsFor(e).length,0);handleStationFilterChange('ALL');if(Number(document.getElementById('kpi-val-warnings').textContent.trim().split(/\s/)[0])!==warnings)throw Error('KPI cảnh báo không khớp');
          return{visitedTabs:visited.length,bomFormula:true,escapedMaterialName:true,arrayReferences:true,searchChassisEngine:true,warningKpi:true,csvBlanksAndInvalidNumbers:true,fractionalDepreciation:true,deliveryFormStationFilter:true};
        }""")
        pa.evaluate('async()=>SharedDataSync.flush()')
        assert not errors,errors
        (folder/'logic-browser-verification.json').write_text(json.dumps(reviewed,indent=2),encoding='utf-8')
        browser.close()
    result={'canonicalIndex':True,'loginWithAccounts':True,'sharedAcrossAccounts':True,'datasetEditsPersist':True,'reloadRetainsChanges':True,'equipment':134,'repairs':2180,'pageErrors':errors,'isolatedDatabase':str(filename)}
    (folder/'verification.json').write_text(json.dumps(result,indent=2),encoding='utf-8');print(json.dumps(result))
finally:
    process.terminate();process.wait(timeout=10)
