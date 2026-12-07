import sqlite3
import json

con = sqlite3.connect('/opt/n8n/data/database.sqlite')
cur = con.cursor()

row = cur.execute("SELECT nodes FROM workflow_entity WHERE id = 'LN1zL3HaG5JLmEHJ'").fetchone()
nodes = json.loads(row[0])

for n in nodes:
    if "trigger" in n.get("type", "").lower() or "schedule" in n.get("type", "").lower() or "cron" in n.get("type", "").lower():
        print("Trigger node:", n.get("name"), n.get("type"))
        print("Parameters:", json.dumps(n.get("parameters", {}), indent=2))

con.close()
