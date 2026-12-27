import { test } from 'node:test';
import assert from 'node:assert/strict';
import { getService, searchServices } from './catalog.mjs';

test('search with no arguments lists every package', () => {
  const { services } = searchServices({});
  assert.equal(services.length, 3);
});

test('search by niche filters to packages that serve it', () => {
  const { services } = searchServices({ niche: 'real-estate' });
  assert.deepEqual(services.map((s) => s.id).sort(), ['growth', 'retainer']);
});

test('search by max price filters to packages at or under it', () => {
  const { services } = searchServices({ maxPriceUsd: 2000 });
  assert.deepEqual(services.map((s) => s.id), ['launch']);
});

test('a price written as text counts as the number it names', () => {
  const { services } = searchServices({ maxPriceUsd: '2500' });
  assert.deepEqual(services.map((s) => s.id).sort(), ['launch', 'retainer']);
});

test('a non-numeric price is an error the model can read and correct', () => {
  const found = searchServices({ maxPriceUsd: 'cheap' });
  assert.match(found.error, /maxPriceUsd must be a number/);
});

test('get_service returns the full package, unknown id is an error', () => {
  assert.equal(getService({ id: 'growth' }).service.name, 'Growth');
  assert.equal(getService({ id: 'growth' }).service.includes.length, 5);
  assert.match(getService({ id: 'nope' }).error, /No package with id/);
});
