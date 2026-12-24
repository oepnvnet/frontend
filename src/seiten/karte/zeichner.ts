// Zeichnet die Fahrzeuge als eigene Ebene in MapLibre: ein Punkt je Fahrzeug, alle in einem Aufruf an die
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

/**
 * Die Ebene für MapLibre. flotte liefert lage (x, y relativ zum Bezugspunkt, Deckkraft) und aussehen (Halbmesser,
 * Art). vorBild(bezug) läuft vor jedem Zeichnen und rechnet die Lage; bezug ist der Mercator-Punkt, auf den sich
 * die Lage bezieht (die Mitte der Karte, damit die Zahlen auch nah herangezoomt genau bleiben).
 */
export function fahrzeugEbene(flotte: Flotte, { vorBild, farben, groesse }: { vorBild: () => [number, number]; farben: () => Zeichnerfarben; groesse: () => number }): CustomLayerInterface {
  let gl: WebGL2RenderingContext, programm: WebGLProgram, puffer: WebGLBuffer, aussehenPuffer: WebGLBuffer, vao: WebGLVertexArrayObject;
  let version = -1, kapazitaet = 0;
  const orte: Record<string, WebGLUniformLocation | null> = {};
  const matrix = new Float64Array(16);
  return {
    id: "fahrzeuge",
    type: "custom",
    renderingMode: "2d",
    onAdd(_karte, kontext) {
      gl = kontext as WebGL2RenderingContext;
      programm = gl.createProgram();
      gl.attachShader(programm, baue(gl, gl.VERTEX_SHADER, ECKEN));
      gl.attachShader(programm, baue(gl, gl.FRAGMENT_SHADER, FLAECHE));
      gl.linkProgram(programm);
      if (!gl.getProgramParameter(programm, gl.LINK_STATUS)) throw new Error("Shader der Karte: " + gl.getProgramInfoLog(programm));
      for (const n of ["u_matrix", "u_pixel", "u_groesse", "u_farben", "u_grund", "u_tinte"]) orte[n] = gl.getUniformLocation(programm, n);
      puffer = gl.createBuffer();
      aussehenPuffer = gl.createBuffer();
      vao = gl.createVertexArray();
      gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, puffer);
      const lage = gl.getAttribLocation(programm, "a_lage"), deck = gl.getAttribLocation(programm, "a_deckkraft");
      gl.enableVertexAttribArray(lage);
      gl.vertexAttribPointer(lage, 2, gl.FLOAT, false, 12, 0);
      gl.enableVertexAttribArray(deck);
      gl.vertexAttribPointer(deck, 1, gl.FLOAT, false, 12, 8);
      gl.bindBuffer(gl.ARRAY_BUFFER, aussehenPuffer);
      const aus = gl.getAttribLocation(programm, "a_aussehen");
      gl.enableVertexAttribArray(aus);
      gl.vertexAttribPointer(aus, 2, gl.FLOAT, false, 8, 0);
      gl.bindVertexArray(null);
    },
    render(_kontext, eingabe) {
      const bezug = vorBild();
      const n = flotte.anzahl;
      if (!n) return;
      // Matrix der Karte (Mercator 0 bis 1 → Bild) mal Verschiebung zum Bezugspunkt, in doppelter Genauigkeit gerechnet
      const m = eingabe.defaultProjectionData?.mainMatrix ?? eingabe.modelViewProjectionMatrix;
      for (let i = 0; i < 16; i++) matrix[i] = m[i];
      for (let r = 0; r < 4; r++) matrix[12 + r] = m[r] * bezug[0] + m[4 + r] * bezug[1] + m[12 + r];
      gl.useProgram(programm);
      gl.bindVertexArray(vao);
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
      gl.uniformMatrix4fv(orte.u_matrix, false, Float32Array.from(matrix));
      gl.uniform1f(orte.u_pixel, devicePixelRatio || 1);
      gl.uniform1f(orte.u_groesse, groesse());
      gl.uniform3fv(orte.u_farben, f.stufen.flat());
      gl.uniform3fv(orte.u_grund, f.grund);
      gl.uniform3fv(orte.u_tinte, f.tinte);
      gl.drawArrays(gl.POINTS, 0, n);
      gl.bindVertexArray(null);
    },
    onRemove() {
      gl?.deleteBuffer(puffer); gl?.deleteBuffer(aussehenPuffer); gl?.deleteVertexArray(vao); gl?.deleteProgram(programm);
    },
  };
}
