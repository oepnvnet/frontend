// Zeichnet die Fahrzeuge in einer eigenen Fläche über MapLibre: ein Punkt je Fahrzeug, alle in einem Aufruf an die
// Grafikkarte. Gefüllt in der Farbe der Verspätung, ohne Echtzeit nur ein Ring, das gewählte mit dunklem Rand. Nah dran
// wird aus dem Punkt ein Schild mit der Linie (schilder.ts).
// Ein heller Rand in der Farbe des Grunds trennt Punkte, die sich überlappen.

import type { CustomLayerInterface } from "maplibre-gl";
import type { Flotte } from "./flotte.ts";
import { FELD, SPALTEN } from "./schilder.ts";

const ECKEN = `#version 300 es
in vec2 a_lage;
in float a_deckkraft;
in vec4 a_aussehen; // Halbmesser, Art, Nummer des Schilds (-1: keins), halbe Breite des Schilds
uniform mat4 u_matrix;
uniform float u_pixel;
uniform float u_groesse;
uniform float u_schild; // 0: Punkte, 1: Schilder mit der Linie, dazwischen der Übergang beim Zoomen
out float v_deckkraft;
flat out float v_art;
out vec2 v_halb;
flat out float v_nr;
out float v_text;
void main() {
  gl_Position = u_matrix * vec4(a_lage, 0.0, 1.0);
  float art = a_aussehen.y;
  float blass = step(15.5, art); art -= 16.0 * blass;
  float gewaehlt = step(7.5, art);
  float schild = u_schild * step(-0.5, a_aussehen.z) * (1.0 - blass);
  float halb = a_aussehen.x * u_groesse * (1.0 + 0.6 * gewaehlt) + 1.5 + gewaehlt * 1.5;
  float hoch = mix(halb, 10.5 + gewaehlt * 1.5, schild);
  v_halb = vec2(max(hoch, mix(halb, a_aussehen.w + 1.5 + gewaehlt * 1.5, schild)), hoch) * u_pixel;
  gl_PointSize = 2.0 * v_halb.x + 2.0;
  v_deckkraft = a_deckkraft * (1.0 - 0.8 * blass);
  v_art = art;
  v_nr = a_aussehen.z;
  v_text = smoothstep(0.5, 1.0, schild);
}`;

const FLAECHE = `#version 300 es
precision highp float;
in float v_deckkraft;
flat in float v_art;
in vec2 v_halb;
flat in float v_nr;
in float v_text;
uniform vec3 u_farben[4];
uniform vec3 u_schrift[4];
uniform vec3 u_grund;
uniform vec3 u_tinte;
uniform float u_pixel;
uniform sampler2D u_texte;
uniform vec4 u_feld; // Breite und Höhe eines Felds in Bildpunkten, Spalten, Seite des Bilds
uniform float u_scharf;
out vec4 farbe;
void main() {
  vec2 p = (gl_PointCoord - 0.5) * (2.0 * v_halb.x + 2.0);
  // Abstand zur Mittellinie eines liegenden Rechtecks mit runden Enden; beim Punkt ist es ein Kreis
  float d = length(vec2(max(abs(p.x) - (v_halb.x - v_halb.y), 0.0), p.y));
  float halb = v_halb.y;
  float art = v_art;
  float gewaehlt = step(7.5, art); art -= 8.0 * gewaehlt;
  float rand = (1.5 + 1.5 * gewaehlt) * u_pixel;
  float ohne = step(3.5, art); art -= 4.0 * ohne;
  int stufe = int(art + 0.5);
  float aussen = 1.0 - smoothstep(halb - 0.75, halb + 0.75, d);
  float kern = 1.0 - smoothstep(halb - rand - 0.75, halb - rand + 0.75, d);
  // ohne Echtzeit: nur ein Ring von 2 Pixeln, innen Grund
  float loch = ohne * (1.0 - smoothstep(halb - rand - 2.0 * u_pixel - 0.75, halb - rand - 2.0 * u_pixel + 0.75, d));
  vec3 randFarbe = mix(u_grund, u_tinte, gewaehlt);
  vec3 c = mix(randFarbe, u_farben[stufe], kern);
  c = mix(c, u_grund, loch);
  if (v_text > 0.0) {
    vec2 q = p / u_pixel * u_scharf;
    vec2 mitte = (vec2(mod(v_nr, u_feld.z), floor(v_nr / u_feld.z)) + 0.5) * u_feld.xy;
    float t = abs(q.x) < u_feld.x * 0.5 && abs(q.y) < u_feld.y * 0.5 ? texture(u_texte, (mitte + q) / u_feld.w).a : 0.0;
    c = mix(c, mix(u_schrift[stufe], u_tinte, ohne), t * v_text);
  }
  float a = aussen * v_deckkraft;
  if (a <= 0.0) discard;
  farbe = vec4(c * a, a);
}`;

