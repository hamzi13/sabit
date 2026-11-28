# Sabit design system

Inherits the parent workspace's Apple HIG accessibility requirements and uses
Sabit's Variant A palette.
The user requested Emil Kowalski's Apple Design guidance, Liquid Glass, cursor
tracking and interactive animations. The first static mockup was rejected; the
updated direction is implemented as an interactive preview, not a pixel copy.

## Material and color

Light appearance uses a warm linen `#EDEDE9` canvas, `#F5EBE0` surfaces and
taupe light pools. Forest green `#0B1F17` is the primary ink and `#34473E` is
the secondary ink. Primary actions pair cocoa taupe `#7A5C4B` with warm cream
`#FFFBF7`. Dusty peach `#C78881` highlights the chart, slider and selected
controls, with `#B36E67` for small icons and focus borders.

Dark appearance pairs a forest-pine `#0E1411` canvas and `#161E1A` surfaces
with linen `#F2EDE4` ink and sage-stone `#AEB7AE` secondary ink. Taupe
`#D5BDAF` carries primary actions with forest-green labels, and `#D89A93`+is the peach accent. Success, danger and warning colors adapt to each
appearance. Glass reflections stay in the linen, taupe and peach palette.

Floating navigation, dropdown menus, and sheets use denser glass. The landing
panels, simulation panels, call cards, and form panels use quieter frosted glass.
Broad surfaces use diffuse reflections. Narrow controls retain a sharper rim.
Smoked glass ink is reserved for the landing display titles, ticker and metrics.
Provide solid materials for reduced transparency and increased contrast. Use system
typography, 8pt spacing, 16–20px content radii, 44px interactive targets and
high-contrast keyboard focus.

## Motion thesis

The landing prediction example is the focal interaction. Pointer position moves
a masked rim and soft inner reflection and gently tilts the whole panel. The
stats strip and how-to steps use smaller tilt, and the ranking rows use a local
highlight. Tilt uses stationary hit regions and holds its angle while the
timeline slider is dragged.
Fine pointers only. A chart inspection control works with pointer, touch and
keyboard. No global cursor replacement, moving page background or perpetual animation.

Selection indicators share a glass surface and can change direction mid-flight.
Each tilts as it travels and settles flat. Calendar dates use a square indicator.
Pill-shaped actions rise and settle on hover as nearby actions in the same row
shift slightly away. The landing action carries its glass layer as it rises.
Buttons respond immediately on press. Proof sheets enter and exit
on the same axis with interruptible springs. Routes slide a short distance
horizontally in navigation order using `transform` and `opacity`.
For spring-driven controls, use stiffness 380 and damping 39. Reduced
motion removes tilt, spatial transitions and animated selection travel while
retaining visible state feedback. Motion values avoid React state per pointer frame.

## Product integrity

Keep actual repository data and service contracts. Label mock and illustration
data. Show confirmed transactions only after existing promises resolve. Never
optimistically claim a financial or blockchain operation has succeeded. Technical
hashes, addresses and explorer links live in proof disclosures.
