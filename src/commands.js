// Elenco dei comandi, in un posto solo, per il menu pausa e per la guida.
// Deve restare allineato a src/input.js: i tasti citati sono quelli gestiti.
import { touchUi } from './device.js';

export const COMMANDS = {
  desktop: [
    { keys: ['WASD'], text: 'muoviti sulle isole' },
    { keys: ['Mouse'], text: 'visuale libera a 360°, nelle due viste 3D' },
    { keys: ['Frecce'], text: 'inclina la camera' },
    { keys: ['C'], text: 'in pausa: centratura automatica, la modalità per frecce e croce del controller. Vale solo con la visuale da dietro le spalle' },
    { keys: ['V'], text: "gira fra le quattro visuali: 3D da dietro, 3D dall'alto, 2D laterale, isometrica" },
    { keys: ['Spazio'], text: 'salta, doppio salto, planata tenendo premuto' },
    { keys: ['Shift'], text: 'TURBO degli stivali con puzzetta posteriore' },
    { keys: ['E', 'F'], text: "Colpo di basso, o l'arma dell'amico in campo" },
    { keys: ['Q', 'Click'], text: 'lancia il colpo del personaggio, uno per tiro' },
    { keys: ['1', '2', '3'], text: 'poteri temporanei, una carica per uso' },
    { keys: ['P', 'Esc'], text: 'pausa' },
    { keys: ['M'], text: 'audio on/off' },
    { keys: ['\\'], text: 'console dei codici, in pausa' },
  ],
  // Solo modalità app (?app=1): sul sito il pad touch non compare.
  touch: [
    { keys: ['Levetta'], text: 'muoviti sulle isole' },
    { keys: ['Swipe'], text: 'inclina la camera, poi torna al centro' },
    { keys: ['SALTO'], text: 'salta, doppio salto, planata tenendo premuto' },
    { keys: ['TURBO'], text: 'scatto con puzzetta che ferisce dietro' },
    { keys: ['ATTACCA'], text: "Colpo di basso immediato, o l'arma dell'amico" },
    { keys: ['COLPO'], text: 'lancia il colpo del personaggio, uno per tiro' },
    { keys: ['Icone poteri'], text: 'tocca per attivare un potere' },
    { keys: ['START'], text: 'pausa' },
    { keys: ['SELECT'], text: 'audio on/off' },
    { keys: ['Codici'], text: 'console dei codici, dal pannello pausa' },
    { keys: ['Tendina pausa'], text: 'la visuale: 3D da dietro, 3D in alto, 2D laterale, isometrica' },
    { keys: ['Casella pausa'], text: 'centratura automatica, solo con la visuale da dietro le spalle' },
  ],
  controller: [
    { keys: ['Stick sinistro', 'D-pad'], text: 'muoviti' },
    { keys: ['Stick destro'], text: 'camera libera, come il mouse' },
    { keys: ['D-pad'], text: 'con la camera agganciata: premi la direzione per girarti e andare' },
    { keys: ['A/Cross'], text: 'salto, doppio salto, planata' },
    { keys: ['B/Cerchio'], text: "Colpo di basso, o l'arma dell'amico" },
    { keys: ['X/Quadrato'], text: 'TURBO con puzzetta' },
    { keys: ['Y/Triangolo'], text: 'lancia il colpo del personaggio' },
    { keys: ['LB/RB/LT'], text: 'i tre poteri temporanei' },
    { keys: ['Start'], text: 'pausa' },
    { keys: ['Select'], text: 'audio on/off' },
    { keys: ['D-pad', 'A'], text: 'in pausa: la tendina della visuale e la casella della centratura' },
    { keys: ['D-pad', 'A'], text: 'nei menu: sposta e conferma' },
  ],
  menu: [
    { keys: ['Regioni'], text: 'scegli una regione sulla mappa di Furryland' },
    { keys: ['Sotto-mappa'], text: 'scegli la tappa; le tappe bloccate spiegano cosa manca' },
    { keys: ['Esc'], text: 'dalla sotto-mappa torna alla mappa globale' },
    { keys: ['Collezione'], text: 'schede amici, cimeli trovati e salvataggi .grisb' },
  ],
};

/**
 * Gruppi di comandi per il riepilogo in pausa. In modalità app il pad touch è
 * l'unico modo di giocare, quindi il suo gruppo va in cima; sul sito la
 * tastiera resta il primo gruppo e il touch non compare affatto.
 */
export function commandGroups() {
  const groups = [
    { id: 'desktop', title: 'Tastiera e mouse', items: COMMANDS.desktop },
    { id: 'controller', title: 'Controller', items: COMMANDS.controller },
    { id: 'menu', title: 'Menu e mappa', items: COMMANDS.menu },
  ];
  if (touchUi) groups.unshift({ id: 'touch', title: 'Touch', items: COMMANDS.touch });
  return groups;
}
