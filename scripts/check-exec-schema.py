import sqlite3

con = sqlite3.connect('/opt/n8n/data/database.sqlite')
cur = con.cursor()

tables = cur.execute("SELECT name FROM sqlite_master WHERE type='table';").fetchall()
print("Tables:", [t[0] for t in tables])

cols = cur.execute("PRAGMA table_info(execution_entity);").fetchall()
print("execution_entity columns:", [c[1] for c in cols])

if "execution_data" in [t[0] for t in tables]:
    ed_cols = cur.execute("PRAGMA table_info(execution_data);").fetchall()
    print("execution_data columns:", [c[1] for c in ed_cols])
    row = cur.execute("SELECT data FROM execution_data WHERE executionId = 10163;").fetchone()
    if row:
        print("Found in execution_data, length:", len(row[0]))
con.close()
