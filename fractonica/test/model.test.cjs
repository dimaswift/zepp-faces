'use strict'

// Holds the Number port in watchface/index.js against the Fractonica core (C, as WebAssembly), through the
// web client's binding, and against SPEC 3.0.0's printed vectors.
//   node test/model.test.cjs [path/to/web/public/lib/fractonica.js]
// The binding defaults to the sibling checkout ../../fractonica-org/web (or FRACTONICA_WEB=path/to/web).

const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const { pathToFileURL } = require('node:url')
const model = require('../watchface/index.js')

const web = process.env.FRACTONICA_WEB || path.resolve(__dirname, '../../../fractonica-org/web')
const binding = path.resolve(process.argv[2] || path.join(web, 'public/lib/fractonica.js'))
if (!fs.existsSync(binding)) {
    console.error(`no core binding at ${binding}: pass its path or set FRACTONICA_WEB`)
    process.exit(1)
}

const PHASE_ONE = 4294967296 // the core's frc_frac_t: 0.32 fixed point

async function main() {
    const { load } = await import(pathToFileURL(binding).href)
    const frc = await load()
    const cat = frc.saros141
    const us = (seconds) => frc.fromUnixSeconds(seconds)
    let checks = 0

    // The catalogue: the same Saros 141 instants, to the millisecond.
    assert.equal(model.ECLIPSES.length, cat.count)
    model.ECLIPSES.forEach((seconds, k) => assert.equal(BigInt(Math.round(seconds * 1000)) * 1000n, cat.instant(k), `eclipse ${k}`))

    // SPEC 3.1: the sequence 5 5 5 13 7 11 9 4, its prefixes and sibling counts.
    assert.deepEqual(model.SEQUENCE, [5, 5, 5, 13, 7, 11, 9, 4])
    for (let level = 0; level < 14; level++) {
        assert.equal(model.factor(level), frc.factor(level), `factor ${level}`)
        if (level > 0) {
            assert.equal(model.prefix(level), model.prefix(level - 1) * frc.factor(level - 1))
            assert.equal(model.siblingCount(level), frc.factor(level - 1))
        }
    }
    assert.equal(model.prefix(4), 1625) // SPEC 3.3: the Nuclide
    assert.equal(model.prefix(6), 125125) // the Helion

    // SPEC 15.7: the 77 names, the core's letter for letter; the last shown as the closing name.
    assert.equal(model.HELION_NAMES.length, 77)
    for (let n = 1; n <= 77; n++) {
        assert.equal(model.HELION_NAMES[n - 1], frc.formatHelionName(n), `name ${n}`)
        assert.equal(model.helionName(n), n === 77 ? 'YHWH' : frc.formatHelionName(n))
    }

    // SPEC 15.6 / 15.7: the vectors' Helions; SPEC 12 A: the depth-7 phase lies in its ternary index 13 of 16.
    const vectors = [[1791460800, 34, 'Jesse'], [946684800, 21, 'Abraham'], [2886085800, 1, 'Adam'], [125593320.816, 1, 'Adam']]
    for (const [seconds, number, name] of vectors) {
        const position = model.positionAt(seconds)
        assert.equal(model.helionNumber(position), number, `helion at ${seconds}`)
        assert.equal(model.helionName(number), name)
    }
    const atA = model.faceAt(model.positionAt(1791460800), model.DEFAULT_UNIT)
    assert.equal(atA.level, 6)
    assert.equal(Math.floor(atA.phase * 16), 13)
    assert.deepEqual(atA.glyphs, [39, 4])

    // The quinary glyph (web shim-quinary-glyph.js): 48 states, values and dots, two balanced digits.
    const rising = Array.from({ length: 48 }, (_, i) => model.quinaryState(i))
    assert.deepEqual(rising.slice(0, 13).map((s) => s.value), [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12])
    assert.deepEqual([rising[13], rising[35], rising[36], rising[47]], [
        { value: 11, dotted: true }, { value: -11, dotted: true }, { value: -12, dotted: false }, { value: -1, dotted: false }])
    for (let v = -12; v <= 12; v++) {
        const [low, high] = model.quinaryDigits(v)
        assert.ok(Math.abs(low) <= 2 && Math.abs(high) <= 2 && low + 5 * high === v, `digits of ${v}`)
    }

    // The wave: the core's geometry (frc_arc_wave_root, frc_arc_child) at radius 1.
    const close = (a, b, what) => assert.ok(Math.abs(a - b) < 2e-5, `${what}: ${a} vs ${b}`)
    const sameArc = (a, b, what) => {
        close(a.cx, b.cx, what + ' cx')
        close(a.cy, b.cy, what + ' cy')
        close(a.radius, b.radius, what + ' radius')
        // the same arc: the same first point and the same signed sweep
        close(Math.cos(a.start), Math.cos(b.start), what + ' start')
        close(Math.sin(a.start), Math.sin(b.start), what + ' start')
        close(a.sweep, b.sweep, what + ' sweep')
    }
    for (const m of [4, 5, 7, 9, 11, 13]) {
        for (let half = 0; half < 2; half++) {
            const root = model.waveRoot(half, 1)
            sameArc(root, frc.arcWaveRoot(half), `root ${half}`)
            for (let j = 0; j < m; j++) {
                const odd = (half * m + j) & 1
                sameArc(model.arcChild(root, m, j, odd), frc.arcChild(frc.arcWaveRoot(half), m, j, odd), `m ${m} half ${half} child ${j}`)
                checks++
            }
        }
    }
    // the slots' boxes hold their arcs, and the base holds every slot
    for (const m of [5, 7, 9, 13]) {
        const wave = model.waveLayout(m, 192)
        assert.equal(wave.children.length, 2 * m)
        const inside = (box, p) => p.x >= box.x && p.x <= box.x + box.w && p.y >= box.y && p.y <= box.y + box.h
        for (let k = 0; k < 2 * m; k++) {
            for (let t = 0; t <= 1; t += 0.05) {
                assert.ok(inside(wave.slots[k], model.arcPoint(wave.children[k], t)), `slot ${k} of ${m}`)
                assert.ok(inside(wave.base, model.arcPoint(wave.children[k], t)), `base of ${m}`)
            }
        }
        assert.ok(wave.base.x >= 0 && wave.base.x + wave.base.w <= 192, `the wave of ${m} fits the screen`)
    }

    // Random instants 1975-2075: the Helion, and for every unit the odometer and the wave's slot, against
    // the core's cycle at the same microsecond. States within 1e-6 of a boundary are skipped (Numbers).
    let seed = 12345
    const random = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648
    for (let i = 0; i < 1500; i++) {
        const seconds = Math.round(Date.UTC(1975, 0, 1) / 1000 + random() * 3.15e9)
        const position = model.positionAt(seconds)
        const date = cat.dateAt(us(seconds))
        assert.equal(model.helionNumber(position), date.eta, `helion at ${seconds}`)
        for (let u = 0; u < model.UNITS.length; u++) {
            const face = model.faceAt(position, u)
            const cycle = cat.cycleAt(us(seconds), face.level)
            assert.equal(model.localAt(position, face.level), cycle.local, `local, level ${face.level}`)
            const fraction = cycle.phase / PHASE_ONE
            const state = fraction * model.ODOMETER_STATES
            if (state - Math.floor(state) > 1e-6 * model.ODOMETER_STATES && Math.ceil(state) - state > 1e-6 * model.ODOMETER_STATES) {
                const s = Math.floor(state)
                assert.deepEqual(face.glyphs, [Math.floor(s / 48), s % 48], `odometer, level ${face.level}, t ${seconds}`)
                checks++
            }
            const slots = fraction * 2 * face.wave.m
            if (slots - Math.floor(slots) > 1e-6 && Math.ceil(slots) - slots > 1e-6) {
                assert.equal(face.wave.slot, Math.floor(slots), `wave slot, level ${face.level}`)
                checks++
            }
            assert.ok(Math.abs(face.phase - fraction) < 1e-6, `phase, level ${face.level}`)
        }
    }
    assert.ok(checks > 20000, `only ${checks} checks`)
    console.log(`model.test: ok (${checks} checks against the core, ${binding})`)
}

main().catch((error) => {
    console.error(error)
    process.exit(1)
})
