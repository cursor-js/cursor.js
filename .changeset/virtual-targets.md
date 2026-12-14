---
'@cursor.js/core': minor
---

Targets can be functions and places without an element.

- `hover()`, `move()`, `waitFor()` and `startPoint` accept a function that returns a box, and objects with `getBoundingClientRect()` such as the virtual elements of Floating UI. The cursor can point at a control inside an iframe or a mark on a canvas and stays on it when it moves. What is below gets no events, so you can also show a control without opening its tooltip or submenu.
- All steps accept a function that returns an element. It is called when the step runs.
- The cursor now follows its target for any layout change when no step is running. Before, it only noticed scrolling and resizing then.
- When a target is hidden or removed before the cursor leaves, the cursor stays where it is instead of going to the top left corner of the window, and `click()` does not press.
