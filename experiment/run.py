"""Reproduce the MASQuant linear-layer study on CPU. Requires only NumPy."""
from pathlib import Path
import os
for k in ('OPENBLAS_NUM_THREADS', 'MKL_NUM_THREADS', 'OMP_NUM_THREADS'):
    os.environ[k] = '1'
import csv
import json
import numpy as np

DEST = Path(__file__).resolve().parent
D, N, TRIALS = 64, 512, 12
RANKS = (0, 1, 2, 4, 6, 8, 12, 16, 24, 32, 48, 64)

def quant(x, bits, axis):
    """Symmetric signed fake quantization with one scale per row or column."""
    bound = 2**(bits-1) - 1
    step = np.maximum(np.max(np.abs(x), axis=axis, keepdims=True), 1e-12) / bound
    return np.clip(np.rint(x / step), -bound, bound) * step

def init(x, w):
    return np.sqrt(np.max(np.abs(x), axis=0) / np.max(np.abs(w), axis=1))

def error(y, pred):
    """Relative Frobenius norm as a percentage."""
    return 100 * np.linalg.norm(y - pred) / np.linalg.norm(y)

def factors(delta, a=None):
    if a is None:
        return np.linalg.svd(delta, full_matrices=False)
    # Eq. 23. This synthetic calibration matrix has full column rank.
    val, p = np.linalg.eigh(a.T @ a)
    assert val.min() > 0
    t = np.sqrt(val)[:, None] * p.T
    u, s, vt = np.linalg.svd(t @ delta, full_matrices=False)
    return np.linalg.solve(t, u), s, vt

def truncate(f, r):
    u, s, vt = f
    return (u[:, :r] * s[:r]) @ vt[:r]

def trial(seed):
    rng = np.random.default_rng(seed)
    w = rng.normal(size=(D, D)) / np.sqrt(D)
    text = rng.normal(size=(N, D))
    spread = np.geomspace(1, 24, D)
    # Six shared latent variables plus noise, with different channel ranges.
    b = rng.normal(size=(6, D)) / np.sqrt(6)
    def vision(basis):
        return (rng.normal(size=(N, 6)) @ basis + 0.18 * rng.normal(size=(N, D))) * spread

    calibration = vision(b)
    held = vision(b)
    shift = vision(rng.normal(size=(6, D)) / np.sqrt(6))
    st, sv = init(text, w), init(calibration, w)
    base = quant(st[:, None] * w, 4, axis=0)
    delta = sv[:, None] * w - base
    a = calibration / sv
    assert np.allclose(a @ (base + delta), calibration @ w)
    regular, white = factors(delta), factors(delta, a)
    rows = []
    for r in RANKS:
        simple, cmc = truncate(regular, r), truncate(white, r)
        # Eq. 26 is a weight-only result for the calibration distribution.
        left = np.linalg.norm(a @ (delta - cmc))
        assert np.isclose(left, np.linalg.norm(white[1][r:]), atol=1e-9)
        assert left <= np.linalg.norm(a @ (delta - simple)) + 1e-9
        for split, x in [('calibration', calibration), ('holdout', held), ('shift', shift)]:
            z = x / sv
            y = x @ w
            # Eq. 29. Only the main path rounds activations on the W4A8 splits.
            main = (z if split == 'calibration' else quant(z, 8, axis=1)) @ base
            rows.append([seed, split, r, error(y, main + z @ simple), error(y, main + z @ cmc)])
    return rows

def run():
    rows = [row for seed in range(TRIALS) for row in trial(seed)]
    with (DEST / 'trials.csv').open('w', newline='', encoding='utf-8') as f:
        writer = csv.writer(f, lineterminator='\n')
        writer.writerow(['seed', 'split', 'rank', 'plain_error_pct', 'whitened_error_pct'])
        writer.writerows(row[:3] + [f'{v:.9f}' for v in row[3:]] for row in rows)
    data = {}
    for split in ('calibration', 'holdout', 'shift'):
        series = []
        for r in RANKS:
            vals = np.array([row[3:] for row in rows if row[1:3] == [split, r]])
            assert vals.shape == (TRIALS, 2)
            avg, sd = vals.mean(axis=0), vals.std(axis=0, ddof=1)
            series.append([r, *np.round(avg, 6).tolist(), *np.round(sd, 6).tolist()])
        data[split] = series
        print(split, *series, sep='\n')
    chart = 'window.STUDY = ' + json.dumps(data, indent=2) + ';\n'
    (DEST / 'results.js').write_bytes(chart.encode('utf-8'))

if __name__ == '__main__':
    run()
