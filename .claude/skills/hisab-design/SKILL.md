---
name: hisab-design
description: Design rules for Hisab Kotha screens. Use when adding or changing any screen, component, icon, colour, animation, README image or store graphic in this project.
---

# Hisab design

1. Read `docs/DESIGN.md` in full. It is the source of truth.
2. Use the variables in `src/ui/tokens.css`. Do not type a new hex value or pixel size into a component. If a value is missing, add it to the guide and the tokens together.
3. Put every visible string in `src/ui/strings.ts`, in Bangla and English. Follow the `plain-writing` skill.
4. Use the `unslop` skill for a review if it is installed (`claude plugin install unslop --marketplace heydamir/unslop`). Where it disagrees with `docs/DESIGN.md`, the guide wins.
5. Run `npm run shots` and look at every picture. The script also reports sideways scroll, small touch targets and low contrast.

## Common mistakes here

- Colouring every expense red. Red is for money owed and for delete.
- Wrapping each list row in a card.
- Letting a long Bangla name push the amount onto a second line.
- Cutting off Bangla marks with a tight line height or `overflow: hidden`.
- Using the stitch line as decoration. It belongs to the balance cover and the empty-list drawing.
- Redrawing the logo with even, geometric bars. The strokes are uneven on purpose.