function baue(gl: WebGL2RenderingContext, art: number, text: string) {
  const s = gl.createShader(art)!;
  gl.shaderSource(s, text);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error("Shader der Karte: " + gl.getShaderInfoLog(s));
  return s;
}

/** Rot, Grün, Blau zwischen 0 und 1. */
export type Rgb = [number, number, number];
/** stufen: gut, zäh, schlecht, ohne. */
export interface Zeichnerfarben { stufen: Rgb[]; schrift: Rgb[]; grund: Rgb; tinte: Rgb }

const leuchtdichte = (f: Rgb) => { const [r, g, b] = f.map((x) => (x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4)); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
/** Schwarz oder weiß, was auf der Farbe besser zu lesen ist. */
export const schriftAuf = (f: Rgb): Rgb => { const l = leuchtdichte(f); return 1.05 / (l + 0.05) >= (l + 0.05) / 0.058 ? [1, 1, 1] : [0.086, 0.086, 0.086]; };

/** Farbe aus CSS (#rrggbb oder rgb(…)) als drei Zahlen zwischen 0 und 1. */
export function rgb(text: string): Rgb {
  const t = String(text).trim();
  if (t.startsWith("#")) {
    const h = t.length === 4 ? t.slice(1).split("").map((c) => c + c).join("") : t.slice(1, 7);
    return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255) as Rgb;
  }
  const m = t.match(/[\d.]+/g);
  return m ? m.slice(0, 3).map((x) => +x / 255) as Rgb : [0.5, 0.5, 0.5];
}

/** Die Matrix der Karte (Mercator 0 bis 1 → Bild), spaltenweise. */
export type Matrix = ArrayLike<number>;

/**
 * Zeichnet die Fahrzeuge in eine eigene Fläche über der Karte. So muss MapLibre Straßen und Namen nur neu zeichnen, wenn
 * sich die Karte bewegt, nicht in jedem Bild, in dem ein Fahrzeug weiterrückt. flotte liefert lage (x, y relativ zum
 * Bezugspunkt, Deckkraft) und aussehen (Halbmesser, Art). zeichne(matrix, bezug): bezug ist der Mercator-Punkt, auf den sich
 * die Lage bezieht (nahe der Mitte der Karte, damit die Zahlen auch nah herangezoomt genau bleiben).
 */
