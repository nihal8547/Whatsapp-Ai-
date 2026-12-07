import sqlite3
import json

con = sqlite3.connect('/opt/n8n/data/database.sqlite')
cur = con.cursor()

row = cur.execute("SELECT nodes, connections FROM workflow_entity WHERE id = 'LN1zL3HaG5JLmEHJ'").fetchone()
nodes = json.loads(row[0])
connections = json.loads(row[1])

for n in nodes:
    if "gemini" in n.get("type", "").lower() or "model" in n.get("type", "").lower() or "ai_languageModel" in str(connections).lower():
        if "model" in n.get("name", "").lower() or "gemini" in n.get("name", "").lower() or "chat" in n.get("name", "").lower():
            print("Found model node:", n.get("name"), n.get("type"))
            print("Parameters:", json.dumps(n.get("parameters", {}), indent=2))
            print("Node keys:", list(n.keys()))
            if "onError" in n:
                print("onError:", n["onError"])
            if "retryOnFail" in n:
                print("retryOnFail:", n["retryOnFail"])

con.close()
