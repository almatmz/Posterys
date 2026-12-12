# Previous stage material index

The project continues in the same repository. Earlier files are preserved at their existing paths, rather than moved, so prototype commands and document links remain useful. New application code is in `apps/`.

| Preserved material | Location | Interpretation |
| --- | --- | --- |
| Python/OpenCV/MediaPipe prototype | `src/prototype.py`, `src/posterys/` | Earlier standalone reference implementation |
| Prototype tests | `tests/` | Existing synthetic core/configuration checks |
| Prototype dependencies and settings | `requirements.txt`, `config/` | Python legacy runtime, independent of new client |
| Research, requirements and initial plan | Earlier files in `docs/` | Historical stage and proposed functionality |
| Architecture diagrams and exports | `diagrams/` | Original PlantUML sources and PNGs; preserved unchanged |
| Static UX mockups | `docs/ux/` | Design references, not proof of implementation |

Current implementation: [POST-15 setup](../web-desktop-scaffold.md), [ADR 0001](../adr/0001-web-desktop-scaffold.md), [contracts](../../contracts/README.md).

Original diagrams are not evidence that every component exists. Update or add diagrams in a later reviewed architecture change; do not delete the originals as part of scaffold work.
