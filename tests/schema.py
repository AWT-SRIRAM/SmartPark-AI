import sqlite3, pathlib
db=sqlite3.connect(':memory:')
db.execute("PRAGMA foreign_keys=ON")
for f in ['migrations/0001_schema.sql','seeds/demo.sql','seeds/demo.sql']:
    db.executescript(pathlib.Path('backend',f).read_text())
assert db.execute('select count(*) from parking_slots').fetchone()[0]==72
assert db.execute('select count(*) from parking_history where available+occupied=23').fetchone()[0]==72
assert not db.execute('pragma foreign_key_check').fetchall()
try:
    db.execute("update parking_slots set zone='D'")
    raise AssertionError('foreign key bypass')
except sqlite3.IntegrityError: pass
print("Schema, foreign keys and repeatable seed passed")
