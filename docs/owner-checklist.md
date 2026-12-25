# Owner checklist: real tablet (T-8.6)

What only the owner's tablet can prove: the real S Pen and its barrel button. Run it on Firefox
for Android with the extension installed (temporary add-on through `make run`-style USB debugging,
or the signed `.xpi` once it exists). Mark each line and note the device and Firefox version.

Device: ______________ Firefox: ______________ Date: ______________

## Activation and pen detection

- [ ] Menu > Extensions > "Toggle Rabiscador on this page" shows the bar.
- [ ] Mode "Automatic": a finger swipe scrolls before any pen touch.
- [ ] After one S Pen touch, the status reads "Pen detected" and the finger now scrolls the page.
- [ ] Mode "Pen and finger": both the pen and the finger draw.
- [ ] Mode "Pen only": the finger scrolls, the pen draws.

## S Pen button

- [ ] Firefox 162 on the SM-X620 does not report the barrel button (see `docs/android-validation.md`),
      so the button cannot erase there. Use the eraser button in the bar: tap it to erase, tap it
      again to go back to the previous tool.
- [ ] If a future Firefox reports the button: holding it and touching a stroke erases it. The
      setting "Show pen diagnostics" shows what the browser sends (buttons, pointer type).

## Drawing

- [ ] Strokes follow the pen without visible lag; width reacts to nothing unexpected.
- [ ] Scrolling the page keeps the drawing attached to the text.
- [ ] Rectangle, circle and triangle draw; Select then drag the handles to resize and move.
- [ ] Temporary ink fades after the chosen time; permanent ink stays.

## Screenshot and saving

- [ ] The camera button offers "visible area" and "whole page"; each saves a PNG.
- [ ] Whole page on a long real site (tablet on "desktop site" and not): the whole page is in one image, drawings in
      place, headers once, images loaded, text still readable; the scroll returns to where it was.
- [ ] Reload the page: the bar and the drawing mode return by themselves (the all-sites permission is
      asked once, on the first toolbar tap). With "Save this page" on, the drawing comes back too.
- [ ] Tap a shape in Select mode: a blue dot with arrows appears at its centre; drag from it to move.
- [ ] Drag on empty space in Select mode: everything fully inside the box is selected and moves together.
- [ ] With "Save this page" on, a reload (via the toolbar action) restores the drawing.
- [ ] "Forget this page" asks twice, then removes the saved drawing.

## Report

Anything that failed, with the exact steps: ______________________________________________
