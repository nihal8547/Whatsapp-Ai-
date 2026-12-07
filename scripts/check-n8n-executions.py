import sqlite3
import json

con = sqlite3.connect('/opt/n8n/data/database.sqlite')
cur = con.cursor()

print("=== RECENT N8N EXECUTIONS ===")
rows = cur.execute("""
    SELECT id, workflowId, status, mode, startedAt, stoppedAt
    FROM execution_entity
    ORDER BY startedAt DESC
    LIMIT 15;
""").fetchall()

for r in rows:
    print(r)

print("\n=== RECENT FAILED EXECUTIONS (IF ANY) ===")
failed = cur.execute("""
    SELECT id, workflowId, status, startedAt
    FROM execution_entity
    WHERE status != 'success'
    ORDER BY startedAt DESC
    LIMIT 5;
""").fetchall()

for f in failed:
    print("FAILED:", f)

con.close()
