import test from 'node:test'
import assert from 'node:assert/strict'
import { formatTime, getLegPathDetails, getLineColor } from './journeyUtils.js'

test('formats TfL timestamps to a readable clock time', () => {
  assert.equal(formatTime('2026-07-07T08:10:00'), '08:10')
})

test('returns a known tube colour for common lines', () => {
  assert.equal(getLineColor('Bakerloo'), '#B36305')
  assert.equal(getLineColor('Elizabeth line'), '#6950A1')
})

test('extracts stop points and line geometry from a leg path payload', () => {
  const leg = {
    path: {
      lineString: 'u{~H~u|G?'
      ,
      stopPoints: [
        { name: 'Aldgate', lat: 51.5143, lon: -0.0755 },
        { name: 'Liverpool Street', lat: 51.5182, lon: -0.0813 }
      ]
    }
  }

  const details = getLegPathDetails(leg)
  assert.equal(details.stops.length, 2)
  assert.equal(details.stops[0].name, 'Aldgate')
  assert.equal(details.linePoints.length, 1)
})
