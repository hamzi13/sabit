# Sabit design system

Inherits the parent workspace's Apple HIG palette and accessibility requirements.
The user requested Emil Kowalski's Apple Design guidance, Liquid Glass, cursor
tracking and interactive animations. The first static mockup was rejected; the
updated direction is implemented as an interactive preview, not a pixel copy.

## Material and color

White canvas, #F5F5F7 secondary surfaces, #FBFBFD grouped surfaces, #1D1D1F ink,
#6E6E73 secondary text, #0071E3 actions and #0077ED hover. Dark appearance uses
black canvas, #1C1C1E cards, #2C2C2E controls and #F5F5F7 ink. Semantic status
colors have darker text variants for contrast on light backgrounds.

Glass belongs to floating navigation, selection controls and proof sheets.
Content remains opaque. Provide solid materials for reduced transparency and
increased contrast. Use system typography, 8pt spacing, 16–20px content radii,
44px interactive targets and visible blue keyboard focus.

## Motion thesis

The landing prediction example is the focal interaction: pointer position moves
a bounded light reflection and gently tilts its inner surface. The hit region
stays stationary. Fine pointers only; touch retains ordinary scrolling. A chart
inspection control works with pointer, touch and keyboard. No global cursor
replacement, moving page background or perpetual animation.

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
