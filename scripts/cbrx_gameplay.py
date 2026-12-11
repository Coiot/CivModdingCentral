"""Load the Season 5 content used by the Tech Tree and its wonder portraits."""
import sys


def load_gameplay(gameplay, data):
    sys.path.insert(0, str(gameplay / "More Wonders (Coiot Edit)/tests"))
    from support import dbtools, seed

    db, schema = seed(data, content=True)
    for name in ("More Wonders (Coiot Edit)", "Religion Expansion (Coiot Edit)",
                 "CBRX Gameplay Changes", "JFD's Gameplay - Workforces (CBR Version) (v 1)",
                 "JFD's Rise to Power (Coiot Edit)"):
        dbtools.apply_mod(db, schema, gameplay / name)
    return db
