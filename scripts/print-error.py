import sqlite3
import json

con = sqlite3.connect('/opt/n8n/data/database.sqlite')
cur = con.cursor()

row = cur.execute("SELECT data FROM execution_data WHERE executionId = 10163;").fetchone()
if row:
    data = json.loads(row[0])
    first = data[0]
    print("first['resultData']:", repr(first.get("resultData"))[:500])
con.close()
