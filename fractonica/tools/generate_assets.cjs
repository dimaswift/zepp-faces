#!/usr/bin/env node
'use strict'

// Prerender the face's images as PNGs, in the web client's Astrolabe colours (web/public/app/design/tokens.js):
//   q_<0..47>        the two-stroke balanced quinary glyph's 48 states (lumen)
//   name_<1..77>     the Helions' names in capitals (bone, Futura Medium); 77 is the closing name, YHWH
//   unit_<L>         the unit letters α β γ δ ε η ι λ (ash)
//   wave_<m>         a cycle whose level has m children, engraved: its two half-cycles (carriers, etch2)
//                    and the 2m half-cycles of the next level on them (etch3)
//   wave_<m>_<k>     slot k of that cycle lit: its child arc (lumen) and the carrier under it (lumenDim)
//   wave_now         the point of now
//   blank            8 x 8, transparent (the tap zones)
// and the store preview, the face at SPEC 12's instant A (2026-10-08T12:00:00Z, 34η Jesse).
// Every PNG in the output folders is removed first. The wave's geometry and every box come from
// watchface/index.js (waveLayout, layoutFor), so the images fit the widgets exactly.
//
//   node tools/generate_assets.cjs
//
// Requires rsvg-convert and ImageMagick (magick) on PATH, and the Futura and Arial Unicode fonts of macOS.

const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { execFileSync } = require('node:child_process')
const model = require('../watchface/index.js')

const ROOT = path.resolve(__dirname, '..')
const OUTPUT_DIRS = [path.join(ROOT, 'assets/fx'), path.join(ROOT, 'assets/sb7/fx')]
const PREVIEWS = [path.join(ROOT, 'preview_sb7.png'), path.join(ROOT, 'assets/sb7/preview_sb7.png')]
const SCREEN = { w: 192, h: 490 }
const PREVIEW_INSTANT = 1791460800 // SPEC 12, vector A

const COLOR = {
    void: '#040506',
    etch2: '#262d36',
    etch3: '#48525e',
    ash: '#8d96a3',
    bone: '#e9ecf0',
    lumen: '#8df3e9',
    lumenDim: '#245a57',
    core: '#ffffff'
}

// The quinary glyph (web shim-quinary-glyph.js QUINARY_GEOMETRY): stem 5, reach 2, bar half-width 1,
// cross 0.75 in from the stem's end, ink 0.3, dot radius 0.3 at y = -1.75. 10 px per unit, so the ink
// is 3 px; the stem and its ends lie on pixel centres, and the bars are moved to the nearest pixel row
// centre (0.8 u in from the end, 8 px) so they are as sharp as the stem.
const U = 10
const GEOMETRY = { stem: 5, reach: 2, bar: 1, crossPx: 8, ink: 0.3, dotY: -1.75, dotR: 0.3 }

const NAME_FONT = 'Futura-Medium'
const NAME_TRACKING = 0.12 // em
const NAME_POINTS = 24 // a name too wide for its box at this size is set smaller, to fit
const LETTER_FONT = '/System/Library/Fonts/Supplemental/Arial Unicode.ttf'
const LETTER_POINTS = 24

const WAVE = { carrier: 1, toCome: 1.4, lit: model.WAVE_LIT_WIDTH, litCarrier: 1 }

const f = (n) => Number(n.toFixed(3))

function rasterise(svg, file) {
    const tmp = path.join(os.tmpdir(), 'fractonica-asset-' + process.pid + '.svg')
    fs.writeFileSync(tmp, svg)
    execFileSync('rsvg-convert', ['--format', 'png', '-o', file, tmp])
    fs.unlinkSync(tmp)
}

