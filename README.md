# Grinch Super Punch-Out!! — Edición Navideña 16-Bit

Juego de boxeo arcade estilo 16-bit inspirado en *Super Punch-Out!!*, ambientado en Navidad y desarrollado con **React**, **TypeScript**, **Tailwind CSS** y **HTML5 Canvas**. Todos los gráficos pixel art y los efectos de sonido/música se generan de forma procedimental en el navegador, sin depender de archivos externos de imagen o audio.

---

## Características principales

- **Modo Campeonato y Juego Libre**: enfréntate a los 3 jefes en orden para completar el campeonato y registrar tu marca, o practica combates individuales desde la barra superior.
- **Gráficos 16-Bit y filtro CRT**: motor de renderizado en `<canvas>` con sprites pixel art propios (`spritesGrinch.ts`, `spritesBosses.ts`, `pixelArt.ts`), partículas y modo CRT activable/desactivable.
- **Audio Arcade 100% procedimental**: motor de sonido basado en Web Audio API (`audio.ts`) que sintetiza música (título, pantalla VS, combate, victoria y derrota) y efectos de sonido en tiempo real, con control de silencio.
- **Clasificación persistente (Leaderboard)**: guarda las mejores campañas (hasta 50 registros en `localStorage` bajo `grinch_punchout_leaderboard_v1`) con desglose por combate, puntuación total y tiempo acumulado, ordenable por puntuación o tiempo.
- **Mando virtual en pantalla**: controlador estilo SNES/NES (`NesController.tsx`) pensado para pantallas táctiles o juego con ratón, activado automáticamente en pantallas pequeñas y alternable manualmente.
- **Menú de pausa y entrada de nombre**: soporte para pausa con `ESC` (continuar, reiniciar campeonato o salir) y registro de nombre de jugador (hasta 14 caracteres).

---

## Jefes (Rivales)

| Orden | Nombre | Apodo | Ataque especial |
| :---: | :--- | :--- | :--- |
| 1 | **Pipín el Elfo** | El Travieso del Taller | Salto de Caramelo |
| 2 | **Rodolfo el Reno** | Furia del Trineo | Carga de Nariz Roja |
| 3 | **Papá Noel** | Campeón del Polo Norte | Gancho de Chimenea |

> Los ataques con destello rojo o dorado no pueden bloquearse ni interrumpirse: debes esquivarlos y contraatacar en la ventana de recuperación.

---

## Controles

### Teclado

| Acción | Teclas |
| :--- | :--- |
| **Esquivar izquierda / derecha** | `←` / `→` o `A` / `D` |
| **Cubrirse (Guardia)** | `↓` o `S` |
| **Golpe al cuerpo (izq. / der.)** | `Z` / `X`, `J` / `K` o `Q` / `E` |
| **Golpe a la cabeza (izq. / der.)** | `↑` (o `W`) + golpe izquierdo / derecho |
| **Golpe Estrella** | `Espacio`, `C` o `L` |
| **Golpe Furia (Super)** | `R` |
| **Iniciar / Confirmar** | `Enter` |
| **Pausa** | `Esc` |

También puedes activar el **mando virtual en pantalla** para jugar con ratón o pantalla táctil.

---

## Requisitos e instalación

Requiere **Node.js** (v18 o superior recomendado) y **npm**.

```bash
# Instalar dependencias
npm install

# Iniciar servidor de desarrollo
npm run dev

# Compilar para producción (genera un bundle único con vite-plugin-singlefile)
npm run build

# Previsualizar la compilación de producción
npm run preview
```

---

## Estructura del proyecto

```text
├── index.html                  # Punto de entrada HTML y fuente Press Start 2P
├── package.json                # Dependencias y scripts de Vite
├── vite.config.ts              # Configuración de Vite, Tailwind y vite-plugin-singlefile
└── src/
    ├── App.tsx                 # Interfaz principal, manejo de teclado, modales y HUD
    ├── main.tsx                # Montaje de React
    ├── index.css               # Estilos globales y utilidades Tailwind
    ├── components/
    │   ├── LeaderboardTable.tsx # Tabla y modal de clasificación
    │   ├── NameEntryOverlay.tsx # Pantalla de ingreso de nombre del jugador
    │   ├── NesController.tsx    # Mando virtual estilo 16-bit
    │   └── PauseMenuModal.tsx   # Menú de pausa (ESC)
    ├── game/
    │   ├── engine.ts           # Motor principal de combate, física y bucle de juego
    │   ├── bosses.ts           # Configuración, estadísticas y patrones de los 3 jefes
    │   ├── types.ts            # Tipos TypeScript del juego y del leaderboard
    │   ├── audio.ts            # Sintetizador Web Audio API (música y SFX)
    │   ├── leaderboard.ts      # Persistencia, formato y ordenación de récords
    │   ├── palette.ts          # Paleta de colores 16-bit
    │   ├── pixelArt.ts         # Utilidades de dibujo pixel art en canvas
    │   ├── spritesGrinch.ts    # Sprites del jugador (El Grinch)
    │   └── spritesBosses.ts    # Sprites de los jefes
    └── utils/
        └── cn.ts               # Utilidad para combinar clases CSS
```

---

## Stack tecnológico

- **React 19** + **TypeScript 5.9**
- **Vite 7** + **vite-plugin-singlefile**
- **Tailwind CSS v4**
- **Web Audio API** & **HTML5 Canvas 2D**

Trabajo realizado por Marcos Carmona Cáceres
