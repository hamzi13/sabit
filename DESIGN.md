# Sabit design system

Inherits the parent workspace's Apple HIG palette and accessibility requirements.
The user requested Emil Kowalski's Apple Design guidance, Liquid Glass, cursor
tracking and interactive animations. The first static mockup was rejected; the
updated direction is implemented as an interactive preview, not a pixel copy.

## Material and color

Cool grey #E8EBF0 canvas with soft blue and white light pools, #F5F5F7 solid
surfaces, #FBFBFD grouped surfaces, #1D1D1F ink, #5C6069 secondary text,
#0071E3 actions and #0077ED hover. Dark appearance uses a true-black #000000
canvas, neutral charcoal surfaces, #FAFAFA ink and light-gray actions. Neutral
white and gray reflections define the glass edges. Semantic status colors adapt
to each appearance for contrast.

Floating navigation, dropdown menus, and sheets use denser glass. The landing
panels, simulation panels, call cards, and form panels use quieter frosted glass.
Broad surfaces use diffuse reflections. Narrow controls retain a sharper rim.
Smoked glass ink is reserved for the landing display titles, ticker and metrics.
Provide solid materials for reduced transparency and increased contrast. Use system
typography, 8pt spacing, 16–20px content radii, 44px interactive targets and
high-contrast keyboard focus.

## Motion thesis

The landing prediction example is the focal interaction. Pointer position moves
a masked rim and soft inner reflection and gently tilts its surface. The stats
strip and how-to steps use smaller tilt, and the ranking rows use a local highlight.
Tilt uses stationary hit regions and pauses tracking during timeline interaction.
Fine pointers only. A chart inspection control works with pointer, touch and
keyboard. No global cursor replacement, moving page background or perpetual animation.

Selection controls carry a shared spring highlight. Buttons respond immediately
on press. Proof sheets enter and exit on the same axis with interruptible springs.
Use stiffness 380/damping 39 (near critical damping); no routine bounce. Reduced
motion removes tilt, spatial transitions and animated selection travel while
retaining visible state feedback. Motion values avoid React state per pointer frame.

## Product integrity

Keep actual repository data and service contracts. Label mock and illustration
data. Show confirmed transactions only after existing promises resolve. Never
optimistically claim a financial or blockchain operation has succeeded. Technical
hashes, addresses and explorer links live in proof disclosures.