function svg(w, h, body, viewBox) {
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="${viewBox || `0 0 ${w} ${h}`}">${body}</svg>`
}

// ---- the glyph ----

// The stroke of `digit` at the top or bottom end of the stem (x0, y0 = the stem's top), as the web's
// shim draws it: 0 a bar across, 1 / -1 a convex half circle drawn in by its radius, 2 / -2 a concave
// one; positive digits on the left.
function endStroke(digit, at, x0, y0) {
    const { stem, reach, bar, crossPx } = GEOMETRY
    const r = reach / 2
    const convex = Math.abs(digit) === 1
    const y = at === 'top' ? (convex ? r : 0) : convex ? stem - r : stem
    if (digit === 0) {
        const across = y0 + y * U + (at === 'top' ? crossPx : -crossPx)
        return `M ${f(x0 - bar * U)} ${f(across)} L ${f(x0 + bar * U)} ${f(across)}`
    }
    const side = digit > 0 ? -1 : 1
    const outward = at === 'top' ? -1 : 1
    const bulge = convex ? outward : -outward
    const sweep = side > 0 === bulge < 0 ? 1 : 0
    return `M ${f(x0)} ${f(y0 + y * U)} A ${f(r * U)} ${f(r * U)} 0 0 ${sweep} ${f(x0 + side * reach * U)} ${f(y0 + y * U)}`
}

function glyphSvg(index, color) {
    const state = model.quinaryState(index)
    const [low, high] = model.quinaryDigits(state.value)
    const { stem, reach, ink, dotY, dotR } = GEOMETRY
    const x = model.GLYPH_STEM_X
    const y = model.GLYPH_TOP_Y
    const r = reach / 2
    const top = Math.abs(low) === 1 ? r : 0
    const bottom = Math.abs(high) === 1 ? stem - r : stem
    const d = [`M ${f(x)} ${f(y + top * U)} L ${f(x)} ${f(y + bottom * U)}`, endStroke(low, 'top', x, y), endStroke(high, 'bottom', x, y)].join(' ')
    let body = `<path d="${d}" fill="none" stroke="${color}" stroke-width="${ink * U}" stroke-linecap="round" stroke-linejoin="round"/>`
    if (state.dotted) {
        body += `<circle cx="${f(x)}" cy="${f(y + dotY * U)}" r="${dotR * U}" fill="${color}"/>`
    }
    return svg(model.GLYPH_W, model.GLYPH_H, body)
}

// ---- the wave ----

function arcPath(arc) {
    const p0 = model.arcPoint(arc, 0)
    const p1 = model.arcPoint(arc, 1)
    const large = Math.abs(arc.sweep) > Math.PI ? 1 : 0
    const sweep = arc.sweep > 0 ? 1 : 0
    return `M ${f(p0.x)} ${f(p0.y)} A ${f(arc.radius)} ${f(arc.radius)} 0 ${large} ${sweep} ${f(p1.x)} ${f(p1.y)}`
}

function strokePath(d, color, width) {
    return `<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round"/>`
}

// Screen coordinates throughout: each image's viewBox is its own box on the screen.
function boxSvg(box, body) {
    return svg(box.w, box.h, body, `${box.x} ${box.y} ${box.w} ${box.h}`)
}

function waveBaseSvg(wave) {
    return boxSvg(wave.base,
        strokePath(wave.carriers.map(arcPath).join(' '), COLOR.etch2, WAVE.carrier)
        + strokePath(wave.children.map(arcPath).join(' '), COLOR.etch3, WAVE.toCome))
}

function waveSlotSvg(wave, k) {
    return boxSvg(wave.slots[k],
        strokePath(arcPath(wave.segments[k]), COLOR.lumenDim, WAVE.litCarrier)
        + strokePath(arcPath(wave.children[k]), COLOR.lumen, WAVE.lit))
}

function nowSvg() {
    const c = model.WAVE_DOT / 2
    return svg(model.WAVE_DOT, model.WAVE_DOT,
        `<circle cx="${c}" cy="${c}" r="${c - 0.5}" fill="${COLOR.void}"/>`
        + `<circle cx="${c}" cy="${c}" r="3.4" fill="${COLOR.lumen}"/>`
        + `<circle cx="${c}" cy="${c}" r="1.5" fill="${COLOR.core}"/>`)
}

// ---- text ----

function labelArgs(text, points, color, font, tracking) {
    return ['-background', 'none', '-fill', color, '-font', font, '-pointsize', String(points),
        '-kerning', String(f(tracking * points)), 'label:' + text]
}

function labelWidth(text, points) {
    const out = execFileSync('magick', [...labelArgs(text, points, COLOR.bone, NAME_FONT, NAME_TRACKING), '-trim', '-format', '%w', 'info:'])
    return Number(String(out).trim())
}

// The size `name` is set at: NAME_POINTS, or the largest half point under it at which it fits its box
// 3 px clear of the sides (the long names: Mahalaleel, Methuselah, Mattathias II ...).
function namePoints(name) {
    for (let points = NAME_POINTS; points > 8; points -= 0.5) {
        if (labelWidth(name, points) <= model.NAME_W - 6) {
            return points
        }
    }
    throw new Error(`${name} does not fit`)
}

