# dither-model

[![npm](https://img.shields.io/npm/v/dither-model)](https://www.npmjs.com/package/dither-model) [![tests](https://github.com/KanuSaru/dither-model/actions/workflows/tests.yml/badge.svg)](https://github.com/KanuSaru/dither-model/actions/workflows/tests.yml)

[English](README.md) · Español

Pruébalo en vivo, o suelta ahí tu propio STL: **[spin.erickdonado.com](https://spin.erickdonado.com/es/)**

Cualquier STL como pixel art de 1 bit, girando despacio en tu página. Arrástralo (o usa las flechas) para girarlo tú.

- **Una etiqueta para cualquier página web**: `<dither-model>`, un solo script, sin paso de compilación. Funciona en Neocities, Nekoweb, GitHub Pages o donde sea.
- **Un componente de React**: `<DitherModel />`, solo en el cliente, funciona en Next.js.
- **Una herramienta de línea de comandos** que hace pequeño un archivo CAD grande: de 132.000 triángulos a 9.000 y unos 100 KB, todavía reconocible a los tamaños en que se dibuja.

Usa el mismo tramado ordenado de 4×4 que [dither-moon](https://github.com/KanuSaru/dither-moon) y [dither-player](https://github.com/KanuSaru/dither-player), así que los tres se ven bien juntos. Sin WebGL: un pequeño renderizador por software dibuja un cuadro en pocos milisegundos.

## 1. Haz pequeño el modelo

```bash
npx dither-model cosa.stl -o cosa.json
```

| Opción | |
| --- | --- |
| `-o` | Dónde escribirlo. Por defecto: junto al STL, como `.json` |
| `--triangles` | Más o menos cuántos conservar. Por defecto 9000; 3000–6000 sobra para tamaños pequeños |
| `--cell` | En vez de eso: une todo lo que esté más cerca que esto, en las unidades del archivo |
| `--credit`, `--license` | Se guardan dentro del archivo, para que el crédito viaje con el modelo |

Funcionan los STL binarios y ASCII. Un archivo que no existe, una opción mal escrita o un número que no es número lo detienen con un mensaje que dice cuál. Un `.stl` sin convertir también sirve directamente como `src` (se simplifica en el navegador del visitante), pero un archivo convertido carga mucho más rápido.

## 2. Ponlo en una página

```html
<script src="https://cdn.jsdelivr.net/npm/dither-model@1/dist/dither-model.js"></script>

<dither-model src="cosa.json" width="240" height="120" label="Mi cosa"></dither-model>
```

| Atributo | Por defecto | |
| --- | --- | --- |
| `src` | | Un `.json` convertido o un `.stl` sin convertir |
| `width`, `height` | `240`, `120` | Tamaño en píxeles CSS |
| `pixel-size` | `2` | Píxeles CSS por píxel del modelo; más grande se ve más tosco |
| `spin` | `24` | Segundos por vuelta. `0` lo deja quieto |
| `yaw`, `pitch` | `-25`, `18` | Ángulos iniciales, en grados |
| `orient` | `0 0 0` | Grados alrededor de x, y, z aplicados primero al archivo. Muchos STL tienen Z hacia arriba: prueba `-90 0 0` |
| `zoom` | `0.95` | Cuánto del cuadro llena; nunca se sale del cuadro al girar |
| `dark` | | Cajas que se dibujan oscuras, como una pantalla: `x0 y0 z0 x1 y1 z1`, en las unidades del archivo, con `;` entre cajas |
| `edges` | `true` | Líneas oscuras donde la superficie se dobla; `false` para un aspecto más suave |
| `outline` | `true` | Una línea sólida alrededor de la silueta, para que se vea limpia desde cualquier ángulo |
| `ambient` | `0.08` | Luz en las caras que miran hacia atrás, de 0 a 1 |
| `light` | `-0.4 0.55 0.75` | Dirección de la luz: x a la derecha, y hacia arriba, z hacia ti |
| `draggable` | `true` | Arrastrar y flechas del teclado |
| `sensitivity` | `1` | Cuánto gira al arrastrarlo: `2` el doble, `0.5` la mitad. Las flechas siempre giran 15° |
| `label` | | Lo que muestra, para lectores de pantalla |
| `triangles` | `9000` | Solo para un `.stl` sin convertir |

En los ejes del propio archivo, **y va hacia arriba y +z mira hacia ti**. Si el tuyo sale acostado o al revés, arréglalo con `orient`.

## React

```bash
npm install dither-model
```

```jsx
import { DitherModel } from "dither-model/react";

<DitherModel src="/models/cosa.json" width={240} height={120} spin={20} label="Mi cosa" />
```

`onLoad` se llama cuando el modelo está en pantalla, con su `{ credit, license }`, y otra vez cada vez que carga un `src`, `model` o `triangles` nuevo. Un objeto `model` creado durante el render (`model={decodeModel(json)}`) es un modelo nuevo cada vez: créalo una sola vez, fuera del componente o con `useMemo`. `onError` se llama con el motivo cuando el archivo no se puede cargar o no es un modelo.

## Sin framework

```js
import { createModel } from "dither-model";

const m = createModel(document.querySelector("#cosa"), { src: "cosa.json", width: 320, height: 160 });
await m.ready;
m.update({ spin: 0, yaw: 0 });
m.state; // { yaw, pitch, loaded }
m.destroy();
```

### Guárdalo como PNG

`snapshot()` da un PNG del cuadro en pantalla, en píxeles enteros para que se vea nítido:

```js
const png = await m.snapshot();                                        // como en pantalla
const big = await m.snapshot({ scale: 8, ink: "#111", background: "#fff" }); // cualquier tamaño y colores
```

La etiqueta también lo tiene: `document.querySelector("dither-model").snapshot()`. Para el componente de React, pasa su canvas a la función exportada `snapshot(canvas, opciones)` (ahí `scale` es 1 por defecto).

La etiqueta `<dither-model>` dice lo mismo con eventos que suben por el documento: `dither-model:load` (con `{ credit, license }` como `detail`) y `dither-model:error` (con el error).

También se exportan `parseSTL`, `simplify`, `encodeModel`, `decodeModel`, `prepare` y `renderFrame` (pura; devuelve un `Uint8Array` de píxeles encendidos o apagados), por si quieres dibujarlo en otro lado.

## Aspecto

La tinta es el color del texto donde está el modelo, así que sigue tu tema. Puedes darle otro con una variable CSS:

```css
dither-model { --dm-ink: #e7e2d6; }
```

El fondo queda transparente.

## Bueno saber

- Solo se anima mientras está en pantalla y la pestaña está visible.
- Respeta `prefers-reduced-motion`: se queda quieto, y aún se puede arrastrar.
- Cada archivo de modelo carga una sola vez por página, sin importar cuántas copias lo muestren.
- La luz sigue a quien mira, así que el lado que te da la cara está iluminado, también la parte de atrás.
- **Revisa la licencia de cualquier modelo que uses.** Muchos archivos CAD solo permiten compartirlos con crédito, o solo para uso no comercial.

## Ejemplo: la Steam Deck

`examples/steam-deck/` tiene la carcasa oficial de la Steam Deck de Valve, simplificada. Ese modelo tiene su propia licencia, **CC BY-NC-SA 4.0**, no MIT; ver su README. Está en el repositorio para la demo y no se publica en npm.

```html
<dither-model src="steam-deck.json" dark="-87 -53.5 -1.5 87 53.5 0.5" label="Steam Deck"></dither-model>
```

## Pruébalo

La demo está en [spin.erickdonado.com](https://spin.erickdonado.com/es/). Puedes soltar ahí tu propio STL; se queda en tu navegador. Para correrla en tu computador, sirve el repositorio (`npx serve .`) y abre `/demo/`.

## Licencia

El código es MIT, Erick Donado. Los modelos en `examples/` conservan sus propias licencias.
