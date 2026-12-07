import sqlite3
import json

con = sqlite3.connect('/opt/n8n/data/database.sqlite')
cur = con.cursor()

row = cur.execute("SELECT nodes, connections FROM workflow_entity WHERE id = 'LN1zL3HaG5JLmEHJ'").fetchone()
nodes = json.loads(row[0])
connections = json.loads(row[1])

print("Find Chats To Summarize targets:", connections.get("Find Chats To Summarize"))

for n in nodes:
    if n.get("name") in ["Find Chats To Summarize", "Summarize Chat Memory", "Save Memory"]:
        print("\n--- Node:", n.get("name"), n.get("type"), "---")
        print("keys:", list(n.keys()))
        print("onError:", n.get("onError"))
        print("retryOnFail:", n.get("retryOnFail"))

con.close()
