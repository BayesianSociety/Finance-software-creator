#!/usr/bin/env python3
"""Compare holdings values between the two most recent periods per CIK."""

import csv
import json
import xml.etree.ElementTree as ET
from dataclasses import dataclass
from datetime import datetime
from pathlib import Path
from typing import Dict, Iterable, List, Optional, Tuple

BASE_DIR = Path(__file__).parent
DATA_DIR = BASE_DIR / "data"
OUTPUT_PATH = BASE_DIR / "period_comparison.csv"


@dataclass(frozen=True)
class HoldingKey:
    issuer: str
    cusip: str
    title: str
    put_call: str


def read_meta(meta_path: Path) -> Optional[Tuple[str, datetime]]:
    try:
        meta = json.loads(meta_path.read_text())
    except Exception:
        return None

    period = meta.get("period_of_report")
    if not period:
        return None

    try:
        period_dt = datetime.fromisoformat(period)
    except ValueError:
        return None

    return period, period_dt


def parse_value(raw: str) -> Optional[int]:
    if raw is None:
        return None
    raw = raw.strip()
    if not raw:
        return None
    try:
        return int(raw)
    except ValueError:
        try:
            return int(float(raw))
        except ValueError:
            return None


def local_name(tag: str) -> str:
    return tag.split("}", 1)[-1].lower()


def find_info_tables(root: ET.Element) -> List[ET.Element]:
    tables = root.findall(".//{*}infoTable")
    if tables:
        return tables

    fallback: List[ET.Element] = []
    for el in root.iter():
        child_tags = {local_name(c.tag) for c in el}
        if {"nameofissuer", "value"} <= child_tags:
            fallback.append(el)
    return fallback


def load_holdings(xml_path: Path) -> Dict[HoldingKey, int]:
    if not xml_path.exists():
        return {}

    data: Dict[HoldingKey, int] = {}
    try:
        root = ET.parse(xml_path).getroot()
    except Exception:
        return data

    for table in find_info_tables(root):
        fields: Dict[str, str] = {}
        for child in table:
            fields[local_name(child.tag)] = (child.text or "").strip()

        issuer = fields.get("nameofissuer", "")
        cusip = fields.get("cusip", "")
        title = fields.get("titleofclass", "")
        put_call = fields.get("putcall", "")
        value = parse_value(fields.get("value"))

        if not issuer or value is None:
            continue

        key = HoldingKey(issuer=issuer, cusip=cusip, title=title, put_call=put_call)
        data[key] = value
    return data


def gather_periods(cik_dir: Path) -> List[Tuple[str, datetime, Path]]:
    periods: List[Tuple[str, datetime, Path]] = []
    for period_dir in sorted(p for p in cik_dir.iterdir() if p.is_dir()):
        meta_path = period_dir / "meta.json"
        meta = read_meta(meta_path)
        if not meta:
            continue
        period, period_dt = meta
        periods.append((period, period_dt, period_dir))
    periods.sort(key=lambda x: x[1])
    return periods


def compare_latest_two(cik_dir: Path) -> List[Dict[str, object]]:
    periods = gather_periods(cik_dir)
    if len(periods) < 2:
        return []

    prev_period, _, prev_dir = periods[-2]
    latest_period, _, latest_dir = periods[-1]

    prev_holdings = load_holdings(prev_dir / "infotable.xml")
    latest_holdings = load_holdings(latest_dir / "infotable.xml")

    keys = set(prev_holdings.keys()) | set(latest_holdings.keys())

    rows: List[Dict[str, object]] = []
    for key in sorted(keys, key=lambda k: (k.issuer.lower(), k.cusip, k.title.lower(), k.put_call.lower())):
        prev_value = prev_holdings.get(key)
        latest_value = latest_holdings.get(key)
        delta = None
        if prev_value is not None or latest_value is not None:
            delta = (latest_value or 0) - (prev_value or 0)
        rows.append(
            {
                "cik": cik_dir.name,
                "latest_period": latest_period,
                "previous_period": prev_period,
                "issuer": key.issuer,
                "cusip": key.cusip,
                "title_of_class": key.title,
                "put_call": key.put_call or "",
                "previous_value": prev_value,
                "latest_value": latest_value,
                "delta": delta,
            }
        )
    return rows


def write_report(rows: Iterable[Dict[str, object]]) -> None:
    rows = list(rows)
    if not rows:
        OUTPUT_PATH.write_text(
            "cik,latest_period,previous_period,issuer,cusip,title_of_class,put_call,previous_value,latest_value,delta\n"
        )
        return

    with OUTPUT_PATH.open("w", newline="") as f:
        writer = csv.DictWriter(
            f,
            fieldnames=[
                "cik",
                "latest_period",
                "previous_period",
                "issuer",
                "cusip",
                "title_of_class",
                "put_call",
                "previous_value",
                "latest_value",
                "delta",
            ],
        )
        writer.writeheader()
        for row in rows:
            writer.writerow(row)


def main() -> None:
    if not DATA_DIR.exists():
        raise SystemExit(f"Data directory not found: {DATA_DIR}")

    all_rows: List[Dict[str, object]] = []
    for cik_dir in sorted(p for p in DATA_DIR.iterdir() if p.is_dir() and p.name.isdigit()):
        all_rows.extend(compare_latest_two(cik_dir))

    write_report(all_rows)
    print(f"Wrote {len(all_rows)} comparison rows to {OUTPUT_PATH}")


if __name__ == "__main__":
    main()
