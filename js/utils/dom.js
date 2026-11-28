/**
 * Small helper for building DOM elements without innerHTML.
 * All text is inserted as text nodes, so user content cannot inject HTML.
 *
 *   el('button', { class: 'btn', onclick: save }, 'Save')
 */
export function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);

  for (const [key, value] of Object.entries(attrs ?? {})) {
    if (value === undefined || value === null || value === false) continue;
    if (key === 'class') node.className = value;
    else if (key.startsWith('on') && typeof value === 'function') {
      node.addEventListener(key.slice(2).toLowerCase(), value);
    } else if (value === true) node.setAttribute(key, '');
    else node.setAttribute(key, String(value));
  }

  appendChildren(node, children);
  return node;
}

/** Appends children, skipping null/undefined/false (so `condition && el(...)` works). */
export function appendChildren(node, ...children) {
  for (const child of children.flat(Infinity)) {
    if (child === null || child === undefined || child === false) continue;
    node.append(child instanceof Node ? child : String(child));
  }
}

/** Replaces all children of a node, with the same rules as appendChildren. */
export function setChildren(node, ...children) {
  node.replaceChildren();
  appendChildren(node, children);
}
