"""Build the local chemical supplements from the pinned NIEHS OPERA archive."""

import csv
import hashlib
import io
import json
import re
import sys
from collections import defaultdict
from decimal import Decimal
from pathlib import Path
from zipfile import ZipFile


ROOT = Path(__file__).resolve().parent
ARCHIVE_SHA256 = "9dc5d6387201df0f66e9472b034aeaa09ef7a47f705b9b5f50d7c9af8a1aadc3"
SOURCE = "https://github.com/NIEHS/OPERA/blob/22f4db60e38548f03921c44aecc84eb1b792e955/OPERA_Data.zip"
DATASETS = {
    "BP": ("boilingPoint", "C", -273.15, 1500, " °C（原数据未列压力）"),
    "MP": ("meltingPoint", "C", -273.15, 1500, " °C"),
    "LogP": ("logp", "Log units", -25, 50, ""),
}


def cas_number(value):
    cas = re.sub(r"-0([0-9])$", r"-\1", (value or "").strip())
    if re.fullmatch(r"[0-9]{2,7}-[0-9]{2}-[0-9]", cas):
        digits = cas.replace("-", "")
        if sum(i * int(digit) for i, digit in enumerate(digits[-2::-1], 1)) % 10 == int(digits[-1]):
            return cas
    return None


def read_archive(archive, requested):
    matches = defaultdict(list)
    for dataset, (field, unit, minimum, maximum, suffix) in DATASETS.items():
        with archive.open(f"{dataset}_2.9_update.csv") as raw:
            for row in csv.DictReader(io.TextIOWrapper(raw, encoding="utf-8-sig")):
                cas = cas_number(row["CASRN"])
                if cas not in requested:
                    continue
                aliases = [v for k, v in row.items() if k.startswith("CASRN_Arr[") and v]
                sid = row["DSSTOX_SUBSTANCE_ID"]
                if (
                    row["QC_LEVEL"] not in ("DSSTox_High", "Public_High_CAS")
                    or aliases != [cas]
                    or not sid
                    or sid != row["DSSTOX_SUBSTANCE_ID_Arr[0]"]
                    or row["Number of connected components"] != "1"
                    or row["Salt_Solvent_ID"] != "0"
                    or "." in row["Original_SMILES"]
                ):
                    continue
                inchi = row["InChI_Code_QSARr"]
                formula_match = re.match(r"InChI=1S?/((?:[A-Z][a-z]?[0-9]*)+)(?:/|$)", inchi)
                key = row["InChI Key_QSARr"]
                if not formula_match or re.search(r"/[qpi]", inchi) or not key.endswith("-N"):
                    continue
                value = Decimal(row["value_point_estimate"]) if row["unit"] == unit and row["value_point_estimate"] else None
                if value is None or not value.is_finite() or not minimum <= value <= maximum:
                    continue
                matches[cas].append((sid, key, formula_match[1], row["PREFERRED_NAME"].strip(), field, value, suffix))
    return matches


def build(path):
    with path.open("rb") as raw:
        if hashlib.file_digest(raw, "sha256").hexdigest() != ARCHIVE_SHA256:
            raise ValueError("OPERA archive SHA-256 does not match the pinned version")
    chemicals = json.loads((ROOT / "investigation-reference.json").read_text(encoding="utf-8"))["chemicals"]
    requested = {cas for row in chemicals if (cas := cas_number(row["casNo"]))}
    with ZipFile(path) as archive:
        matches = read_archive(archive, requested)
    output = []
    for cas, records in sorted(matches.items()):
        if len({entry[:3] for entry in records}) != 1:
            continue
        values = {"mf": records[0][2]}
        names = {entry[3] for entry in records if entry[3]}
        if len(names) == 1:
            values["nameEn"] = names.pop()
        properties = {}
        for field, *_ in DATASETS.values():
            candidates = {entry[5:] for entry in records if entry[4] == field}
            if len(candidates) == 1:
                properties[field] = candidates.pop()
        if "boilingPoint" in properties and "meltingPoint" in properties:
            if properties["boilingPoint"][0] <= properties["meltingPoint"][0]:
                del properties["boilingPoint"]
                del properties["meltingPoint"]
        values.update({field: f"{value:f}{suffix}" for field, (value, suffix) in properties.items()})
        output.append({"cas": cas, "sources": [{
            "label": "NIEHS OPERA 2.9 · 物性训练资料汇总",
            "url": SOURCE,
            "values": values,
        }]})
    serialized = ",\n".join("  " + json.dumps(item, ensure_ascii=False) for item in output)
    (ROOT / "chemical-physprop-supplements.json").write_text(f"[\n{serialized}\n]\n", encoding="utf-8")
    print(f"{len(output)} CAS entries")


if __name__ == "__main__":
    build(Path(sys.argv[1]))
