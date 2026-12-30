import { flushSync } from "react-dom";

// Cómo se nota un cambio: por el texto, por lo que aparece, o por el dibujo de una gráfica o de un día del calendario
const ATRIBUTOS = ["class", "d", "data-estado", "style"];

// Dibuja lo que acaba de llegar y suaviza solo lo que cambió. Casi siempre es lo mismo que ya mostraba la copia, y
// entonces no se nota nada.
export function fundir(dibujar: () => void) {
  const cambios = new MutationObserver(() => {});
  cambios.observe(document.body, { subtree: true, childList: true, characterData: true, attributeFilter: ATRIBUTOS });
  flushSync(dibujar); // ya mismo, para saber qué partes cambió
  const partes = new Set(cambios.takeRecords().flatMap(({ type, target, addedNodes }) => {
    return type === "childList" ? [...addedNodes].map(elementoDe) : elementoDe(target);
  }));
  cambios.disconnect();

  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  for (const parte of partes) {
    if (!parte?.isConnected || estaDentroDeOtra(parte, partes)) continue;
    parte.animate({ opacity: [0, 1] }, { duration: 200, easing: "ease-out" });
  }
}

const elementoDe = (nodo: Node) => (nodo instanceof Element ? nodo : nodo.parentElement);

function estaDentroDeOtra(parte: Element, partes: Set<Element | null>) {
  for (let otra = parte.parentElement; otra; otra = otra.parentElement) if (partes.has(otra)) return true;
  return false;
}
