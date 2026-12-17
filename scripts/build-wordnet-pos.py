"""Generate a parts-of-speech-only index from Princeton WordNet 3.0."""
import re
import sys
from pathlib import Path

root = Path(sys.argv[1])
target = Path(__file__).resolve().parents[1] / "public" / "wordnet-pos"
tags = {}

def add(term, bit):
    if re.fullmatch(r"[a-z][a-z_'-]{0,79}", term):
        tags[term] = tags.get(term, 0) | bit

for n, category in enumerate(("noun", "verb", "adj", "adv")):
    for line in (root / "dict" / f"index.{category}").read_text(encoding="utf-8").splitlines():
        if line and not line[0].isspace():
            add(line.split()[0], 1 << n)
    for line in (root / "dict" / f"{category}.exc").read_text(encoding="utf-8").splitlines():
        if line.strip():
            add(line.split()[0], 1 << n)

target.mkdir(parents=True, exist_ok=True)
(target / "LICENSE.txt").write_bytes((root / "LICENSE").read_bytes())
shards = {letter: [] for letter in "abcdefghijklmnopqrstuvwxyz"}
for word, bits in sorted(tags.items()):
    shards[word[0]].append(f"{word} {bits:x}\n")
for letter, rows in shards.items():
    (target / f"{letter}.txt").write_text("".join(rows), encoding="utf-8")
