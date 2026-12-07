import sqlite3
import json

con = sqlite3.connect('/opt/n8n/data/database.sqlite')
cur = con.cursor()

row = cur.execute("SELECT data FROM execution_data WHERE executionId = 10163;").fetchone()
if row:
    raw = row[0]
    data = json.loads(raw)
    for idx, item in enumerate(data):
        if isinstance(item, str) and ("error" in item.lower() or "exception" in item.lower() or "fail" in item.lower()):
            print(f"[{idx}] {item[:300]}")
con.close()
