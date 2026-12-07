import sqlite3
import json

DB_PATH = "/opt/n8n/data/database.sqlite"
WORKFLOW_ID = "LN1zL3HaG5JLmEHJ"

con = sqlite3.connect(DB_PATH)
cur = con.cursor()

row = cur.execute("SELECT nodes FROM workflow_entity WHERE id = ?", (WORKFLOW_ID,)).fetchone()
if not row:
    print("Workflow not found!")
    exit(1)

nodes = json.loads(row[0])

updated_count = 0
for n in nodes:
    if n.get("name") in ["Update Customer Memory", "Summarize Top Questions", "Save Customer Memory"]:
        print(f"Adding retry & error tolerance to node: {n.get('name')}")
        n["retryOnFail"] = True
        n["maxTries"] = 3
        n["waitBetweenTries"] = 3000
        n["onError"] = "continueRegularOutput"
        updated_count += 1

if updated_count > 0:
    cur.execute("UPDATE workflow_entity SET nodes = ?, updatedAt = CURRENT_TIMESTAMP WHERE id = ?",
                (json.dumps(nodes), WORKFLOW_ID))
    con.commit()
    print(f"Successfully updated {updated_count} nodes in workflow {WORKFLOW_ID}!")
else:
    print("No nodes matched for update.")

con.close()
