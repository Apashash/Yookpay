import { useEffect } from "react";
import { useLanguage } from "@/components/language-provider";
import { uiLiteralTranslations } from "@/lib/ui-literal-translations";

interface TextTranslationState {
  source: string;
  translated: string;
}

interface AttributeTranslationState {
  source: string;
  translated: string;
}

const textStates = new WeakMap<Text, TextTranslationState>();
const attributeStates = new WeakMap<Element, Map<string, AttributeTranslationState>>();
const LOCALIZED_ATTRIBUTES = ["alt", "aria-description", "aria-label", "placeholder", "title"] as const;
const EXCLUDED_TEXT_PARENT = "script, style, noscript, code, pre, textarea, svg, [contenteditable='true'], [data-i18n-skip]";
const EXCLUDED_ATTRIBUTE_ELEMENT = "script, style, noscript, [data-i18n-skip]";

function preserveWhitespace(source: string, translated: string) {
  const leading = source.match(/^\s*/u)?.[0] ?? "";
  const trailing = source.match(/\s*$/u)?.[0] ?? "";
  return `${leading}${translated}${trailing}`;
}

function translateTextNode(node: Text, language: "fr" | "en") {
  const current = node.data;
  if (!current.trim()) return;

  const previous = textStates.get(node);
  const source =
    previous && (current === previous.source || current === previous.translated)
      ? previous.source
      : current;
  const english = uiLiteralTranslations[source.trim()];
  const translated = language === "en" && english
    ? preserveWhitespace(source, english)
    : source;

  textStates.set(node, { source, translated });
  if (current !== translated) node.data = translated;
}

function translateAttribute(element: Element, name: string, language: "fr" | "en") {
  if (!element.hasAttribute(name)) return;
  const current = element.getAttribute(name) ?? "";
  if (!current.trim()) return;

  const states = attributeStates.get(element) ?? new Map<string, AttributeTranslationState>();
  const previous = states.get(name);
  const source =
    previous && (current === previous.source || current === previous.translated)
      ? previous.source
      : current;
  const english = uiLiteralTranslations[source.trim()];
  const translated = language === "en" && english
    ? preserveWhitespace(source, english)
    : source;

  states.set(name, { source, translated });
  attributeStates.set(element, states);
  if (current !== translated) element.setAttribute(name, translated);
}

function translateElementAttributes(element: Element, language: "fr" | "en") {
  if (element.matches(EXCLUDED_ATTRIBUTE_ELEMENT)) return;
  for (const attribute of LOCALIZED_ATTRIBUTES) {
    translateAttribute(element, attribute, language);
  }
}

function scanNode(node: Node, language: "fr" | "en") {
  if (node instanceof Text) {
    const parent = node.parentElement;
    if (!parent?.closest(EXCLUDED_TEXT_PARENT)) translateTextNode(node, language);
    return;
  }

  if (!(node instanceof Element)) return;
  translateElementAttributes(node, language);

  const attributeElements = node.querySelectorAll(LOCALIZED_ATTRIBUTES.map((name) => `[${name}]`).join(","));
  attributeElements.forEach((element) => translateElementAttributes(element, language));

  const walker = document.createTreeWalker(node, NodeFilter.SHOW_TEXT);
  let textNode = walker.nextNode();
  while (textNode) {
    const parent = textNode.parentElement;
    if (parent && !parent.closest(EXCLUDED_TEXT_PARENT)) {
      translateTextNode(textNode as Text, language);
    }
    textNode = walker.nextNode();
  }
}

export function DocumentTranslator() {
  const { language } = useLanguage();

  useEffect(() => {
    if (!document.body) return;
    scanNode(document.body, language);

    const observer = new MutationObserver((mutations) => {
      for (const mutation of mutations) {
        if (mutation.type === "characterData" && mutation.target instanceof Text) {
          const parent = mutation.target.parentElement;
          if (!parent?.closest(EXCLUDED_TEXT_PARENT)) {
            translateTextNode(mutation.target, language);
          }
        } else if (mutation.type === "attributes" && mutation.target instanceof Element) {
          if (mutation.attributeName) {
            translateAttribute(mutation.target, mutation.attributeName, language);
          }
        } else {
          mutation.addedNodes.forEach((node) => scanNode(node, language));
        }
      }
    });

    observer.observe(document.body, {
      attributes: true,
      attributeFilter: [...LOCALIZED_ATTRIBUTES],
      characterData: true,
      childList: true,
      subtree: true,
    });

    return () => observer.disconnect();
  }, [language]);

  return null;
}
