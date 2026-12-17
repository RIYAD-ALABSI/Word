"""Build a gzip English gloss index from the first WordNet sense of each class."""
import gzip
import json
import re
import sys
from pathlib import Path

root = Path(sys.argv[1])
out = Path(__file__).resolve().parents[1] / "public" / "wordnet-definitions"
out.mkdir(parents=True, exist_ok=True)
words = {}
for i, part in enumerate(("noun", "verb", "adj", "adv")):
    glosses = {}
    for line in (root / "dict" / f"data.{part}").read_text().splitlines():
        if not line or not line[0].isdigit():
            continue
        data, text = line.split("|", 1)
        # WordNet appends quoted sample sentences after the gloss.
        gloss = re.split(r';\s*"', text.strip(), maxsplit=1)[0].strip()
        if gloss:
            glosses[data.split()[0]] = gloss
    entries = {}
    for line in (root / "dict" / f"index.{part}").read_text().splitlines():
        if not line or line[0].isspace():
            continue
        row = line.split()
        key = row[0]
        if re.fullmatch(r"[a-z][a-z_'-]{0,79}", key):
            gloss = glosses.get(row[6 + int(row[3])])
            if gloss:
                entries[key] = gloss
    for line in (root / "dict" / f"{part}.exc").read_text().splitlines():
        term, *roots = line.split()
        if re.fullmatch(r"[a-z][a-z_'-]{0,79}", term) and term not in entries:
            matches = {entries[base] for base in roots if base in entries}
            if len(matches) == 1:
                entries[term] = matches.pop()
    for key, gloss in entries.items():
        words.setdefault(key, {})[i] = gloss

# Deduplicate identical glosses within each shard, and map headwords to the indices.
for letter in 'abcdefghijklmnopqrstuvwxyz':
    glosses = {}
    keyed = {}
    for word in sorted(w for w in words if w.startswith(letter)):
        keyed[word] = [[i, glosses.setdefault(gloss, len(glosses))] for i, gloss in words[word].items()]
    data = json.dumps([list(glosses), keyed], separators=(',', ':'), ensure_ascii=False).encode()
    (out / f"{letter}.json.gz").write_bytes(gzip.compress(data, compresslevel=9, mtime=0))
