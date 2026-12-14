import type { Lang } from "./messages";
import { canTranslate, translatePhrase } from "./translate";

const textSource = new WeakMap<Text, string>();
const attrSource = new WeakMap<Element, Map<string, string>>();
const ATTRS = ["placeholder", "aria-label", "title", "alt"] as const;
const SKIP = "script,style,noscript,textarea,code,pre,[data-i18n-skip]";

function blocked(node: Node): boolean {
  const el = node instanceof Element ? node : node.parentElement;
  return !el || Boolean(el.closest(SKIP));
}

function translateText(node: Text, lang: Lang) {
  if (blocked(node)) return;
  const current = node.nodeValue ?? "";
  if (!current.trim()) return;
  const stored = textSource.get(node);

  if (stored != null) {
    const expected = translatePhrase(stored, lang);
    if (current === expected) return;
    if (canTranslate(current) && current !== stored) {
      textSource.set(node, current);
      const next = translatePhrase(current, lang);
      if (next !== current) node.nodeValue = next;
      return;
    }
    if (current !== expected) node.nodeValue = expected;
    return;
  }

  if (!canTranslate(current)) return;
  textSource.set(node, current);
  const next = translatePhrase(current, lang);
  if (next !== current) node.nodeValue = next;
}

function translateAttrs(el: Element, lang: Lang) {
  if (blocked(el)) return;
  let bucket = attrSource.get(el);
  for (const name of ATTRS) {
    const current = el.getAttribute(name);
    if (!current?.trim()) continue;
    const stored = bucket?.get(name);
    if (stored != null) {
      const expected = translatePhrase(stored, lang);
      if (current === expected) continue;
      if (canTranslate(current) && current !== stored) {
        if (!bucket) {
          bucket = new Map();
          attrSource.set(el, bucket);
        }
        bucket.set(name, current);
        const next = translatePhrase(current, lang);
        if (next !== current) el.setAttribute(name, next);
        continue;
      }
      if (current !== expected) el.setAttribute(name, expected);
      continue;
    }
    if (!canTranslate(current)) continue;
    if (!bucket) {
      bucket = new Map();
      attrSource.set(el, bucket);
    }
    bucket.set(name, current);
    const next = translatePhrase(current, lang);
    if (next !== current) el.setAttribute(name, next);
  }
}

export function applyI18n(root: ParentNode, lang: Lang) {
  const walk = (node: Node) => {
    if (node instanceof Text) {
      translateText(node, lang);
      return;
    }
    if (!(node instanceof Element) || node.matches(SKIP)) return;
    translateAttrs(node, lang);
    for (const child of Array.from(node.childNodes)) walk(child);
  };
  walk(root as Node);
}

export function syncNode(node: Node, lang: Lang) {
  if (node instanceof Text) translateText(node, lang);
  else if (node instanceof Element) applyI18n(node, lang);
}
