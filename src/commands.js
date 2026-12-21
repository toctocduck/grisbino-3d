// Elenco dei comandi, in un posto solo, per il menu pausa e per la guida.
// Deve restare allineato a src/input.js: i tasti citati sono quelli gestiti.

export const COMMANDS = {
  desktop: [
    { keys: ['WASD'], text: 'muoviti sulle isole' },
    { keys: ['Mouse'], text: 'visuale libera a 360°' },
    { keys: ['Frecce'], text: 'inclina la camera' },
    { keys: ['Spazio'], text: 'salta, doppio salto, planata tenendo premuto' },
    { keys: ['Shift'], text: 'TURBO degli stivali con puzzetta posteriore' },
    { keys: ['E', 'Click'], text: "Colpo di basso, o l'arma dell'amico in campo" },
    { keys: ['Q'], text: 'lancia una fetta raccolta, una per tiro' },
    { keys: ['1', '2', '3'], text: 'poteri temporanei, una carica per uso' },
    { keys: ['P', 'Esc'], text: 'pausa' },
    { keys: ['M'], text: 'audio on/off' },
    { keys: ['\\'], text: 'console dei codici, in pausa' },
  ],
  touch: [
    { keys: ['Levetta'], text: 'muoviti sulle isole' },
    { keys: ['Swipe'], text: 'inclina la camera, poi torna al centro' },
    { keys: ['SALTO/PLANA'], text: 'salta, doppio salto, planata tenendo premuto' },
    { keys: ['TURBO'], text: 'scatto con puzzetta che ferisce dietro' },
    { keys: ['ATTACCA'], text: "Colpo di basso immediato, o l'arma dell'amico" },
    { keys: ['FETTA'], text: 'lancia una fetta raccolta, una per tiro' },
    { keys: ['Icone poteri'], text: 'tocca per attivare un potere' },
    { keys: ['Start'], text: 'pausa' },
    { keys: ['Select'], text: 'audio on/off' },
    { keys: ['Codici'], text: 'console dei codici, dal pannello pausa' },
  ],
  controller: [
    { keys: ['Stick sinistro', 'D-pad'], text: 'muoviti' },
    { keys: ['Stick destro'], text: 'camera' },
    { keys: ['A/Cross'], text: 'salto, doppio salto, planata' },
    { keys: ['B/Cerchio'], text: "Colpo di basso, o l'arma dell'amico" },
    { keys: ['X/Quadrato'], text: 'TURBO con puzzetta' },
    { keys: ['Y/Triangolo'], text: 'lancia una fetta raccolta' },
    { keys: ['LB/RB/LT'], text: 'i tre poteri temporanei' },
    { keys: ['Start'], text: 'pausa' },
    { keys: ['Select'], text: 'audio on/off' },
    { keys: ['D-pad', 'A'], text: 'nei menu: sposta e conferma' },
  ],
  menu: [
    { keys: ['Regioni'], text: 'scegli una regione sulla mappa di Furryland' },
    { keys: ['Sotto-mappa'], text: 'scegli la tappa; le tappe bloccate spiegano cosa manca' },
    { keys: ['Esc'], text: 'dalla sotto-mappa torna alla mappa globale' },
    { keys: ['Collezione'], text: 'schede amici, cimeli trovati e salvataggi .grisb' },
  ],
};

/** Gruppi di comandi adatti al dispositivo in uso. */
export function commandGroups(options = {}) {
  const groups = [];
  if (options.touch) groups.push({ id: 'touch', title: 'Touch', items: COMMANDS.touch });
  else groups.push({ id: 'desktop', title: 'Tastiera e mouse', items: COMMANDS.desktop });
  groups.push({ id: 'controller', title: 'Controller', items: COMMANDS.controller });
  groups.push({ id: 'menu', title: 'Menu e mappa', items: COMMANDS.menu });
  return groups;
}
