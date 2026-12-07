import sqlite3
import json

con = sqlite3.connect('/opt/n8n/data/database.sqlite')
cur = con.cursor()

row = cur.execute("SELECT connections FROM workflow_entity WHERE id = 'LN1zL3HaG5JLmEHJ'").fetchone()
connections = json.loads(row[0])

print("Every 30 Minutes targets:", connections.get("Every 30 Minutes"))
con.close()
