(function(){
'use strict';
function start(){
 const banner=document.createElement('div');banner.id='static-preview-banner';banner.setAttribute('role','status');banner.textContent='BẢN XEM GIAO DIỆN · Dữ liệu mẫu · Không lưu dữ liệu · Tải lại để bắt đầu lại';
 banner.style.cssText='background:#fef3c7;color:#78350f;padding:9px 12px;text-align:center;font:600 14px/1.5 Arial;flex:none;z-index:100';
 const main=document.getElementById('screen-main');main?.classList.remove('h-screen');if(main)main.style.minHeight='0';document.body.prepend(banner);
 window.adminHasPermission=(module,action)=>window.__BTNT_SESSION.permissions[module]?.[action]===true;
 window.handleLogout=()=>location.reload();window.handleLoginSubmit=e=>e?.preventDefault();
 document.querySelectorAll('[onclick*="selectUserRole"]').forEach(el=>el.remove());
 window.selectUserRole('Quản trị hệ thống','NT','xemthu@example.invalid',true);
 document.getElementById('screen-login')?.classList.add('hidden');
 const notice=()=>alert('Bản xem giao diện dùng dữ liệu mẫu và không lưu dữ liệu.');
 window.renderAdminUsers=()=>{const el=document.getElementById('admin-users-root');if(el)el.textContent='Bản xem giao diện không có tài khoản thật và không quản lý người dùng.'};
 window.adminSavePermissions=notice;window.adminResetPermissions=notice;
 document.addEventListener('submit',e=>{e.preventDefault();e.stopImmediatePropagation();notice()},true);
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start);else start();
})();
