// Nodi e disegni condivisi da tutte le schermate: qui non c'è stato, solo
// funzioni che costruiscono elementi o icone.
const $ = (id) => document.getElementById(id);
const element = (tag, className, text) => {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
};
const svgElement = (tag, attributes) => {
  const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, String(value));
  return node;
};
const hudIcon = (name, modifier = '') => {
  const svg = svgElement('svg', {
    class: `hud-icon hud-icon-${name}${modifier ? ` ${modifier}` : ''}`,
    viewBox: '0 0 32 32', 'aria-hidden': 'true', focusable: 'false',
  });
  const outline = { stroke: '#181018', 'stroke-width': 2, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' };
  if (name === 'heart') {
    svg.appendChild(svgElement('path', {
      class: 'heart-shape',
      d: 'M16 28 C13 25 3 18 3 10.5 C3 4.5 10.5 2 14 6 L16 8 L18 6 C21.5 2 29 4.5 29 10.5 C29 18 19 25 16 28 Z',
    }));
  } else if (name === 'pizza') {
    svg.appendChild(svgElement('path', { class: 'pizza-slice', d: 'M6 10 L26 10 L16 29 Z', fill: '#ffd23a', ...outline }));
    svg.appendChild(svgElement('path', { class: 'pizza-crust', d: 'M4 4 Q16 0 28 4 L27 11 Q16 7 5 11 Z', fill: '#d98a3a', ...outline }));
    for (const [cx, cy, r] of [[13, 15, 2], [19, 17, 2], [15, 23, 1.7]]) {
      svg.appendChild(svgElement('circle', { class: 'pizza-topping', cx, cy, r, fill: '#c83232' }));
    }
  } else if (name === 'shield') {
    svg.appendChild(svgElement('path', {
      class: 'shield-shell',
      d: 'M16 2 L28 6.5 V16 C28 23 22 27.5 16 30 C10 27.5 4 23 4 16 V6.5 Z',
      fill: '#f4f0e8', ...outline,
    }));
    svg.appendChild(svgElement('path', { class: 'shield-cross', d: 'M16 9 V23', stroke: '#d98a3a', 'stroke-width': 3, 'stroke-linecap': 'round' }));
    svg.appendChild(svgElement('circle', { class: 'shield-hole', cx: 11, cy: 13, r: 1.8, fill: '#d98a3a' }));
  } else if (name === 'infinity') {
    svg.appendChild(svgElement('path', {
      class: 'infinity-loop',
      d: 'M10.5 10 C4 10 4 22 10.5 22 C15.5 22 16.5 10 21.5 10 C28 10 28 22 21.5 22 C16.5 22 15.5 10 10.5 10 Z',
      fill: 'none', stroke: '#d98a3a', 'stroke-width': 3.4, 'stroke-linejoin': 'round',
    }));
  } else if (name === 'relic') {
    svg.appendChild(svgElement('path', {
      class: 'relic-shape',
      d: 'M16 3 L27 11 L23 27 L9 27 L5 11 Z',
      fill: '#8ad0e8', ...outline,
    }));
    svg.appendChild(svgElement('path', { d: 'M16 3 L16 27 M5 11 L27 11', stroke: '#2a5a72', 'stroke-width': 1.6, fill: 'none' }));
  } else if (name === 'door') {
    svg.appendChild(svgElement('rect', { class: 'door-shape', x: 5, y: 4, width: 22, height: 24, fill: '#d98a3a', ...outline }));
    svg.appendChild(svgElement('circle', { cx: 22, cy: 17, r: 2.2, fill: '#3a2a18' }));
    svg.appendChild(svgElement('path', { d: 'M11 4 V10 H21 V4', fill: '#8ad0e8', ...outline }));
  } else if (name === 'wind') {
    for (const d of ['M3 11 H20 C24 11 24 5 20 5', 'M3 17 H24 C29 17 29 24 24 24', 'M6 23 H15']) {
      svg.appendChild(svgElement('path', { class: 'wind-line', d, fill: 'none', stroke: '#2a6ad2', 'stroke-width': 2.6, 'stroke-linecap': 'round' }));
    }
  } else if (name === 'ammo') {
    // Il colpo del personaggio: una pallottola tonda con le righe di velocità.
    svg.appendChild(svgElement('circle', { class: 'ammo-ball', cx: 21, cy: 16, r: 7, fill: '#c8ccd6', ...outline }));
    for (const y of [10, 16, 22]) {
      svg.appendChild(svgElement('path', { class: 'ammo-trail', d: `M3 ${y} H10`, fill: 'none', stroke: '#8a8a96', 'stroke-width': 2.4, 'stroke-linecap': 'round' }));
    }
  } else if (name === 'battery') {
    // Batteria del robot: guscio, terminale e livello interno. Il livello è
    // l'unico pezzo che cambia, e la sua larghezza la scrive _setCharge, così
    // l'icona si riempie insieme alla barra e alla percentuale.
    svg.appendChild(svgElement('rect', { class: 'battery-shell', x: 3, y: 7, width: 24, height: 18, rx: 3, fill: '#f4f0e8', ...outline }));
    svg.appendChild(svgElement('rect', { class: 'battery-tip', x: 27.5, y: 12, width: 3.5, height: 8, rx: 1.2, fill: '#f4f0e8', ...outline }));
    svg.appendChild(svgElement('rect', { class: 'battery-level', x: 6.5, y: 10.5, width: BATTERY_LEVEL_WIDTH, height: 11, rx: 1.2, fill: '#4ac85a' }));
  } else if (name === 'friends') {
    svg.appendChild(svgElement('circle', { cx: 23, cy: 9, r: 3.5, fill: '#ffd23a', ...outline }));
    svg.appendChild(svgElement('path', { d: 'M18 27 V21 C18 16 29 16 29 21 V27 Z', fill: '#e88a3a', ...outline }));
    svg.appendChild(svgElement('circle', { cx: 11, cy: 7, r: 4.5, fill: '#f0c9a0', ...outline }));
    svg.appendChild(svgElement('path', { d: 'M3 28 V20 C3 13 19 13 19 20 V28 Z', fill: '#5a8fd8', ...outline }));
  } else {
    throw new Error(`Icona HUD sconosciuta: ${name}`);
  }
  return svg;
};
/**
 * Icona dell'audio per le schermate ferme: cassa con le onde quando si sente,
 * cassa con la croce quando è spento. Le due parti stanno sempre nel disegno e
 * il CSS spegne quella che non serve, così cambiare stato non ricostruisce il
 * nodo e il pulsante non perde il fuoco.
 */
const audioIcon = () => {
  const svg = svgElement('svg', { class: 'audio-icon', viewBox: '0 0 24 24', 'aria-hidden': 'true', focusable: 'false' });
  const ink = { stroke: '#181018', 'stroke-width': 2, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' };
  svg.appendChild(svgElement('path', { class: 'audio-body', d: 'M3 9.4 H7 L12 4.8 V19.2 L7 14.6 H3 Z', fill: '#ffd23a', ...ink }));
  svg.appendChild(svgElement('path', { class: 'audio-wave audio-wave-near', d: 'M15 9 C16.4 10.2 16.4 13.8 15 15', fill: 'none', ...ink }));
  svg.appendChild(svgElement('path', { class: 'audio-wave audio-wave-far', d: 'M17.6 6.4 C20.4 9 20.4 15 17.6 17.6', fill: 'none', ...ink }));
  svg.appendChild(svgElement('path', { class: 'audio-slash', d: 'M15.2 8.4 L21.6 15.6 M21.6 8.4 L15.2 15.6', fill: 'none', stroke: '#c83232', 'stroke-width': 2.6, 'stroke-linecap': 'round' }));
  return svg;
};

/** Larghezza in unità del viewBox del livello interno dell'icona batteria. */
const BATTERY_LEVEL_WIDTH = 17;
const timeText = (seconds) => `${Math.floor(seconds / 60)}:${String(Math.max(0, Math.floor(seconds % 60))).padStart(2, '0')}`;

export { $, element, svgElement, hudIcon, audioIcon, BATTERY_LEVEL_WIDTH, timeText };
