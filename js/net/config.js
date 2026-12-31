// Netzwerk-Einstellungen. Der Präfix trennt diese App von anderen auf dem öffentlichen PeerJS-Server.
export const PEER_PREFIX = 'spieleabend-web-v1-';
// Bei jeder Änderung am Austausch zwischen Gast und Gastgeber erhöhen
export const VERSION = 11;
export const PING_EVERY = 4000;
export const HOST_SILENT_AFTER = 20000;
export const MAX_MESSAGE = 8000; // Zeichen, die der Gastgeber von Gästen annimmt

export const peerId = (code) => PEER_PREFIX + code.toLowerCase();
