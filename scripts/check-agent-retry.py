import sqlite3
import json

con = sqlite3.connect('/opt/n8n/data/database.sqlite')
cur = con.cursor()

row = cur.execute("SELECT nodes FROM workflow_entity WHERE id = 'LN1zL3HaG5JLmEHJ'").fetchone()
nodes = json.loads(row[0])

for n in nodes:
    if n.get("name") == "WhatsApp AI Agent":
        print("WhatsApp AI Agent:")
        print("retryOnFail:", n.get("retryOnFail"))
        print("maxTries:", n.get("maxTries"))
        print("waitBetweenTries:", n.get("waitBetweenTries"))
        print("keys:", list(n.keys()))

con.close()
