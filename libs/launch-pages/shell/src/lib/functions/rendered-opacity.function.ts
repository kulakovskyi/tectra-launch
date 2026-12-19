/** The opacity an element is drawn with: its own times every ancestor's. */
export function renderedOpacity(element: Element): number {
  let opacity = 1;
  for (let node: Element | null = element; node && opacity > 0.001; node = node.parentElement) {
    opacity *= Number.parseFloat(getComputedStyle(node).opacity) || 0;
  }
  return opacity;
}
