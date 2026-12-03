"""Independent Windows/Chrome Tracking.vn daily collector (no Codex runtime)."""
import argparse
import datetime as dt
import hashlib
import json
import os
from pathlib import Path
import re
import subprocess
import sys

ROOT = Path(__file__).resolve().parent.parent
PRIVATE = ROOT / '.tracking-private'
VIETNAM = dt.timezone(dt.timedelta(hours=7))
CURRENT_STAGE = 'start'

def progress(stage):
    global CURRENT_STAGE
    CURRENT_STAGE = stage
    PRIVATE.mkdir(exist_ok=True)
    (PRIVATE / 'progress.json').write_text(json.dumps(dict(stage=stage,time=dt.datetime.now(VIETNAM).isoformat())), encoding='utf-8')
    print('Tracking step: '+stage, flush=True)

class TrackingError(Exception):
    """A message safe to show without credentials or browser diagnostics."""

def yesterday():
    return (dt.datetime.now(VIETNAM).date() - dt.timedelta(days=1)).isoformat()

def plate(value):
    return re.sub('[^A-Z0-9]', '', value.upper())

def parse_report_total(text):
    # The enclosing summary can contain all three totals. Select the one including GPS loss.
    match = re.search(r'Tổng\s+km\s+bao\s+gồm\s+cả\s+km\s+thiếu\s+do\s+lỗi\s+gps\s*:\s*([\d.,\s\u00a0]+)\s*km', text, re.I)
    if not match:
        match = re.match(r'^Tổng km:\s*([\d.,\s\u00a0]+)\s*km\s*$', text, re.I)
    if not match:
        raise TrackingError('Không đọc được tổng km trên báo cáo.')
    value = re.sub(r'\s', '', match[1])
    if ',' in value and '.' in value:
        decimal = ',' if value.rfind(',') > value.rfind('.') else '.'
        value = value.replace('.' if decimal == ',' else ',', '').replace(decimal, '.')
    elif ',' in value:
        value = value.replace(',', '.') if len(value.rsplit(',', 1)[1]) <= 2 else value.replace(',', '')
    return float(value)

def parse_rows(rows, report_date):
    result = []
    for row in rows:
        if len(row) != 10:
            raise TrackingError('Bảng báo cáo thay đổi số cột; dừng để đối chiếu.')
        try:
            day = dt.datetime.strptime(row[1].strip(), '%d/%m/%Y').date().isoformat()
            def numeric(index, optional=False):
                text = row[index].strip()
                if not text and optional:
                    return None
                if not re.fullmatch(r'\d+(?:[.,]\d+)?', text):
                    raise ValueError('Invalid number')
                return float(text.replace(',', '.'))
            record = dict(plate=row[0].strip(), date=day, totalKm=numeric(8),
                          gpsKm=numeric(2), errorKm=numeric(6, True), runningHours=numeric(3))
        except (ValueError, IndexError):
            raise TrackingError('Có dòng báo cáo sai ngày hoặc số km; chưa ghi dữ liệu.') from None
        if day != report_date or not plate(record['plate']):
            raise TrackingError('Báo cáo không đúng ngày hoặc thiếu biển số.')
        result.append(record)
    return result

def verify_capture(capture):
    rows = capture['reports']
    if not rows or capture['expectedCount'] != len(rows):
        raise TrackingError('Báo cáo chưa đủ dòng.')
    keys = [(plate(r['plate']), r['date']) for r in rows]
    if len(keys) != len(set(keys)):
        raise TrackingError('Trùng phương tiện/ngày giữa các trang; chưa ghi dữ liệu.')
    total = sum(r['totalKm'] for r in rows)
    if abs(total - capture['expectedTotalKm']) > .005 * len(rows) + .011:
        raise TrackingError('Tổng các dòng không khớp tổng báo cáo; chưa ghi dữ liệu.')

def publish(capture, output_dir=ROOT):
    verify_capture(capture)
    folder = Path(output_dir)
    filename = folder / 'tracking_inbox.json'
    old = json.loads(filename.read_text('utf-8')) if filename.exists() else {'reports': []}
    existing = {(plate(r['plate']), r['date']): r for r in old['reports']}
    for row in capture['reports']:
        key = plate(row['plate']), row['date']
        if key in existing and existing[key]['totalKm'] != row['totalKm']:
            raise TrackingError('Báo cáo cũ có số km khác. Cần đối chiếu, không tự ghi đè.')
        existing[key] = row
    reports = sorted(existing.values(), key=lambda r: (r['date'], r['plate']))
    revision = hashlib.sha256(json.dumps(reports, sort_keys=True).encode()).hexdigest()
    data = dict(version=1, provider='tracking.vn', precision='web-decimal', revision=revision,
                updatedAt=dt.datetime.now(dt.timezone.utc).isoformat(), reports=reports)
    for name, text in [('tracking_inbox.json', json.dumps(data, ensure_ascii=False, indent=2)),
                       ('tracking_inbox.js', 'window.BTNT_TRACKING_INBOX=' + json.dumps(data, ensure_ascii=True) + ';\n')]:
        target = folder / name
        temporary = target.with_suffix(target.suffix + '.tmp')
        temporary.write_text(text, encoding='utf-8')
        os.replace(temporary, target)
    return len(capture['reports'])