function renderLabel(text, w, h, points, color, font, tracking, file) {
    execFileSync('magick', [...labelArgs(text, points, color, font, tracking), '-gravity', 'center',
        '-extent', `${w}x${h}`, '-depth', '8', 'PNG32:' + file])
}

// ---- the face as a picture (the store preview) ----

// The face at Unix `seconds` showing unit index `unit`, composited from the images in `dir` into `files`.
function renderFace(dir, seconds, unit, files) {
    const position = model.positionAt(seconds)
    const r = model.faceAt(position, unit)
    const layout = model.layoutFor(SCREEN.w)
    const wave = model.waveLayout(r.wave.m, SCREEN.w)
    const at = (file, box) => [path.join(dir, file + '.png'), '-geometry', `+${box.x}+${box.y}`, '-composite']
    const point = model.arcPoint(wave.children[r.wave.slot], r.wave.progress)
    const args = ['-size', `${SCREEN.w}x${SCREEN.h}`, 'xc:black',
        ...at('name_' + r.helion, layout.name),
        ...at('q_' + r.glyphs[0], layout.glyphs[0]),
        ...at('q_' + r.glyphs[1], layout.glyphs[1]),
        ...at('unit_' + r.level, layout.letter),
        ...at('wave_' + r.wave.m, wave.base)]
    for (let k = 0; k < r.wave.slot; k++) {
        args.push(...at('wave_' + r.wave.m + '_' + k, wave.slots[k]))
    }
    args.push(...at('wave_now', { x: Math.round(point.x - model.WAVE_DOT / 2), y: Math.round(point.y - model.WAVE_DOT / 2) }))
    for (const file of files) {
        execFileSync('magick', [...args, 'PNG8:' + file])
    }
    return r
}

function generate() {
    const names = model.HELION_NAMES.map((name, i) => model.helionName(i + 1).toUpperCase())
    const points = names.map(namePoints)
    const factors = [...new Set(model.UNITS.map(model.factor))].sort((a, b) => a - b)
    let count = 0
    for (const dir of OUTPUT_DIRS) {
        fs.mkdirSync(dir, { recursive: true })
        for (const file of fs.readdirSync(dir)) {
            if (file.endsWith('.png')) {
                fs.unlinkSync(path.join(dir, file))
            }
        }
        count = 0
        const write = (svgText, name) => {
            rasterise(svgText, path.join(dir, name + '.png'))
            count++
        }
        write(svg(8, 8, ''), 'blank') // zeus's PNG-to-TGA step refuses a 1 x 1 image
        for (let index = 0; index < model.QUINARY_STATES; index++) {
            write(glyphSvg(index, COLOR.lumen), 'q_' + index)
        }
        for (const m of factors) {
            const wave = model.waveLayout(m, SCREEN.w)
            write(waveBaseSvg(wave), 'wave_' + m)
            for (let k = 0; k < 2 * m; k++) {
                write(waveSlotSvg(wave, k), 'wave_' + m + '_' + k)
            }
        }
        write(nowSvg(), 'wave_now')
        names.forEach((name, i) => {
            renderLabel(name, model.NAME_W, model.NAME_H, points[i], COLOR.bone, NAME_FONT, NAME_TRACKING, path.join(dir, 'name_' + (i + 1) + '.png'))
            count++
        })
        for (const L of model.UNITS) {
            renderLabel(model.UNIT_LETTERS[L], model.LETTER_W, model.LETTER_H, LETTER_POINTS, COLOR.ash, LETTER_FONT, 0, path.join(dir, 'unit_' + L + '.png'))
            count++
        }
    }
    const shown = renderFace(OUTPUT_DIRS[0], PREVIEW_INSTANT, model.DEFAULT_UNIT, PREVIEWS)
    return { count, points, factors, shown }
}

module.exports = { generate, renderFace, glyphSvg, COLOR }

if (require.main === module) {
    const { count, points, factors, shown } = generate()
    const smaller = model.HELION_NAMES.map((name, i) => [model.helionName(i + 1), points[i]]).filter(([, p]) => p < NAME_POINTS)
    console.log(`${count} images per output dir (names at ${NAME_POINTS} pt, smaller: ${smaller.map(([n, p]) => n + ' ' + p).join(', ')}; waves for factors ${factors.join(', ')})`)
    console.log(`preview: ${shown.helion}η ${shown.name}, glyphs [${shown.glyphs.join(', ')}], slot ${shown.wave.slot} of ${2 * shown.wave.m}`)
}
