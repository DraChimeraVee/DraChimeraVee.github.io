# DraChimeraVee.github.io

Notes and measurements, as a static site (HTML, CSS and JavaScript, no framework, no build step).

- `index.html`: the entry page.
- `sail-vs-llvm/`: every AArch64 instruction recompiled to x86-64 by ScarletNX's native back end (generated from the
  Arm Sail specification) and by LLVM -O2, timed in the same loop. `data/machines.json` lists the machines; each
  machine's file holds its rows (op, instruction, ns per instruction for both sides, their ratio, host instructions
  per guest instruction for both sides), the commit, the date and the method.

The data files come from ScarletNX's `simd_ab` bench; a new run replaces them and nothing else.