export function baueZeichner(flaeche: HTMLCanvasElement, flotte: Flotte, { farben, groesse, schild }: { farben: () => Zeichnerfarben; groesse: () => number; schild: () => number }) {
  const gl = flaeche.getContext("webgl2", { alpha: true, premultipliedAlpha: true, antialias: false, depth: false })!;
  if (!gl) throw new Error("WebGL2 fehlt.");
  const programm = gl.createProgram(), matrix = new Float32Array(16);
  gl.attachShader(programm, baue(gl, gl.VERTEX_SHADER, ECKEN));
  gl.attachShader(programm, baue(gl, gl.FRAGMENT_SHADER, FLAECHE));
  gl.linkProgram(programm);
  if (!gl.getProgramParameter(programm, gl.LINK_STATUS)) throw new Error("Shader der Karte: " + gl.getProgramInfoLog(programm));
  const ort = (n: string) => gl.getUniformLocation(programm, n);
  const orte = { matrix: ort("u_matrix"), pixel: ort("u_pixel"), groesse: ort("u_groesse"), farben: ort("u_farben"), grund: ort("u_grund"), tinte: ort("u_tinte"), schrift: ort("u_schrift"), schild: ort("u_schild"), feld: ort("u_feld"), scharf: ort("u_scharf") };
  const puffer = gl.createBuffer(), aussehenPuffer = gl.createBuffer(), vao = gl.createVertexArray();
  gl.bindVertexArray(vao);
  const zahlen = (name: string, anzahl: number, schritt: number, ab: number) => {
    const a = gl.getAttribLocation(programm, name);
    gl.enableVertexAttribArray(a);
    gl.vertexAttribPointer(a, anzahl, gl.FLOAT, false, schritt, ab);
  };
  gl.bindBuffer(gl.ARRAY_BUFFER, puffer);
  zahlen("a_lage", 2, 12, 0);
  zahlen("a_deckkraft", 1, 12, 8);
  gl.bindBuffer(gl.ARRAY_BUFFER, aussehenPuffer);
  zahlen("a_aussehen", 4, 16, 0);
  gl.useProgram(programm);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  const texte = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texte);
  for (const [k, w] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, w);
  let version = -1, kapazitaet = 0, textVersion = -1;

  return {
    zeichne(m: Matrix, bezug: [number, number]) {
      gl.viewport(0, 0, flaeche.width, flaeche.height);
      gl.clear(gl.COLOR_BUFFER_BIT);
      const n = flotte.anzahl;
      if (!n) return;
      // Matrix der Karte mal Verschiebung zum Bezugspunkt, in doppelter Genauigkeit gerechnet
      for (let i = 0; i < 12; i++) matrix[i] = m[i];
      for (let r = 0; r < 4; r++) matrix[12 + r] = m[r] * bezug[0] + m[4 + r] * bezug[1] + m[12 + r];
      if (flotte.kapazitaet !== kapazitaet) {
        kapazitaet = flotte.kapazitaet;
        gl.bindBuffer(gl.ARRAY_BUFFER, puffer);
        gl.bufferData(gl.ARRAY_BUFFER, flotte.lage.byteLength, gl.DYNAMIC_DRAW);
        gl.bindBuffer(gl.ARRAY_BUFFER, aussehenPuffer);
        gl.bufferData(gl.ARRAY_BUFFER, flotte.aussehen.byteLength, gl.DYNAMIC_DRAW);
        version = -1;
      }
      gl.bindBuffer(gl.ARRAY_BUFFER, puffer);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, flotte.lage, 0, n * 3);
      if (version !== flotte.version) {
        version = flotte.version;
        gl.bindBuffer(gl.ARRAY_BUFFER, aussehenPuffer);
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, flotte.aussehen, 0, n * 4);
      }
      const f = farben(), s = schild(), schilder = flotte.schilder;
      if (s > 0 && schilder && textVersion !== schilder.version) {
        textVersion = schilder.version;
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, schilder.bild);
      }
      gl.uniform1f(orte.schild, schilder ? s : 0);
      gl.uniform4f(orte.feld, FELD.breite * FELD.scharf, FELD.hoehe * FELD.scharf, SPALTEN, schilder?.bild.width ?? 1);
      gl.uniform1f(orte.scharf, FELD.scharf);
      gl.uniform3fv(orte.schrift, f.schrift.flat());
      gl.uniformMatrix4fv(orte.matrix, false, matrix);
      gl.uniform1f(orte.pixel, devicePixelRatio || 1);
      gl.uniform1f(orte.groesse, groesse());
      gl.uniform3fv(orte.farben, f.stufen.flat());
      gl.uniform3fv(orte.grund, f.grund);
      gl.uniform3fv(orte.tinte, f.tinte);
      gl.drawArrays(gl.POINTS, 0, n);
    },
    /** Gibt die Grafikkarte frei; ein Browser hält nur wenige solcher Flächen zugleich. */
    weg() { gl.getExtension("WEBGL_lose_context")?.loseContext(); },
  };
}

/** Eine Ebene für MapLibre, die nichts zeichnet, sondern in jedem Bild der Karte deren Matrix weitergibt. */
export const matrixEbene = (melde: (matrix: Matrix) => void): CustomLayerInterface => ({
  id: "fahrzeuge", type: "custom", renderingMode: "2d",
  render: (_kontext, eingabe) => melde(eingabe.defaultProjectionData?.mainMatrix ?? eingabe.modelViewProjectionMatrix),
});
