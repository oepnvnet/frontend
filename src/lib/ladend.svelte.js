// Wie viele Teile der Seite noch auf ihre ersten Daten warten. Solange es welche gibt, ist der Inhalt mindestens einen
// Bildschirm hoch: der Fuß steht nicht im Bild und wird nicht weggeschoben, während die Seite wächst. Danach endet die
// Seite mit ihrem Inhalt, ohne leeren Raum vor dem Fuß.
export const ladend = $state({ n: 0 });