def credentials():
    result = subprocess.run(['powershell.exe', '-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'RemoteSigned', '-File', str(ROOT / 'tracking_credentials.ps1'),
                             '-Path', str(PRIVATE / 'credentials.xml')], capture_output=True,
                            encoding='utf-8', timeout=30, creationflags=0x08000000)
    if result.returncode:
        raise TrackingError('Chưa có tài khoản hợp lệ trên máy này. Chạy Thiet-lap-Tracking.cmd.')
    try:
        return json.loads(result.stdout)
    except ValueError:
        raise TrackingError('Không đọc được tài khoản đã mã hóa cho Windows hiện tại.') from None

def dismiss_report_notice(page):
    notice = page.locator('#noty_center_layout_container')
    if not notice.count() or not notice.is_visible():
        return
    notice.hover()
    close = notice.locator('.noty_close')
    if close.count():
        # Noty only shows its close control on hover; invoke the control itself.
        close.first.evaluate('(element)=>element.click()')
        notice.wait_for(state='hidden', timeout=5000)
        return
    controls = notice.locator('*').evaluate_all('(els)=>els.filter(e=>/close/i.test(e.className||e.title||"")).map(e=>({tag:e.tagName,cls:e.className,title:e.title}))')
    (PRIVATE / 'notice-controls.json').write_text(json.dumps(controls), encoding='utf-8')
    raise TrackingError('Thông báo bảo dưỡng đang che báo cáo; chưa tìm thấy nút đóng.')

def collect(report_date, login):
    from playwright.sync_api import sync_playwright
    with sync_playwright() as playwright:
        progress('launch_chrome')
        browser = playwright.chromium.launch(channel='chrome', headless=True)
        try:
            context = browser.new_context(locale='vi-VN', timezone_id='Asia/Ho_Chi_Minh', accept_downloads=True)
            page = context.new_page()
            page.set_default_timeout(45000)
            progress('load_login_page')
            page.goto('https://tracking.vn/', wait_until='domcontentloaded', timeout=90000)
            # Credentials are submitted only to the configured HTTPS provider.
            from urllib.parse import urlparse
            origin = urlparse(page.url)
            if origin.scheme != 'https' or origin.hostname != 'tracking.vn':
                raise TrackingError('Trang đăng nhập chuyển sang địa chỉ khác; dừng đăng nhập.')
            password = page.locator('input[type="password"]')
            if password.count():
                progress('fill_login_form')
                form = page.locator('form').filter(has=password).first
                form.locator('input[type="text"], input[type="email"]').first.fill(login['username'])
                password.first.fill(login['password'])
                submit = form.locator('button[type="submit"], input[type="submit"]')
                if submit.count():
                    submit.first.click()
                else:
                    password.first.press('Enter')
            try:
                progress('wait_login_success')
                page.get_by_role('link', name='Báo cáo', exact=True).wait_for(state='visible', timeout=45000)
            except Exception:
                raise TrackingError('Đăng nhập chưa thành công hoặc cần xác nhận/CAPTCHA. Kiểm tra tài khoản trên Tracking.vn.') from None
            del login
            menu = page.get_by_role('link', name='Báo cáo', exact=True)
            progress('open_reports_menu')
            report_link = page.get_by_role('link', name='Báo cáo km theo ngày', exact=True)
            for attempt in range(3):
                dismiss_report_notice(page)
                if not report_link.is_visible():
                    menu.click()
                try:
                    report_link.click(timeout=5000)
                    break
                except Exception:
                    if attempt == 2:
                        raise
            vehicle = page.locator('#ddlVehicle')
            progress('select_all_vehicles')
            vehicle.wait_for(state='attached')
            button = page.get_by_role('button', name=re.compile(r'Không lựa chọn|All selected|selected', re.I)).first
            if 'All selected' not in button.inner_text():
                button.click()
                page.get_by_text('Chọn tất cả', exact=True).click()
                button.click()
            available = vehicle.locator('option').count()
            selected = vehicle.locator('option:checked').count()
            if not available or selected != available:
                raise TrackingError('Chưa chọn đủ tất cả phương tiện.')
            display_date = dt.date.fromisoformat(report_date).strftime('%d/%m/%Y')
            progress('set_report_dates')
            for selector in ['#txtFrom', '#txtTo']:
                page.locator(selector).fill(display_date)
                page.locator(selector).press('Tab')
            page.locator('#cbkSumDate').uncheck()
            page.locator('#cmdRun').click()
            progress('wait_report_table')
            table = page.locator('table').filter(has=page.locator('th').filter(has_text='Tổng Km(cả Km lỗi)')).first
            table.wait_for(state='visible')
            summary = page.get_by_text(re.compile(r'Tổng km bao gồm cả km thiếu do lỗi gps:')).first
            summary.wait_for(state='visible')
            total_text = summary.inner_text()
            total = parse_report_total(total_text)
            reports, pages = [], 0
            while pages < 100:
                progress('read_report_page_'+str(pages+1))
                rows = table.locator('tbody tr').evaluate_all('(rows)=>rows.map(r=>Array.from(r.querySelectorAll("td")).map(c=>c.innerText.trim())).filter(r=>r.length)')
                if not rows:
                    raise TrackingError('Trang báo cáo không có dữ liệu hợp lệ.')
                reports.extend(parse_rows(rows, report_date))
                pages += 1
                next_page = page.get_by_role('link', name='\uf04e', exact=True)
                if not next_page.count() or not next_page.first.is_visible():
                    break
                old = table.inner_text()
                next_page.first.click()
                progress('wait_report_page_'+str(pages+1))
                page.wait_for_function('(old)=>Array.from(document.querySelectorAll("table")).some(t=>t.innerText.includes("Tổng Km(cả Km lỗi)")&&t.innerText!==old)', arg=old)
            else:
                raise TrackingError('Vượt giới hạn số trang báo cáo; dừng để kiểm tra.')
            capture = dict(provider='tracking.vn', precision='web-decimal', expectedCount=len(reports),
                           expectedTotalKm=total, reportDate=report_date, selectedVehicles=selected, reports=reports)
            print(json.dumps(dict(reportRows=len(reports), expectedKm=total, rowSum=round(sum(r['totalKm'] for r in reports), 3))), flush=True)
            verify_capture(capture)
            return capture
        except Exception:
            # Diagnostics only after successful login; never capture the login/password form.
            if CURRENT_STAGE in ('open_reports_menu', 'select_all_vehicles', 'set_report_dates', 'wait_report_table'):
                try:
                    page.screenshot(path=str(PRIVATE / 'report-error.png'))
                except Exception:
                    pass
            raise
        finally:
            browser.close()

