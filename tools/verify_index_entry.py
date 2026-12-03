"""Read-only smoke check of the canonical production entry and retired endpoints."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import json
root=Path(__file__).resolve().parents[1]
with sync_playwright() as p:
    browser=p.chromium.launch(channel='chrome',headless=True)
    page=browser.new_page()
    page.goto((root/'frontend/index.html').as_uri())
    page.wait_for_url('http://127.0.0.1:5001/login.html')
    page.locator('#login button[type=submit]').wait_for()
    assert page.request.get('http://127.0.0.1:5001/quick-entry.html').status==410
    assert page.request.get('http://127.0.0.1:5001/api/shared').status==401
    assert not (root/'demo.html').exists()
    assert not (root/'frontend/demo.html').exists()
    print(json.dumps({'fileIndexOpensLogin':True,'loginRequired':True,'retiredDemoDisabled':True,'singleIndexFile':True}))
    browser.close()
