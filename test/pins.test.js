import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseCoords, formatCoords } from '../public/pins.js';

const near = (got, lat, lon) => {
  assert.ok(got, 'expected a position');
  assert.ok(Math.abs(got.lat - lat) < 1e-6, `lat ${got.lat} vs ${lat}`);
  assert.ok(Math.abs(got.lon - lon) < 1e-6, `lon ${got.lon} vs ${lon}`);
};

test('degrees, minutes and seconds with hemispheres', () => {
  near(parseCoords(`25°40'35.05"N 57°50'16.71"E`), 25 + 40 / 60 + 35.05 / 3600, 57 + 50 / 60 + 16.71 / 3600);
});

test('decimal degrees, latitude first, as Google Maps copies them', () => {
  near(parseCoords('25.707155656856514, 57.92270108324384'), 25.707155656856514, 57.92270108324384);
});

test('typographic primes, spaces and no symbols at all', () => {
  const want = [25 + 40 / 60 + 35.05 / 3600, 57 + 50 / 60 + 16.71 / 3600];
  near(parseCoords('25° 40′ 35.05″ N, 57° 50′ 16.71″ E'), ...want);
  near(parseCoords('25 40 35.05 N 57 50 16.71 E'), ...want);
  near(parseCoords('N 25°40\'35.05" E 57°50\'16.71"'), ...want);
});

test('decimal degrees with hemisphere letters, in either order', () => {
  near(parseCoords('25.7072N 57.9227E'), 25.7072, 57.9227);
  near(parseCoords('57.9227E 25.7072N'), 25.7072, 57.9227);
  near(parseCoords('25.7072 57.9227'), 25.7072, 57.9227);
});

test('south and west are negative', () => {
  near(parseCoords('33°51\'S 151°12\'E'), -(33 + 51 / 60), 151.2);
  near(parseCoords('-33.86, -70.5'), -33.86, -70.5);
  near(parseCoords('12.5N 3.25W'), 12.5, -3.25);
});

test('words around the numbers are ignored', () => {
  near(parseCoords('Jask site at 25.7072, 57.9227'), 25.7072, 57.9227);
});

test('anything that is not one position is refused', () => {
  for (const bad of ['', 'Jask', '25.7', '95, 10', '25, 190', '25°70\'N 57°E', '25N 26N', '1, 2, 3']) {
    assert.equal(parseCoords(bad), null, bad);
  }
});

test('positions are written back in decimal degrees', () => {
  assert.equal(formatCoords({ lat: 25.676403, lon: 57.837975 }), '25.6764° N, 57.8380° E');
  assert.equal(formatCoords({ lat: -33.86, lon: -70.5 }), '33.8600° S, 70.5000° W');
});