def run(report_date):
    PRIVATE.mkdir(exist_ok=True)
    import msvcrt
    with (PRIVATE / 'run.lock').open('a+b') as lock:
        lock.seek(0); lock.write(b'0'); lock.flush(); lock.seek(0)
        try:
            msvcrt.locking(lock.fileno(), msvcrt.LK_NBLCK, 1)
        except OSError:
            raise TrackingError('Đã có một lượt đồng bộ đang chạy.') from None
        try:
            capture = collect(report_date, credentials())
            count = publish(capture)
            (PRIVATE / f'capture-{report_date}.json').write_text(json.dumps(capture, ensure_ascii=False), encoding='utf-8')
            return count
        finally:
            lock.seek(0); msvcrt.locking(lock.fileno(), msvcrt.LK_UNLCK, 1)

def main():
    if hasattr(sys.stdout, 'reconfigure'):
        sys.stdout.reconfigure(encoding='utf-8', errors='replace')
    parser = argparse.ArgumentParser()
    parser.add_argument('--date', default=yesterday())
    parser.add_argument('--check-env', action='store_true')
    args = parser.parse_args()
    if args.check_env:
        from importlib.metadata import version
        chrome = Path(os.environ.get('PROGRAMFILES', 'C:/Program Files')) / 'Google/Chrome/Application/chrome.exe'
        print(json.dumps(dict(python=sys.executable, playwright=version('playwright'), chrome=chrome.exists())))
        return 0 if chrome.exists() else 1
    day = dt.date.fromisoformat(args.date)
    if day >= dt.datetime.now(VIETNAM).date():
        raise TrackingError('Chỉ lấy báo cáo của ngày đã kết thúc.')
    PRIVATE.mkdir(exist_ok=True)
    try:
        count = run(args.date)
        status = dict(ok=True, date=args.date, rows=count, time=dt.datetime.now(VIETNAM).isoformat())
    except Exception as error:
        # Never log browser exception text: it can include a filled password.
        status = dict(ok=False, date=args.date, message=str(error) if isinstance(error, TrackingError) else
                      'Lỗi tại bước '+CURRENT_STAGE+' ('+type(error).__name__+').', stage=CURRENT_STAGE,
                      time=dt.datetime.now(VIETNAM).isoformat())
    (PRIVATE / 'status.json').write_text(json.dumps(status, ensure_ascii=False, indent=2), encoding='utf-8')
    print(json.dumps(status, ensure_ascii=False))
    return 0 if status['ok'] else 1

if __name__ == '__main__':
    sys.exit(main())
