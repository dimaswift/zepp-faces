(() => {
    'use strict'

    // Fractonica Helion face (SPEC 3.0.0, the factor sequence 5 5 5 13 7 11 9 4).
    //
    //   the Helion's name           the running Helion (SPEC 15.7), Adam .. Jesus; the 77th shows YHWH
    //   two quinary glyphs          the focused unit's phase as an odometer of two 2-stroke balanced
    //                               quinary glyphs: 48 x 48 = 2304 states of a cycle
    //   the wave                    the focused unit's cycle as the core draws it (frc_arc_wave_root,
    //                               frc_arc_child): two half-cycle arcs, the first above the axis and the
    //                               second below, each carrying the next level's half-cycles; elapsed
    //                               arcs lit, the point of now on the arc being drawn
    //   the unit's letter           which unit the glyphs and the wave show
    //
    // Tap the top third for one unit longer, the bottom third for one unit shorter (α β γ δ ε η ι λ);
    // the unit is remembered.
    //
    // Ordinal zero is the first catalogue eclipse; position is piecewise linear between real eclipse
    // times; a level-L cycle spans 4 / P(L) Saros units (SPEC 2, 3).
    const SEQUENCE = [5, 5, 5, 13, 7, 11, 9, 4]

    // Solar Saros 141 greatest eclipses as Unix seconds (UTC), precomputed from NASA's TT values by
    // fractonica.js (F.defaults.unixTimestamps; the core's built-in catalogue holds the same
    // instants): leap-second table 1972-2027, Delta-T estimate before 1972, TAI - UTC held at 37 s
    // after 2027. The clock runs on device Unix time directly. Index = recurrence ordinal.
    const ECLIPSES = [
        -11253795486.968, -10684827340.124, -10115859492.780, -9546891859.112, -8977924443.862,
        -8408957014.511, -7839989594.977, -7271021955.471, -6702054209.003, -6133086036.449,
        -5564117571.512, -4995148587.324, -4426179194.600, -3857209183.600, -3288238731.185,
        -2719267740.393, -2150296298.803, -1581324369.140, -1012352078.953, -443379486.426,
        125593319.816, 694566278.816, 1263539192.816, 1832512069.816, 2401484716.816,
        2970457153.816, 3539429150.816, 4108400821.816, 4677371985.816, 5246342709.816,
        5815312911.816, 6384282725.816, 6953252120.816, 7522221116.816, 8091189841.816,
        8660158322.816, 9229126685.816, 9798094931.816, 10367063272.816, 10936031708.816,
        11505000323.816, 12073969225.816, 12642938471.816, 13211908155.816, 13780878253.816,
        14349848916.816, 14918820110.816, 15487791887.816, 16056764232.816, 16625737153.816,
        17194710612.816, 17763684496.816, 18332658871.816, 18901633551.816, 19470608536.816,
        20039583596.816, 20608558814.816, 21177533934.816, 21746508965.816, 22315483725.816,
        22884458266.816, 23453432422.816, 24022406224.816, 24591379597.816, 25160352610.816,
        25729325154.816, 26298297370.816, 26867269191.816, 27436240807.816, 28005212035.816
    ]

    // SPEC 15.7: the Helion numbered n in its Nuclide bears the n-th name (Luke 3:23-38, ESV).
    const HELION_NAMES = [
        'Adam', 'Seth', 'Enos', 'Cainan I', 'Mahalaleel', 'Jared', 'Enoch', 'Methuselah', 'Lamech', 'Noah', 'Shem',
        'Arphaxad', 'Cainan II', 'Shelah', 'Eber', 'Peleg', 'Reu', 'Serug', 'Nahor', 'Terah', 'Abraham', 'Isaac',
        'Jacob', 'Judah I', 'Perez', 'Hezron', 'Arni', 'Admin', 'Amminadab', 'Nahshon', 'Sala', 'Boaz', 'Obed',
        'Jesse', 'David', 'Nathan', 'Mattatha', 'Menna', 'Melea', 'Eliakim', 'Jonam', 'Joseph I', 'Judah II', 'Simeon',
        'Levi I', 'Matthat I', 'Jorim', 'Eliezer', 'Joshua', 'Er', 'Elmadam', 'Cosam', 'Addi', 'Melchi I', 'Neri',
        'Shealtiel', 'Zerubbabel', 'Rhesa', 'Joanan', 'Joda', 'Josech', 'Semein', 'Mattathias I', 'Maath', 'Naggai', 'Esli',
        'Nahum', 'Amos', 'Mattathias II', 'Joseph II', 'Jannai', 'Melchi II', 'Levi II', 'Matthat II', 'Heli', 'Joseph III', 'Jesus'
    ]
    // The circle of names closes on the Name: the last Helion shows it in place of its own (the owner's
    // choice for the iOS app, the web and the paper clock, 2026-12-04).
    const CLOSING_NAME = 'YHWH'

    // The units, long to short (levels): alpha beta gamma delta (major), epsilon eta iota lambda (minor).
    // The Blink (nu, 311 ms) is left out: its glyphs would change faster than the band redraws.
    const UNITS = [0, 1, 2, 3, 4, 6, 8, 10]
    const UNIT_LETTERS = { 0: 'α', 1: 'β', 2: 'γ', 3: 'δ', 4: 'ε', 6: 'η', 8: 'ι', 10: 'λ' }
    const DEFAULT_UNIT = 5 // the Helion
    const UNIT_STORAGE_KEY = 'fractonica_journal_unit' // stored as index + 1 (0 = never stored)

    // The two-stroke balanced quinary glyph (the owner's settled construction, web/lab/quinary-glyphs;
    // the web's shim-quinary-glyph.js): SPEC 4.1 with base 5, M = (5^2 - 1) / 2 = 12, 48 states:
    // 0 .. 12 rising, 11. .. -11. falling (dotted), -12, -11 .. -1 rising. Two of them make an odometer
    // (SPEC 5): the left glyph is floor(48 phase), the right one runs a whole cycle inside each of its
    // states.
    const QUINARY_EXTREME = 12
    const QUINARY_STATES = 4 * QUINARY_EXTREME
    const ODOMETER_STATES = QUINARY_STATES * QUINARY_STATES

    const MIN_TICK_MILLISECONDS = 50
    const MAX_TICK_MILLISECONDS = 1000
    const TOUCH_ZONE_FRACTION = 1 / 3

    // ---- layout (the 192 x 490 band; a wider screen centres the same column) ----
    const NAME_W = 184
    const NAME_H = 34
    const NAME_Y = 112 // centre
    // Glyph images: 10 px per design unit, ink 3 px. The stem runs down column GLYPH_STEM_X's centre
    // from row GLYPH_TOP_Y's centre (the low digit's end) for 50 px; the dot sits 17.5 px above it.
    const GLYPH_W = 45
    const GLYPH_H = 74
    const GLYPH_STEM_X = 22.5
    const GLYPH_TOP_Y = 21.5
    const GLYPH_INK_MIDDLE = 15.5 // from the stem's top to the middle of the ink (dot top to stem foot)
    const GLYPH_SPACING = 59 // between the two stems (odd: both stems fall on pixel centres)
    const GLYPHS_Y = 214 // the middle of the glyphs' ink
    const WAVE_AXIS_Y = 340
    const WAVE_RADIUS = 38 // a half-cycle's semicircle, px
    const WAVE_LIT_WIDTH = 2.6 // the elapsed half-cycles of the next level (the thick line)
    const WAVE_DOT = 11
    const LETTER_W = 20
    const LETTER_H = 28
    const LETTER_Y = 446 // centre

    const prefixes = [1]
    function prefix(level) {
        while (prefixes.length <= level) {
            const n = prefixes.length
            prefixes.push(prefixes[n - 1] * SEQUENCE[(n - 1) % SEQUENCE.length])
        }
        return prefixes[level]
    }

    // Cycles of level + 1 inside one cycle of `level` (frc_factor).
    function factor(level) {
        return SEQUENCE[level % SEQUENCE.length]
    }

    // Cycles of `level` inside one cycle of level - 1.
    function siblingCount(level) {
        return SEQUENCE[(level - 1) % SEQUENCE.length]
    }

    function positiveModulo(value, modulus) {
        const remainder = value % modulus
        return remainder >= 0 ? remainder : remainder + modulus
    }

    // Position split into whole ordinal and fraction, to keep precision when multiplied by large prefixes.
    function positionAt(t) {
        const last = ECLIPSES.length - 1
        if (!(t >= ECLIPSES[0] && t <= ECLIPSES[last])) {
            return null
        }
        let lo = 0
        let hi = last
        while (lo + 1 < hi) {
            const mid = (lo + hi) >> 1
            if (ECLIPSES[mid] <= t) {
                lo = mid
            } else {
                hi = mid
            }
        }
        return { ordinal: lo, fraction: (t - ECLIPSES[lo]) / (ECLIPSES[lo + 1] - ECLIPSES[lo]) }
    }

    // floor(position * units): exact in the whole part, so the count is right however large `units` is.
    function scaledFloor(position, units) {
        return position.ordinal * units + Math.floor(position.fraction * units)
    }

    // SPEC 3.2: the global cycle of `level` and its index in its parent.
    function cycleAt(position, level) {
        return Math.floor(scaledFloor(position, prefix(level)) / 4)
    }

    // (An Alpha has no parent: its index is the global one, as the core gives it.)
    function localAt(position, level) {
        const cycle = cycleAt(position, level)
        return level === 0 ? cycle : positiveModulo(cycle, siblingCount(level))
    }

    // The fraction of the running cycle of `level` done, 0 <= phase < 1 (for drawing).
    function phaseAt(position, level) {
        const p = prefix(level)
        return positiveModulo(positiveModulo(position.ordinal * p, 4) + position.fraction * p, 4) / 4
    }

    // SPEC 15.3: the Helion's number in its Nuclide, 1 .. 77.
    function helionNumber(position) {
        return 11 * localAt(position, 5) + localAt(position, 6) + 1
    }

    // The name Helion `number` is shown by.
    function helionName(number) {
        return number === HELION_NAMES.length ? CLOSING_NAME : HELION_NAMES[number - 1]
    }

    // The odometer of two quinary glyphs (SPEC 5 with q = 48): state = floor(2304 phase), in integers.
    function odometerAt(position, level) {
        const state = positiveModulo(scaledFloor(position, prefix(level) * ODOMETER_STATES / 4), ODOMETER_STATES)
        return [Math.floor(state / QUINARY_STATES), state % QUINARY_STATES]
    }

    // State `index` of a glyph: its value (-12 .. 12) and whether it carries the dot (the falling branch).
    function quinaryState(index) {
        const m = QUINARY_EXTREME
        const i = positiveModulo(index, 4 * m)
        if (i <= m) {
            return { value: i, dotted: false }
        }
        if (i < 3 * m) {
            return { value: 2 * m - i, dotted: true }
        }
        return { value: i - 4 * m, dotted: false }
    }

    // The balanced quinary digits (-2 .. 2) of `value`, least significant first: [top end, bottom end].
    function quinaryDigits(value) {
        const low = positiveModulo(value + 2, 5) - 2
        return [low, (value - low) / 5]
    }

    // ---- the wave: nested alternating circular arcs (core frc_arc.c, ported to Numbers) ----

    // Half-cycle `half` of a cycle starting at x = 0 on the axis y = 0: a semicircle of `radius`, the
    // first above the axis, the second below (y down, angles as atan2).
    function waveRoot(half, radius) {
        return { cx: (2 * half + 1) * radius, cy: 0, radius: radius, start: Math.PI, sweep: half & 1 ? -Math.PI : Math.PI }
    }

    // frc_arc_child: child `local` (0 .. m-1) of `parent` divided in `m`; `odd` (the parity of the child's
    // global half-cycle index) picks the side it bulges to.
    function arcChild(parent, m, local, odd) {
        if (m === 1) {
            return parent
        }
        const delta = parent.sweep / m
        const half = Math.abs(delta) / 2
        const middle = parent.start + (local + 0.5) * delta
        const reach = parent.radius / Math.cos(half)
        const turn = Math.PI / 2 + half
        return {
            cx: parent.cx + reach * Math.cos(middle),
            cy: parent.cy + reach * Math.sin(middle),
            radius: parent.radius * Math.tan(half),
            start: delta > 0 ? middle - turn : middle + turn,
            sweep: delta + (odd ? -Math.PI : Math.PI)
        }
    }

    function arcPoint(arc, t) {
        const angle = arc.start + arc.sweep * t
        return { x: arc.cx + arc.radius * Math.cos(angle), y: arc.cy + arc.radius * Math.sin(angle) }
    }

    // The part of `arc` from fraction t0 to t1.
    function subArc(arc, t0, t1) {
        return { cx: arc.cx, cy: arc.cy, radius: arc.radius, start: arc.start + arc.sweep * t0, sweep: arc.sweep * (t1 - t0) }
    }

    // The box an arc's centre line passes through: its ends and every axis extreme inside its sweep.
    function arcBounds(arc) {
        const a0 = Math.min(arc.start, arc.start + arc.sweep)
        const a1 = Math.max(arc.start, arc.start + arc.sweep)
        const points = [arcPoint(arc, 0), arcPoint(arc, 1)]
        for (let k = Math.ceil(a0 / (Math.PI / 2)); k * (Math.PI / 2) <= a1; k++) {
            const angle = k * Math.PI / 2
            points.push({ x: arc.cx + arc.radius * Math.cos(angle), y: arc.cy + arc.radius * Math.sin(angle) })
        }
        const box = { minX: Infinity, minY: Infinity, maxX: -Infinity, maxY: -Infinity }
        for (const p of points) {
            box.minX = Math.min(box.minX, p.x)
            box.maxX = Math.max(box.maxX, p.x)
            box.minY = Math.min(box.minY, p.y)
            box.maxY = Math.max(box.maxY, p.y)
        }
        return box
    }

    function unionBounds(a, b) {
        return { minX: Math.min(a.minX, b.minX), minY: Math.min(a.minY, b.minY), maxX: Math.max(a.maxX, b.maxX), maxY: Math.max(a.maxY, b.maxY) }
    }

    // Whole-pixel box round `bounds`, `pad` px wider on every side.
    function pixelBox(bounds, pad) {
        const x = Math.floor(bounds.minX - pad)
        const y = Math.floor(bounds.minY - pad)
        return { x: x, y: y, w: Math.ceil(bounds.maxX + pad) - x, h: Math.ceil(bounds.maxY + pad) - y }
    }

    // One cycle whose level has `m` = frc_factor children, laid on the screen: its two carriers (the
    // half-cycles) and its 2m slots in time order, slot k = the k-th half-cycle of the next level (the
    // child arc) with the part of its carrier under it. `base` is the box of the whole drawing, `slots`
    // the box of each slot's lit image: the face and tools/generate_assets.cjs both lay it out here.
    function waveLayout(m, screenWidth) {
        const carriers = [waveRoot(0, WAVE_RADIUS), waveRoot(1, WAVE_RADIUS)]
        const children = []
        const segments = []
        for (let half = 0; half < 2; half++) {
            for (let j = 0; j < m; j++) {
                children.push(arcChild(carriers[half], m, j, (half * m + j) & 1))
                segments.push(subArc(carriers[half], j / m, (j + 1) / m))
            }
        }
        let ink = arcBounds(carriers[0])
        for (const arc of carriers.concat(children)) {
            ink = unionBounds(ink, arcBounds(arc))
        }
        // centre the ink across the screen
        const dx = Math.round(screenWidth / 2 - (ink.minX + ink.maxX) / 2)
        const dy = WAVE_AXIS_Y
        const move = (arc) => ({ cx: arc.cx + dx, cy: arc.cy + dy, radius: arc.radius, start: arc.start, sweep: arc.sweep })
        const pad = WAVE_LIT_WIDTH / 2 + 1
        const placed = {
            m: m,
            carriers: carriers.map(move),
            children: children.map(move),
            segments: segments.map(move),
            base: null,
            slots: []
        }
        let all = arcBounds(placed.carriers[0])
        for (let k = 0; k < 2 * m; k++) {
            const slot = unionBounds(arcBounds(placed.children[k]), arcBounds(placed.segments[k]))
            placed.slots.push(pixelBox(slot, pad))
            all = unionBounds(all, slot)
        }
        placed.base = pixelBox(unionBounds(all, arcBounds(placed.carriers[1])), pad)
        return placed
    }

    // Where a cycle of `level` is at its phase: which slot (half-cycle of the next level) is being
    // drawn and how far along it.
    function waveAt(phase, level) {
        const m = factor(level)
        const scaled = phase * 2 * m
        const slot = Math.min(Math.floor(scaled), 2 * m - 1)
        return { m: m, slot: slot, progress: Math.min(scaled - slot, 1) }
    }

    function clampUnit(unit) {
        return Math.min(Math.max(Math.round(unit), 0), UNITS.length - 1)
    }

    // Everything the face shows at `position` for unit index `unit`.
    function faceAt(position, unit) {
        const u = clampUnit(unit)
        const level = UNITS[u]
        const helion = helionNumber(position)
        const phase = phaseAt(position, level)
        return {
            unit: u,
            level: level,
            letter: UNIT_LETTERS[level],
            helion: helion,
            name: helionName(helion),
            phase: phase,
            glyphs: odometerAt(position, level),
            wave: waveAt(phase, level)
        }
    }

    // Redraw a few times per state of the right glyph, within limits.
    function tickMilliseconds(unit) {
        const level = UNITS[clampUnit(unit)]
        const sarosSeconds = ECLIPSES[23] - ECLIPSES[22]
        const stateMilliseconds = 4 * sarosSeconds * 1000 / prefix(level) / ODOMETER_STATES
        return Math.min(Math.max(Math.floor(stateMilliseconds / 2), MIN_TICK_MILLISECONDS), MAX_TICK_MILLISECONDS)
    }

    // Where the widgets stand on a screen `width` wide.
    function layoutFor(width) {
        const cx = width / 2
        const stemTop = GLYPHS_Y - GLYPH_INK_MIDDLE
        return {
            name: { x: Math.round(cx - NAME_W / 2), y: NAME_Y - (NAME_H >> 1), w: NAME_W, h: NAME_H },
            glyphs: [-1, 1].map((side) => ({
                x: Math.round(cx + side * GLYPH_SPACING / 2 - GLYPH_STEM_X),
                y: Math.round(stemTop - GLYPH_TOP_Y),
                w: GLYPH_W,
                h: GLYPH_H
            })),
            letter: { x: Math.round(cx - LETTER_W / 2), y: LETTER_Y - (LETTER_H >> 1), w: LETTER_W, h: LETTER_H }
        }
    }

    if (typeof module !== 'undefined' && module.exports) {
        module.exports = {
            SEQUENCE,
            ECLIPSES,
            HELION_NAMES,
            CLOSING_NAME,
            UNITS,
            UNIT_LETTERS,
            DEFAULT_UNIT,
            QUINARY_EXTREME,
            QUINARY_STATES,
            ODOMETER_STATES,
            GLYPH_W,
            GLYPH_H,
            GLYPH_STEM_X,
            GLYPH_TOP_Y,
            NAME_W,
            NAME_H,
            LETTER_W,
            LETTER_H,
            WAVE_RADIUS,
            WAVE_LIT_WIDTH,
            WAVE_DOT,
            prefix,
            factor,
            siblingCount,
            positionAt,
            cycleAt,
            localAt,
            phaseAt,
            helionNumber,
            helionName,
            odometerAt,
            quinaryState,
            quinaryDigits,
            waveRoot,
            arcChild,
            arcPoint,
            subArc,
            arcBounds,
            waveLayout,
            waveAt,
            clampUnit,
            faceAt,
            tickMilliseconds,
            layoutFor
        }
    }

    if (typeof DeviceRuntimeCore === 'undefined') {
        return
    }

    let time = null
    let timerId = null
    let unit = DEFAULT_UNIT
    let screenWidth = 0
    let screenHeight = 0
    let face = null

    function asset(name) {
        return 'fx/' + name + '.png'
    }

    function holder(box, src) {
        return {
            widget: hmUI.createWidget(hmUI.widget.IMG, { x: box.x, y: box.y, w: box.w, h: box.h, src: asset(src) }),
            source: asset(src)
        }
    }

    function setSource(h, name) {
        const source = asset(name)
        if (h.source !== source) {
            h.widget.setProperty(hmUI.prop.SRC, source)
            h.source = source
        }
    }

    function show(widget, visible) {
        widget.setProperty(hmUI.prop.VISIBLE, visible)
    }

    function createFace() {
        const layout = layoutFor(screenWidth)
        // widgets are drawn in the order they are made: the wave's base, its lit slots over it (as
        // many as the largest factor has, 2 x 13), the point of now over them
        const f = {
            name: holder(layout.name, 'blank'),
            glyphs: layout.glyphs.map((box) => holder(box, 'blank')),
            letter: holder(layout.letter, 'blank'),
            base: holder({ x: 0, y: 0, w: 1, h: 1 }, 'blank'),
            slots: [],
            dot: null,
            wave: null, // the waveLayout drawn
            lit: -1, // slots lit (the index of the slot being drawn)
            dotX: null,
            dotY: null
        }
        let most = 0
        for (const L of UNITS) {
            most = Math.max(most, factor(L))
        }
        for (let k = 0; k < 2 * most; k++) {
            f.slots.push(holder({ x: 0, y: 0, w: 1, h: 1 }, 'blank'))
            show(f.slots[k].widget, false)
        }
        f.dot = holder({ x: 0, y: 0, w: WAVE_DOT, h: WAVE_DOT }, 'wave_now')
        return f
    }

    // Lay the wave of a level with `m` children out: the engraved base and the slots' boxes.
    function layoutWave(f, m) {
        const wave = waveLayout(m, screenWidth)
        f.base.widget.setProperty(hmUI.prop.MORE, { x: wave.base.x, y: wave.base.y, w: wave.base.w, h: wave.base.h, src: asset('wave_' + m) })
        f.base.source = asset('wave_' + m)
        for (let k = 0; k < f.slots.length; k++) {
            if (k < 2 * m) {
                const box = wave.slots[k]
                f.slots[k].widget.setProperty(hmUI.prop.MORE, { x: box.x, y: box.y, w: box.w, h: box.h, src: asset('wave_' + m + '_' + k) })
                f.slots[k].source = asset('wave_' + m + '_' + k)
            }
            show(f.slots[k].widget, false)
        }
        f.wave = wave
        f.lit = -1
    }

    function draw(position) {
        const f = face
        const r = faceAt(position, unit)
        setSource(f.name, 'name_' + r.helion)
        setSource(f.glyphs[0], 'q_' + r.glyphs[0])
        setSource(f.glyphs[1], 'q_' + r.glyphs[1])
        setSource(f.letter, 'unit_' + r.level)
        if (!f.wave || f.wave.m !== r.wave.m) {
            layoutWave(f, r.wave.m)
        }
        // the slots before the one being drawn are lit
        if (f.lit !== r.wave.slot) {
            for (let k = 0; k < 2 * r.wave.m; k++) {
                show(f.slots[k].widget, k < r.wave.slot)
            }
            f.lit = r.wave.slot
        }
        const p = arcPoint(f.wave.children[r.wave.slot], r.wave.progress)
        const dx = Math.round(p.x - WAVE_DOT / 2)
        const dy = Math.round(p.y - WAVE_DOT / 2)
        if (f.dotX !== dx || f.dotY !== dy) {
            f.dot.widget.setProperty(hmUI.prop.MORE, { x: dx, y: dy, w: WAVE_DOT, h: WAVE_DOT })
            f.dotX = dx
            f.dotY = dy
        }
    }

    function tick() {
        if (!time || !time.utc) {
            return
        }
        const position = positionAt(time.utc / 1000)
        if (position !== null) {
            draw(position)
        }
    }

    function restartTickTimer() {
        if (timerId) {
            timer.stopTimer(timerId)
        }
        timerId = timer.createTimer(0, tickMilliseconds(unit), () => tick(), {})
    }

    function setUnit(next) {
        const u = clampUnit(next)
        if (u === unit) {
            return
        }
        unit = u
        hmFS.SysProSetInt(UNIT_STORAGE_KEY, unit + 1)
        tick()
        restartTickTimer()
    }

    function createTapZone(y, h, onTap) {
        const zone = hmUI.createWidget(hmUI.widget.IMG, { x: 0, y: y, w: screenWidth, h: h, alpha: 0, src: asset('blank') })
        zone.addEventListener(hmUI.event.CLICK_DOWN, onTap)
        return zone
    }

    function build() {
        const deviceInfo = hmSetting.getDeviceInfo()
        screenWidth = deviceInfo.width
        screenHeight = deviceInfo.height
        time = hmSensor.createSensor(hmSensor.id.TIME)
        const stored = hmFS.SysProGetInt(UNIT_STORAGE_KEY)
        unit = stored ? clampUnit(stored - 1) : DEFAULT_UNIT
        face = createFace()
        // top third: one unit longer; bottom third: one unit shorter
        const zoneHeight = Math.floor(screenHeight * TOUCH_ZONE_FRACTION)
        createTapZone(0, zoneHeight, () => setUnit(unit - 1))
        createTapZone(screenHeight - zoneHeight, zoneHeight, () => setUnit(unit + 1))
        tick()
        restartTickTimer()
    }

    var __$$app$$__ = __$$hmAppManager$$__.currentApp
    var __$$module$$__ = __$$app$$__.current
    __$$module$$__.module = DeviceRuntimeCore.WatchFace({
        onInit() {
            build()
        },
        onDestroy() {
            if (timerId) {
                timer.stopTimer(timerId)
                timerId = null
            }
        }
    })
})()
