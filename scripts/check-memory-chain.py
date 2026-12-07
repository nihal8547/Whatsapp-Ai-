import sqlite3
import json

con = sqlite3.connect('/opt/n8n/data/database.sqlite')
cur = con.cursor()

row = cur.execute("SELECT nodes, connections FROM workflow_entity WHERE id = 'LN1zL3HaG5JLmEHJ'").fetchone()
nodes = json.loads(row[0])
connections = json.loads(row[1])

print("Has Transcript targets:", connections.get("Has Transcript"))

for n in nodes:
    if "memory" in n.get("name", "").lower() or "summar" in n.get("name", "").lower():
        print("Node:", n.get("name"), n.get("type"))
        print("keys:", list(n.keys()))
        print("onError:", n.get("onError"))

con.close()
