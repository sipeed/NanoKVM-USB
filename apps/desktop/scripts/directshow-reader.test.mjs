import assert from 'node:assert/strict'
import test from 'node:test'

import { DirectShowReader } from '../src/main/capture/directshow-reader.ts'

function setup() {
  const events = []
  const reader = new DirectShowReader(
    4,
    () => events.push('read'),
    (fps) => events.push(Math.round(fps)),
    (frame) => events.push([...new Uint8Array(frame)])
  )
  return { reader, events }
}

function header(ticks) {
  const data = Buffer.alloc(4)
  data.writeUInt32LE(ticks)
  return data
}

test('wait for a full frame before announcing a connected rate', () => {
  for (const [ticks, fps] of [
    [333333, 30],
    [166667, 60],
    [166833, 60]
  ]) {
    const { reader, events } = setup()
    const interval = header(ticks)
    reader.receive(interval.subarray(0, 1))
    reader.receive(interval.subarray(1))
    reader.receive(Uint8Array.of(1, 2, 3))
    assert.deepEqual(events, ['read'])
    reader.receive(Uint8Array.of(4))
    assert.deepEqual(events, ['read', fps, [1, 2, 3, 4], 'read'])
  }
})

test('allow one overlapping read and stop requesting frames until the draw finishes', () => {
  const { reader, events } = setup()
  reader.receive(header(166667))
  reader.receive(header(1))
  reader.receive(header(2))
  assert.deepEqual(events, ['read', 60, [1, 0, 0, 0], 'read'])
  reader.ack()
  reader.ack()
  reader.ack()
  reader.receive(header(3))
  assert.deepEqual(events.slice(4), [[2, 0, 0, 0], 'read', [3, 0, 0, 0], 'read'])
})

test('reject invalid intervals and unsolicited data', () => {
  for (const ticks of [0, 1, 666667]) {
    assert.throws(() => setup().reader.receive(header(ticks)), /interval/)
  }
  const { reader } = setup()
  reader.receive(header(333333))
  assert.throws(() => reader.receive(new Uint8Array(5)), /pipe data/)
  reader.receive(header(1))
  reader.receive(header(2))
  assert.throws(() => reader.receive(header(3)), /pipe data/)
})
