const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const html=fs.readFileSync(require('node:path').join(__dirname,'index.html'),'utf8');
const keys=['customers','prices','quotes','orders','dispatch','deliveries','reconcile','contracts','dashboard','settings'];
function setup(){
 const buttons=new Map(keys.map(k=>[k,{classList:{toggle(){}},setAttribute(k,v){this[k]=v}}]));
 const root={innerHTML:'',querySelectorAll(){return[]}};
 const storage=new Map();
 const c={window:{ERP_DB:{}},currentModuleTabs:{sales:'customers'},document:{readyState:'loading',addEventListener(){},getElementById(id){return id==='sales-workspace'?root:buttons.get(id.replace('nav-sales-',''))}},localStorage:{getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v)},console,Intl,Date};
 runWithERP(fs.readFileSync(require('node:path').join(__dirname,'sales_module.js'),'utf8'),c);return {c,root,buttons};
}
test('mười màn hình dùng cùng nguồn dữ liệu, không dựng thanh tab thứ hai',()=>{
 const {c,root,buttons}=setup();
 for(const key of keys){c.window.SalesModule.open(key);assert.equal(c.currentModuleTabs.sales,key);assert.equal(buttons.get(key)['aria-current'],'page');assert.doesNotMatch(root.innerHTML,/data-screen|undefined/)}
 c.window.SalesModule.open('not-a-screen');assert.equal(c.currentModuleTabs.sales,'customers');
});
test('tab cũ mở pane chung và được quy đổi sang màn hình mới',()=>{
 const pane={classList:{remove(v){this.removed=v}}},tabs={sales:'customers'};
 const c={adminHasPermission:()=>true,currentModuleTabs:tabs,document:{querySelectorAll(){return[]},getElementById(id){if(id==='subtab-sal-workspace')return pane;if(id==='view-sales-main')return{querySelectorAll(){return[]}}}},renderActiveModuleTab(){this.calls=(this.calls||0)+1}};
 const start=html.indexOf('    function switchModuleTab(appId, tabId) {'),end=html.indexOf('    // Render Dispatcher',start);
 runWithERP(html.slice(start,end),c);
 for(const [old,next] of Object.entries({workspace:'customers',kd01:'customers',kd03:'contracts',kd05:'orders',kd06:'deliveries',kd07:'reconcile'})){c.switchModuleTab('sales',old);assert.equal(tabs.sales,next);assert.equal(pane.classList.removed,'hidden')}
 const config=html.match(/sales:\s*\{\s*name:[\s\S]*?inventory:\s*\{/)[0];
 assert.deepEqual([...config.matchAll(/id: '([^']+)'/g)].map(x=>x[1]),keys);
});

// Load the same shared helpers as index.html in isolated module/inline VM fixtures.
function runWithERP(code,context={},...args){context.window ||= {};context.window.ERPUtils ||= require('./erp_logic.js');context.ERPUtils ||= context.window.ERPUtils;context.todayISO ||= context.ERPUtils.todayISO;context.escapeHtml ||= context.ERPUtils.escapeHtml;context.window.RecoveryCache ||= require('./recovery_cache.js');return vm.runInNewContext(code,context,...args)}
