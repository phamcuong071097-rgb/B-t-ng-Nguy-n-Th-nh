import json
from pathlib import Path
import tempfile
import unittest
from tracking_worker import parse_rows, parse_report_total, publish, TrackingError, verify_capture

class WorkerTests(unittest.TestCase):
    def test_summary_number_formats(self):
        for text in ['Tổng km: 8,176.42 km', 'Tổng km: 8.176,42 km', 'Tổng km: 8176,42 km', 'Tổng km: 8 176,42 km']:
            self.assertEqual(parse_report_total(text), 8176.42)
        self.assertEqual(parse_report_total('Tổng km di chuyển: 8,147.91 km trong 307.89 giờ. Tổng km thiếu do lỗi gps: 28.51 km. Tổng km bao gồm cả km thiếu do lỗi gps: 8,176.42 km'),8176.42)
    def capture(self):
        rows=[['50F09144','30/11/2026','138.73','4.1','','50','','','138.73','']]
        return dict(provider='tracking.vn',precision='web-decimal',expectedCount=1,expectedTotalKm=138.73,
                    reports=parse_rows(rows,'2026-11-30'))

    def test_decimal_and_source_date(self):
        data=self.capture()
        self.assertEqual(data['reports'][0]['totalKm'],138.73)
        self.assertIsNone(data['reports'][0]['errorKm'])
        with self.assertRaises(TrackingError):
            parse_rows([['X','01/12/2026','1','1','','1','','','1','']], '2026-11-30')

    def test_publish_idempotent_conflicts_preserve_original(self):
        with tempfile.TemporaryDirectory(prefix='btnt-worker-') as folder:
            publish(self.capture(),folder)
            publish(self.capture(),folder)
            original=(Path(folder)/'tracking_inbox.json').read_text('utf-8')
            self.assertEqual(len(json.loads(original)['reports']),1)
            modified=self.capture()
            modified['expectedTotalKm']=139
            modified['reports'][0]['totalKm']=139
            with self.assertRaises(TrackingError):
                publish(modified,folder)
            self.assertEqual((Path(folder)/'tracking_inbox.json').read_text('utf-8'),original)

    def test_reject_incomplete_pages_and_wrong_totals(self):
        data=self.capture()
        data['expectedTotalKm']=100
        with self.assertRaises(TrackingError):verify_capture(data)
        data=self.capture()
        data['reports']*=2
        data['expectedCount']=2
        with self.assertRaises(TrackingError):verify_capture(data)

    def test_actual_verified_capture_compatible_with_existing_inbox(self):
        data=json.loads((Path(__file__).parent.parent/'outputs/tracking/2026-11-30.capture.json').read_text('utf-8'))
        verify_capture(data)
        with tempfile.TemporaryDirectory(prefix='btnt-worker-') as folder:
            self.assertEqual(publish(data,folder),101)
            saved=json.loads((Path(folder)/'tracking_inbox.json').read_text('utf-8'))
            self.assertEqual(saved['reports'][0]['totalKm'],138.73)

if __name__=='__main__':unittest.main()
