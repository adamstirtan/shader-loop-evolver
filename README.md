# Shader Loop Evolver

Interactive evolution for seamless abstract WebGL shader loops.

The app uses a fixed-length genome and a genetic algorithm. Fitness is human taste: select the loops you like, breed the next generation, and repeat.

## Features

- 12-loop population with animated thumbnails
- Six pattern families: ooze waves, grid cells, Voronoi, rings, blobs, and interference
- Five coordinate systems: normal, kaleidoscope, tunnel, mirror grid, and polar
- Fixed-length 18-gene genomes
- Crossover, mutation, limited elitism, random immigrants, missing-family injection, pattern/coordinate quotas, and near-clone rejection for diversity
- Palette presets plus a custom three-colour palette
- A “Break boredom” wild generation button as an escape hatch when the population gets stale
- Landscape, square, and 9:16 Instagram preview aspects
- PNG export and 6-second WebM recording for later pairing with music

## Run locally

```sh
python3 -m http.server 8000
```

Then visit http://localhost:8000.
