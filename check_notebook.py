"""Run the trusted local notebook and cross-check every aggregate against the JS study."""
import json
from pathlib import Path

root = Path(__file__).resolve().parent
notebook = json.loads((root / 'CareLedger.ipynb').read_text(encoding='utf-8'))
context = {}
for cell in notebook['cells']:
    if cell['cell_type'] == 'code':
        assert not cell['outputs']
        exec(compile(''.join(cell['source']), cell['id'], 'exec'), context)
scenarios = json.loads((root / 'results.json').read_text(encoding='utf-8'))['scenarios']
assert context['totals'] == {k: v['totals'] for k, v in scenarios.items()}
print('All Python campaign totals match the JS report.')
