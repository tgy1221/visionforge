import { test } from 'node:test';
import assert from 'node:assert/strict';
import { missingText } from './copy-diff.mjs';

test('restructured markup with the same text is not missing', () => {
  const a = '<body><div><p>Two service lines.<br/>Honest pricing.</p></div></body>';
  const b = '<body><section><h2>Two service lines. <span>Honest pricing.</span></h2></section></body>';
  assert.deepEqual(missingText(a, b), []);
});

test('a dropped sentence is reported', () => {
  assert.deepEqual(missingText('<body><p>RM 4,500 per build</p><p>Kept</p></body>', '<body><p>Kept</p></body>'), [
    'RM 4,500 per build',
  ]);
});

test('ignores script/style text, emoji-only chunks and whitespace/entity differences', () => {
  const a = '<body><script>var x = 1</script><span>⚙️</span><p>Malaysia &amp; USA</p></body>';
  assert.deepEqual(missingText(a, '<body><p>Malaysia  &  USA</p></body>'), []);
});

test('leading and trailing decoration symbols are not copy', () => {
  const a = '<body><p>⏱ 5–7 days delivery</p><ul><li>• Data audit + baseline benchmarking</li></ul></body>';
  const b = '<body><p>5–7 days delivery</p><ul><li>Data audit + baseline benchmarking</li></ul></body>';
  assert.deepEqual(missingText(a, b), []);
});

test('changed words inside a chunk are still reported', () => {
  assert.deepEqual(missingText('<body><p>• RM 4,500 per build</p></body>', '<body><p>RM 4,900 per build</p></body>'), [
    'RM 4,500 per build',
  ]);
});

test('text-transform is not a difference: case of the new text must match exactly', () => {
  assert.deepEqual(missingText('<body><p>Research-grade</p></body>', '<body><p>RESEARCH-GRADE</p></body>'), [
    'Research-grade',
  ]);
});
