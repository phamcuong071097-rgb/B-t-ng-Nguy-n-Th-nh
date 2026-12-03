(function(){
'use strict';
function start(){
 const banner=document.createElement('div');banner.id='static-preview-banner';banner.setAttribute('role','status');banner.textContent='BẢN THỬ · Bản chụp dữ liệu hiện tại · Chỉnh sửa được lưu trên trình duyệt này';
 banner.style.cssText='background:#fef3c7;color:#78350f;padding:9px 12px;text-align:center;font:600 14px/1.5 Arial;flex:none;z-index:100';
 const main=document.getElementById('screen-main');main?.classList.remove('h-screen');if(main)main.style.minHeight='0';document.body.prepend(banner);
 window.adminHasPermission=(module,action)=>window.__BTNT_SESSION.permissions[module]?.[action]===true;
 window.handleLogout=()=>location.reload();window.handleLoginSubmit=e=>e?.preventDefault();
 document.querySelectorAll('[onclick*="selectUserRole"]').forEach(el=>el.remove());
 window.selectUserRole('Quản trị hệ thống','NT','xemthu@example.invalid',true);
 document.getElementById('screen-login')?.classList.add('hidden');
 const notice=()=>alert('Chức năng này cần máy chủ. Dữ liệu mẫu khác được lưu trên trình duyệt này.');
 window.renderAdminUsers=()=>{const el=document.getElementById('admin-users-root');if(el)el.textContent='Bản xem giao diện không có tài khoản thật và không quản lý người dùng.'};
 window.adminSavePermissions=notice;window.adminResetPermissions=notice;
 let timer;const save=()=>{clearTimeout(timer);timer=setTimeout(()=>{try{window.BTNTPreviewSaveData()}catch(error){console.warn('Không lưu được dữ liệu mẫu:',error)}},300)};
 for(const event of ['click','change','submit'])document.addEventListener(event,save);
 window.addEventListener('pagehide',()=>{try{window.BTNTPreviewSaveData()}catch{}});
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start);else start();
})();
