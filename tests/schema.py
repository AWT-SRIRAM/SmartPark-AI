import sqlite3, pathlib

db = sqlite3.connect(":memory:")
db.execute("PRAGMA foreign_keys=ON")
for f in ["migrations/0001_schema.sql", "seeds/demo.sql", "seeds/demo.sql"]:
    db.executescript(pathlib.Path("backend", f).read_text())
assert db.execute("select count(*) from parking_slots").fetchone()[0] == 96
assert (
    db.execute(
        "select count(*) from parking_history where available+occupied=23"
    ).fetchone()[0]
    == 96
)
assert not db.execute("pragma foreign_key_check").fetchall()
try:
    db.execute("update parking_slots set zone='D'")
    raise AssertionError("foreign key bypass")
except sqlite3.IntegrityError:
    pass
for i, role in enumerate(("student", "faculty", "admin"), 1):
    db.execute(
        "INSERT INTO users(id,email,name,password_hash,role) VALUES(?,?,'Demo','unused',?)",
        (i, role + "@example.invalid", role),
    )
for path in sorted(pathlib.Path("backend/migrations").glob("*.sql"))[1:]:
    db.executescript(path.read_text(encoding="utf8"))
assert db.execute(
    "SELECT count(*) FROM users WHERE campus_role IS NULL"
).fetchone() == (3,)
assert db.execute("SELECT count(*) FROM parking_slots").fetchone() == (96,)
db.execute(
    "INSERT INTO parking_zones(id,name,x,y,capacity,measured,seen) VALUES('Z','Demo',1,1,1,0,unixepoch())"
)
for i in (1, 2):
    db.execute(
        "INSERT INTO identity_verifications(user_id,status,revision,submitted,expires) VALUES(?,'approved',?,unixepoch(),unixepoch()+4000)",
        (i, str(i)),
    )
    db.execute("INSERT INTO vehicles VALUES(?,?,'unused','two')", (i, str(i)))


def reserve(i):
    db.execute(
        "INSERT INTO reservations(id,user_id,vehicle,kind,zone,start,finish,deadline,status) VALUES(?,?,?,'two','Z',unixepoch(),unixepoch()+3600,unixepoch()+600,'approved')",
        (str(i), i, str(i)),
    )


def blocked():
    try:
        reserve(2)
    except sqlite3.IntegrityError as err:
        assert "capacity unavailable" in str(err), err
    else:
        raise AssertionError("overbooked")


reserve(1)
blocked()
db.execute("UPDATE parking_passes SET used=unixepoch()")
db.execute("UPDATE parking_zones SET measured=1 WHERE id='Z'")
db.execute("UPDATE reservations SET status='leaving'")
db.execute("UPDATE check_in_out SET exit=unixepoch()")
blocked()
db.execute("UPDATE parking_zones SET measured=0,seen=unixepoch() WHERE id='Z'")
assert db.execute("SELECT status FROM reservations").fetchone() == ("completed",)
db.execute("UPDATE parking_zones SET seen=NULL WHERE id='Z'")
blocked()
db.execute("UPDATE parking_zones SET seen=unixepoch() WHERE id='Z'")
reserve(2)
db.execute("UPDATE reservations SET deadline=unixepoch()-1 WHERE id='2'")
assert not db.execute("SELECT * FROM open_bookings").fetchall()
assert not db.execute("pragma foreign_key_check").fetchall()
print("PASS legacy users, seed, migration, capacity, expiry, checkout and stale counts")
