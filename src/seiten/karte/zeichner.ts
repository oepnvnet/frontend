// Zeichnet die Fahrzeuge in einer eigenen Fläche über MapLibre: ein Punkt je Fahrzeug, alle in einem Aufruf an die
// Grafikkarte. Gefüllt in der Farbe der Verspätung, ohne Echtzeit nur ein Ring, das gewählte mit dunklem Rand.
// Ein heller Rand in der Farbe des Grunds trennt Punkte, die sich überlappen.

import type { CustomLayerInterface } from "maplibre-gl";
import type { Flotte } from "./flotte.ts";

const ECKEN = `#version 300 es
in vec2 a_lage;
in float a_deckkraft;
in vec2 a_aussehen;
uniform mat4 u_matrix;
uniform float u_pixel;
uniform float u_groesse;
out float v_deckkraft;
out float v_art;
out float v_halb;
void main() {
  gl_Position = u_matrix * vec4(a_lage, 0.0, 1.0);
  float gewaehlt = step(7.5, a_aussehen.y);
  float halb = a_aussehen.x * u_groesse * (1.0 + 0.6 * gewaehlt) + 1.5 + gewaehlt * 1.5;
  v_halb = halb * u_pixel;
  gl_PointSize = 2.0 * v_halb + 2.0;
  v_deckkraft = a_deckkraft;
  v_art = a_aussehen.y;
}`;

const FLAECHE = `#version 300 es
precision highp float;
in float v_deckkraft;
in float v_art;
in float v_halb;
uniform vec3 u_farben[4];
uniform vec3 u_grund;
uniform vec3 u_tinte;
uniform float u_pixel;
out vec4 farbe;
void main() {
  float d = length(gl_PointCoord - 0.5) * (2.0 * v_halb + 2.0);
  float art = v_art;
  float gewaehlt = step(7.5, art); art -= 8.0 * gewaehlt;
  float rand = (1.5 + 1.5 * gewaehlt) * u_pixel;
  float ohne = step(3.5, art); art -= 4.0 * ohne;
  vec3 f = u_farben[int(art + 0.5)];
  float aussen = 1.0 - smoothstep(v_halb - 0.75, v_halb + 0.75, d);
  float kern = 1.0 - smoothstep(v_halb - rand - 0.75, v_halb - rand + 0.75, d);
  // ohne Echtzeit: nur ein Ring von 2 Pixeln, innen Grund
  float loch = ohne * (1.0 - smoothstep(v_halb - rand - 2.0 * u_pixel - 0.75, v_halb - rand - 2.0 * u_pixel + 0.75, d));
  vec3 randFarbe = mix(u_grund, u_tinte, gewaehlt);
  vec3 c = mix(randFarbe, f, kern);
  c = mix(c, u_grund, loch);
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
export interface Zeichnerfarben { stufen: Rgb[]; grund: Rgb; tinte: Rgb }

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
export function baueZeichner(flaeche: HTMLCanvasElement, flotte: Flotte, { farben, groesse }: { farben: () => Zeichnerfarben; groesse: () => number }) {
  const gl = flaeche.getContext("webgl2", { alpha: true, premultipliedAlpha: true, antialias: false, depth: false })!;
  if (!gl) throw new Error("WebGL2 fehlt.");
  const programm = gl.createProgram(), matrix = new Float32Array(16);
  gl.attachShader(programm, baue(gl, gl.VERTEX_SHADER, ECKEN));
  gl.attachShader(programm, baue(gl, gl.FRAGMENT_SHADER, FLAECHE));
  gl.linkProgram(programm);
  if (!gl.getProgramParameter(programm, gl.LINK_STATUS)) throw new Error("Shader der Karte: " + gl.getProgramInfoLog(programm));
  const ort = (n: string) => gl.getUniformLocation(programm, n);
  const orte = { matrix: ort("u_matrix"), pixel: ort("u_pixel"), groesse: ort("u_groesse"), farben: ort("u_farben"), grund: ort("u_grund"), tinte: ort("u_tinte") };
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
  zahlen("a_aussehen", 2, 8, 0);
  gl.useProgram(programm);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  let version = -1, kapazitaet = 0;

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
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, flotte.aussehen, 0, n * 2);
      }
      const f = farben();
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
