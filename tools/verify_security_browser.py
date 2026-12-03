"""Security regression in a new browser profile against the disposable fixture."""
import json
from pathlib import Path
from playwright.sync_api import sync_playwright

root=Path(__file__).resolve().parents[1]
base='http://127.0.0.1:5019'
with sync_playwright() as p:
    browser=p.chromium.launch(channel='chrome',headless=True)
    context=browser.new_context(viewport={'width':1440,'height':1100})
    page=context.new_page()
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.goto(base)
    assert page.url.endswith('/login.html')
    page.locator('[name=username]').fill('test-admin')
    page.locator('[name=password]').fill('Test-Only-Password-2026')
    page.locator('#login button[type=submit]').click()
    page.wait_for_url(base+'/index.html')
    page.wait_for_load_state('domcontentloaded')
    page.locator('#current-app-name').wait_for()
    page.evaluate('async()=>{await MaintenanceApp.ready;selectApp("admin","Admin");switchModuleTab("admin","users")}')
    form=page.locator('#admin-account-form')
    form.wait_for()
    form.locator('[name=username]').fill('created-by-admin')
    form.locator('[name=displayName]').fill('Tài khoản do Admin tạo')
    form.locator('[name=role]').select_option(label='Kỹ thuật bảo trì')
    form.locator('[name=password]').fill('Created-Test-Password-2026')
    form.locator('[name=stationScope]').select_option('T01')
    form.get_by_role('button',name='Lưu tài khoản',exact=True).click()
    page.get_by_role('cell',name='created-by-admin',exact=True).wait_for()
    root.joinpath('outputs/security').mkdir(parents=True,exist_ok=True)
    page.screenshot(path=str(root/'outputs/security/admin-users.png'))
    page.evaluate('()=>{selectApp("admin","Admin");switchModuleTab("admin","access")}')
    permission=page.locator('input[data-permission-key="fuel|Lái Xe"][data-permission-action="view"]')
    permission.wait_for()
    permission.check()
    with page.expect_navigation(wait_until='domcontentloaded'):
        page.get_by_role('button',name='Lưu phân quyền',exact=True).click()
    page.evaluate('async()=>{await MaintenanceApp.ready}')
    assert page.evaluate('()=>__BTNT_SESSION.context')
    state=context.storage_state()
    cookie=next(c for c in state['cookies'] if c['name']=='btnt_session')
    assert cookie['httpOnly'] and cookie['sameSite']=='Strict'
    raw=[v for o in state['origins'] for v in o.get('localStorage',[]) if v['name'].startswith('btnt:user:')]
    assert raw and all(v['value'].startswith(('v1.','v2.')) for v in raw)
    assert all('Test-Only-Password' not in v['value'] for v in raw)
    encrypted=raw[0]['value']
    idb=page.evaluate('''()=>new Promise((resolve,reject)=>{const r=indexedDB.open('btnt-maintenance-v2:'+BTNT_STORAGE_NAMESPACE);r.onsuccess=()=>{const db=r.result,q=db.transaction('kv').objectStore('kv').get('state');q.onsuccess=()=>{resolve(typeof q.result==='string'&&/^v[12]\\./.test(q.result));db.close()};q.onerror=reject}})''')
    assert idb,'IndexedDB state is not encrypted'
    page.evaluate('()=>AuthAPI.logout()')
    page.wait_for_url('**/login.html')
    page.locator('[name=username]').fill('test-driver')
    page.locator('[name=password]').fill('Test-Only-Password-2026')
    page.locator('#login button[type=submit]').click()
    page.wait_for_url(base+'/index.html')
    page.wait_for_load_state('domcontentloaded')
    assert page.evaluate('()=>ERP_DB.equipment.every(e=>e.stationId==="T01")')
    assert page.evaluate('()=>ERP_DB.payroll.length')==0
    assert page.evaluate('async()=> (await fetch("/api/admin/users")).status')==403
    assert page.evaluate('(cipher)=>{try{BTNTCache.open("anything",cipher);return false}catch{return true}}',encrypted)
    page.screenshot(path=str(root/'outputs/security/scoped-user.png'))
    page.get_by_role('button',name='Đổi mật khẩu',exact=True).click()
    password_form=page.locator('#self-password-form')
    password_form.locator('[name=current]').fill('Test-Only-Password-2026')
    password_form.locator('[name=password]').fill('Driver-New-Test-Password-2026')
    password_form.get_by_role('button',name='Đổi mật khẩu',exact=True).click()
    page.wait_for_url('**/login.html')
    page.locator('[name=username]').fill('test-driver')
    page.locator('[name=password]').fill('Driver-New-Test-Password-2026')
    page.locator('#login button[type=submit]').click()
    page.wait_for_url(base+'/index.html')
    print(json.dumps({'adminPermissionsSavedInUI':True,'selfPasswordChange':True,'adminCreatedLocalUser':True,'cookieHttpOnly':True,'localStorageEncrypted':True,'indexedDBEncrypted':True,'stationScope':True,'driverCannotReadAdmin':True,'crossAccountDecryptBlocked':True,'pageErrors':errors},ensure_ascii=False))
    browser.close()
