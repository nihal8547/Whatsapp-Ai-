import sqlite3
import json

con = sqlite3.connect('/opt/n8n/data/database.sqlite')
cur = con.cursor()

row = cur.execute("SELECT data FROM execution_entity WHERE id = 10163;").fetchone()
if row:
    data = json.loads(row[0])
    print("Result data keys:", list(data.get("resultData", {}).keys()))
    print("Error:", json.dumps(data.get("resultData", {}).get("error", {}), indent=2))
    last_node = data.get("resultData", {}).get("lastNodeExecuted")
    print("Last node executed:", last_node)
else:
    print("Execution 10163 not found in DB")

con.close()
