"""Read the religion, atlas and English localization data from one Civ V pack."""
import json
import re
import sqlite3
import sys
import xml.etree.ElementTree as ET
from pathlib import Path

from religion_alphas import write_sheet


def statements(text):
    start = 0
    for end in re.finditer(';', text):
        statement = text[start:end.end()]
        if sqlite3.complete_statement(statement):
            start = end.end()
            # Strip leading comments only. SQL literals can contain comment delimiters.
            yield re.sub(r'^(?:\s+|--[^\n]*(?:\n|$)|/\*[\s\S]*?\*/)+', '', statement)


def read_pack(folder):
    manifest = ET.parse(next(folder.glob('*.modinfo')))
    actions = [a.text.replace('\\', '/') for a in manifest.findall('.//UpdateDatabase')]
    db = sqlite3.connect(':memory:')
    db.row_factory = sqlite3.Row
    db.executescript('''
        CREATE TABLE Religions (Type TEXT PRIMARY KEY, Description TEXT, Civilopedia TEXT,
            IconAtlas TEXT, PortraitIndex INTEGER, IconString TEXT, sourceFile TEXT);
        CREATE TABLE IconTextureAtlases (Atlas TEXT, IconSize INTEGER, Filename TEXT,
            IconsPerRow INTEGER, IconsPerColumn INTEGER, PRIMARY KEY (Atlas, IconSize));
        CREATE TRIGGER source_insert AFTER INSERT ON Religions BEGIN
            UPDATE Religions SET sourceFile = current_file() WHERE Type = NEW.Type;
        END;
        CREATE TRIGGER source_update AFTER UPDATE OF Description, Civilopedia, IconAtlas, PortraitIndex, IconString
        ON Religions BEGIN UPDATE Religions SET sourceFile = current_file() WHERE Type = NEW.Type; END;
    ''')
    texts = {}
    db.create_function('current_file', 0, lambda: action)
    for action in actions:
        file = folder / action
        if file.suffix.lower() == '.sql':
            for sql in statements(file.read_text(encoding='utf-8-sig')):
                if re.match(r'INSERT\s+(?:OR\s+\w+\s+)?INTO\s+(?:Religions|IconTextureAtlases)\b'
                            r'|UPDATE\s+Religions\s+SET\s+(?:Description|Civilopedia|IconAtlas|PortraitIndex|IconString)\b|DELETE\s+FROM\s+Religions\b', sql, re.I):
                    db.execute(sql)
        elif file.suffix.lower() == '.xml':
            content = file.read_bytes()
            if b'<Language_en_US' not in content:
                continue
            for row in ET.fromstring(content).findall('Language_en_US/*'):
                tag = row.get('Tag') or row.findtext('Tag')
                text = row.get('Text') or row.findtext('Text')
                if row.tag in ('Row', 'Replace') and tag and text:
                    texts[tag] = text.replace('[NEWLINE]', '\n').strip()

    rows = db.execute('''SELECT Type AS type, Description AS descriptionKey, Civilopedia AS civilopediaKey,
        IconAtlas AS iconAtlas, PortraitIndex AS portraitIndex, IconString AS iconString, sourceFile FROM Religions''')
    religions = [dict(row) for row in rows]
    atlases = {}
    for row in db.execute('''SELECT Atlas, IconSize AS size, Filename AS filename, IconsPerRow AS iconsPerRow,
            IconsPerColumn AS iconsPerColumn FROM IconTextureAtlases
            WHERE Atlas IN (SELECT IconAtlas FROM Religions) ORDER BY IconSize'''):
        entry = dict(row)
        atlases.setdefault(entry.pop('Atlas'), []).append(entry)
    tags = {r[field] for r in religions for field in ('descriptionKey', 'civilopediaKey')}
    return dict(religions=religions, atlases=atlases, texts={t: texts[t] for t in tags if t in texts})


if __name__ == '__main__':
    folder = Path(sys.argv[1])
    data = read_pack(folder)
    data['alphaSheet'] = write_sheet(folder, data['religions'], data['atlases'], Path(sys.argv[2]))
    print(json.dumps(data))
