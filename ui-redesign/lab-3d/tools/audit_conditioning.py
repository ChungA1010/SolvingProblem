"""Summarize PHM training signals during the team's main-polish segment.

The pressure/slurry segment and timestamp deduplication follow the team
preprocessing script in preprocessed_audit_source. Counts describe recorded
signals; they do not establish mechanical conditioner contact or timing.
"""

import argparse
import csv
import json
from collections import Counter, defaultdict
from pathlib import Path
from statistics import median


def summarize(directory):
    files = sorted(directory.glob('*.csv'))
    if not files:
        raise ValueError(f'No training CSVs found: {directory}')

    seen = set()
    groups = defaultdict(list)
    chamber_min = {}
    rows = 0
    for file in files:
        with file.open(newline='', encoding='utf-8-sig') as stream:
            for row in csv.DictReader(stream):
                rows += 1
                wafer = (row['WAFER_ID'], row['STAGE'])
                stamp = float(row['TIMESTAMP'])
                timestamp_key = (*wafer, stamp)
                if timestamp_key in seen:
                    continue
                seen.add(timestamp_key)
                chamber = float(row['CHAMBER'])
                chamber_min[wafer] = min(chamber, chamber_min.get(wafer, chamber))
                if chamber in (1, 4):
                    groups[wafer].append((stamp, float(row['MAIN_OUTER_AIR_BAG_PRESSURE']),
                                          float(row['SLURRY_FLOW_LINE_C']), row['DRESSING_WATER_STATUS'],
                                          float(row['USAGE_OF_DRESSER']), float(row['USAGE_OF_DRESSER_TABLE'])))

    by_recipe = defaultdict(Counter)
    statuses = defaultdict(Counter)
    outside = Counter()
    for wafer, trace in groups.items():
        peak = max(row[1] for row in trace)
        if peak <= 0:
            continue
        plateau = median(row[1] for row in trace if row[1] > 0.5 * peak)
        on_pressure = [row for row in trace if abs(row[1] - plateau) <= 0.02 * plateau]
        if not on_pressure:
            continue
        flow = median(row[2] for row in on_pressure)
        segment = [row for row in on_pressure if row[2] > 0.5 * flow]
        if not segment:
            continue
        recipe = 'A123' if chamber_min[wafer] <= 3 else wafer[1] + '456'
        counts = by_recipe[recipe]
        counts['wafers'] += 1
        counts['rows'] += len(segment)
        status = {row[3] for row in segment}
        statuses[recipe].update(row[3] for row in segment)
        counts['wafers_status_1'] += int(any(float(value) == 1 for value in status))
        counts['wafers_status_changes'] += int(len(status) > 1)
        counts['wafers_dresser_count_changes'] += int(max(row[4] for row in segment) - min(row[4] for row in segment) > 1e-8)
        counts['wafers_dresser_table_count_changes'] += int(max(row[5] for row in segment) - min(row[5] for row in segment) > 1e-8)
        timestamps = {row[0] for row in segment}
        outside.update(row[3] for row in trace if row[0] not in timestamps)

    return {
        'files': len(files), 'raw_rows': rows, 'unique_wafer_stage_timestamp_rows': len(seen),
        'wafer_stage_groups': len(chamber_min), 'polishing_chamber_groups': len(groups),
        'main_polish': {recipe: {**counts, 'status_row_counts': dict(statuses[recipe])}
                        for recipe, counts in sorted(by_recipe.items())},
        'outside_main_polish_status_row_counts_in_groups_with_segments': dict(outside),
    }


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('training', type=Path, help='Directory of PHM CMP training CSVs')
    args = parser.parse_args()
    print(json.dumps(summarize(args.training), indent=2, sort_keys=True))
