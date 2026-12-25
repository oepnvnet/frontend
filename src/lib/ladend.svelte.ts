// Wie viele Teile der Seite noch auf ihre ersten Daten warten. Solange es welche gibt, ist der Inhalt mindestens einen
// Bildschirm hoch und ohne Fuß: der käme sonst ins Bild und würde weggeschoben, während die Seite wächst. Danach endet die
// Seite mit ihrem Inhalt und dem Fuß gleich darunter.
// neu: wie viele Teile schon etwas zeigen und es gerade durch eine neue Antwort ersetzen; dann läuft oben die Ladelinie.
export const ladend = $state({ n: 0, neu: 0 });
