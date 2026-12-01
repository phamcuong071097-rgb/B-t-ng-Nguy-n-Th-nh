(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.FuelCore = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  const active = rows => (Array.isArray(rows) ? rows : []).filter(row => !row.deletedAt && row.status !== 'Đã hủy');
  const dateOf = value => String(value || '').slice(0, 10);
  const localDate = date => `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`;
  const unitOf = value => /giờ/i.test(String(value || '')) ? 'giờ' : 'km';
  const number = value => value == null || value === '' ? null : Number.isFinite(Number(value)) ? Number(value) : null;

  function validIssues(issues, from, to) {
    return active(issues).filter(issue => {
      const date = dateOf(issue.date);
      return (!from || date >= from) && (!to || date <= to) && issue.status !== 'Đã hủy' && issue.status !== 'Cần xác nhận' && issue.status !== 'Cần kiểm tra';
    });
  }
  function latestReading(readings, assetId, atDate) {
    return active(readings).filter(row => row.tracking?.provider!=='tracking.vn' && row.assetId === assetId && dateOf(row.date) <= atDate)
      .sort((a, b) => dateOf(b.date).localeCompare(dateOf(a.date)) || String(b.createdAt || '').localeCompare(String(a.createdAt || '')))[0] || null;
  }
  function readingValue(reading, unit) { return reading ? number(unitOf(unit) === 'giờ' ? reading.hours : reading.km) : null; }
  function meterAt(readings, assetId, atDate, unit) {
    const exact = latestReading(readings, assetId, atDate);
    if (exact) return { value: readingValue(exact, unit), date: dateOf(exact.date), source: exact.source || 'Nhập tay' };
    return { value: null, date: '', source: '' };
  }
  function activeNorm(norms, assetId, atDate, unit) {
    return active(norms).filter(row => row.assetId === assetId && unitOf(row.unit) === unitOf(unit) && dateOf(row.effectiveFrom) <= atDate && (!row.effectiveTo || dateOf(row.effectiveTo) >= atDate))
      .sort((a, b) => dateOf(b.effectiveFrom).localeCompare(dateOf(a.effectiveFrom)))[0] || null;
  }
  function overlaps(norms, assetId, from, unit, ignoreId) {
    return active(norms).filter(row => row.assetId === assetId && row.id !== ignoreId && unitOf(row.unit) === unitOf(unit)
      && dateOf(row.effectiveFrom) <= (row.effectiveTo || '9999-12-31') && dateOf(row.effectiveFrom) <= '9999-12-31'
      && (!row.effectiveTo || row.effectiveTo >= from));
  }
  function summarizeAsset({ asset, norms = [], issues = [], readings = [], from, to, tolerancePct = 3, severePct = 10 }) {
    readings=readings.filter(row=>row.tracking?.provider!=='tracking.vn');
    const unit = unitOf(asset.unit || asset.meterUnit);
    const dayBefore = new Date(`${from}T00:00:00`);
    dayBefore.setDate(dayBefore.getDate() - 1);
    const prior = latestReading(readings, asset.id, localDate(dayBefore));
    const inPeriod = active(readings).filter(row => row.assetId === asset.id && dateOf(row.date) >= from && dateOf(row.date) <= to)
      .sort((a,b) => dateOf(a.date).localeCompare(dateOf(b.date)) || String(a.createdAt||'').localeCompare(String(b.createdAt||'')));
    const first = prior || (inPeriod.length > 1 ? inPeriod[0] : null);
    const last = latestReading(readings, asset.id, to);
    const effectiveFirst = first;
    const meterStart = effectiveFirst ? {value:readingValue(effectiveFirst,unit),date:dateOf(effectiveFirst.date),source:effectiveFirst.source||'Nhập tay'} : {value:null,date:'',source:''};
    const meterEnd = last ? {value:readingValue(last,unit),date:dateOf(last.date),source:last.source||'Nhập tay'} : {value:null,date:'',source:''};
    const distance = !effectiveFirst || !last || effectiveFirst === last || meterStart.value == null || meterEnd.value == null ? null : meterEnd.value - meterStart.value;
    const records = validIssues(issues, from, to).filter(row => row.assetId === asset.id);
    const actualLiters = records.reduce((sum, row) => sum + (number(row.liters) || 0), 0);
    const actualRate = distance != null && distance > 0 ? (unit === 'km' ? actualLiters * 100 / distance : actualLiters / distance) : null;
    const cost = records.reduce((sum, row) => sum + ((number(row.liters) || 0) * (number(row.unitPrice) || 0)), 0);
    const avgPrice = actualLiters > 0 ? cost / actualLiters : 0;
    const norm = activeNorm(norms, asset.id, to, unit);
    let theoreticalLiters = null;
    let assessment = 'Chưa đủ dữ liệu đồng hồ';
    let varianceLiters = null;
    let variancePct = null;
    if (distance != null && distance < 0) assessment = 'Cần kiểm tra · chỉ số lùi';
    else if (!norm) assessment = 'Chưa khai báo định mức';
    else if (distance == null) assessment = 'Thiếu dữ liệu km/giờ';
    else if (distance === 0 && actualLiters > 0) assessment = 'Cần kiểm tra · cấp dầu nhưng không chạy';
    else if (norm && Number(norm.value) > 0) {
      const calculationFrom = meterStart.date > from ? meterStart.date : from;
      const transitions = [...new Set(active(norms).filter(row => row.assetId === asset.id && unitOf(row.unit) === unit && row.effectiveFrom > calculationFrom && row.effectiveFrom <= to).map(row => dateOf(row.effectiveFrom)))].sort();
      const segments = [];
      let segmentFrom = calculationFrom;
      for (const transition of transitions) {
        const prior = new Date(`${transition}T00:00:00`); prior.setDate(prior.getDate() - 1);
        const segmentTo = localDate(prior);
        if (segmentTo >= segmentFrom) segments.push({ from: segmentFrom, to: segmentTo });
        segmentFrom = transition;
      }
      segments.push({ from: segmentFrom, to });
      let totalTheory = 0, complete = true, previousMeter = meterStart.value;
      for (let index = 0; index < segments.length; index++) {
        const segment = segments[index], segmentNorm = activeNorm(norms, asset.id, segment.from, unit);
        const endReading = latestReading(readings, asset.id, segment.to);
        if (!segmentNorm || Number(segmentNorm.value) <= 0 || !endReading || readingValue(endReading, unit) == null || previousMeter == null) { complete = false; break; }
        const isTransitionBoundary = index < segments.length - 1;
        if (isTransitionBoundary && dateOf(endReading.date) !== segment.to) { complete = false; break; }
        const segmentDistance = readingValue(endReading, unit) - previousMeter;
        if (segmentDistance < 0) { complete = false; break; }
        totalTheory += unit === 'km' ? segmentDistance * Number(segmentNorm.value) / 100 : segmentDistance * Number(segmentNorm.value);
        previousMeter = readingValue(endReading, unit);
      }
      if (!complete) { assessment = transitions.length ? 'Cần mốc đồng hồ tại ngày đổi định mức' : 'Thiếu dữ liệu km/giờ'; }
      else theoreticalLiters = totalTheory;
      if (theoreticalLiters == null) return { assetId: asset.id, unit, distance, meterStart, meterEnd, norm, actualLiters, actualRate, theoreticalLiters, varianceLiters: null, variancePct: null, cost, avgPrice, issueCount: records.length, assessment, issues: records };
      varianceLiters = actualLiters - theoreticalLiters;
      variancePct = theoreticalLiters > 0 ? varianceLiters / theoreticalLiters * 100 : null;
      if (theoreticalLiters === 0 && actualLiters > 0) assessment = 'Cần kiểm tra · có cấp dầu, không chạy';
      else if (variancePct == null) assessment = 'Chưa đủ dữ liệu';
      else if (variancePct > severePct) assessment = 'Vượt nghiêm trọng';
      else if (variancePct > tolerancePct) assessment = 'Vượt định mức';
      else if (variancePct < -tolerancePct) assessment = 'Tiết kiệm';
      else assessment = 'Đạt định mức';
    }
    return { assetId: asset.id, unit, distance, meterStart, meterEnd, norm, actualLiters, actualRate, theoreticalLiters, varianceLiters, variancePct, cost, avgPrice, issueCount: records.length, assessment, issues: records };
  }
  function currentMonthRange(date = new Date()) {
    const year = date.getFullYear(), month = date.getMonth();
    const monthEnd = new Date(year, month + 1, 0);
    return { from: `${year}-${String(month + 1).padStart(2, '0')}-01`, to: localDate(date.getDate() < monthEnd.getDate() ? date : monthEnd) };
  }
  return { active, dateOf, unitOf, validIssues, latestReading, activeNorm, overlaps, summarizeAsset, currentMonthRange };
});
