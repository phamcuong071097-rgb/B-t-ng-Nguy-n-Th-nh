(function(root){
'use strict';
const fields=[['creditBaseScore','Điểm ban đầu (0–100)'],['creditDayPenalty','Điểm trừ / ngày quá hạn lớn nhất'],['creditOverduePenalty','Điểm trừ / 1% dư nợ quá hạn'],['creditExcessPenalty','Điểm trừ / 1% vượt hạn mức'],...['A','B','C','D','F'].map(r=>['creditGrade'+r,'Điểm tối thiểu hạng '+r])];
function validate(settings){
 const values=fields.map(([k])=>settings[k]);
 if(values.every(v=>v==null||v===''))return '';
 if(values.some(v=>v==null||v===''))return 'Cần nhập đầy đủ bộ tham số điểm tín dụng hoặc để trống toàn bộ.';
 if(values.some(v=>!Number.isFinite(Number(v))||Number(v)<0))return 'Điểm và mức trừ phải là số không âm.';
 if(Number(settings.creditBaseScore)>100)return 'Điểm ban đầu tối đa 100.';
 const grades=['A','B','C','D','F'].map(r=>Number(settings['creditGrade'+r]));
 if(grades[0]>100||grades[4]!==0||grades.some((v,i)=>i&&v>=grades[i-1]))return 'Ngưỡng phải thỏa 100 ≥ A > B > C > D > F = 0.';
 return '';
}
function calculate(customer,invoices,paid,risk,settings,day){
 if(fields.some(([k])=>settings[k]==null||settings[k]==='')||validate(settings))return {score:null,grade:'Chưa xếp hạng',reason:'Chưa cấu hình đủ điểm tín dụng'};
 const list=invoices.filter(i=>i.customerId===customer.code&&Number(i.total)>0);
 if(!list.length)return {score:null,grade:'Chưa xếp hạng',reason:'Chưa có hóa đơn'};
 let outstanding=0,overdue=0,maxDays=0;
 for(const i of list){const remaining=Math.max(0,Number(i.total)-(Number(paid(i))||0));outstanding+=remaining;
 let due=i.dueDate;if(!due&&i.date){const dt=new Date(i.date+'T00:00:00Z');dt.setUTCDate(dt.getUTCDate()+(Number(i.creditDays??customer.creditDays)||0));if(Number.isFinite(dt.getTime()))due=dt.toISOString().slice(0,10)}
 if(remaining&&(!due||!Number.isFinite(Date.parse(due))))return {score:null,grade:'Chưa xếp hạng',reason:'Hóa đơn còn nợ thiếu ngày đến hạn hợp lệ'};
 const days=remaining?Math.max(0,Math.floor((Date.parse(day+'T00:00:00Z')-Date.parse(due+'T00:00:00Z'))/86400000)):0;
 if(days){overdue+=remaining;maxDays=Math.max(maxDays,days)}
 }
 const overduePct=outstanding?overdue/outstanding*100:0,limit=Number(customer.creditLimit)||0,excessPct=limit>0?Math.max(0,risk/limit*100-100):0;
 const score=Math.round(Math.max(0,Math.min(100,Number(settings.creditBaseScore)-maxDays*Number(settings.creditDayPenalty)-overduePct*Number(settings.creditOverduePenalty)-excessPct*Number(settings.creditExcessPenalty)))*100)/100;
 return {score,grade:['A','B','C','D','F'].find(r=>score>=Number(settings['creditGrade'+r])),reason:'Tính theo dư nợ hiện tại; chưa chấm lịch sử trả chậm đã tất toán',maxDays,overduePct,excessPct};
}
root.CreditRatingCore={fields,validate,calculate};
if(typeof module!=='undefined')module.exports=root.CreditRatingCore;
})(typeof window!=='undefined'?window:globalThis);
