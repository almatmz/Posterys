# Previous stage material index

The project continues in the same repository. On 24 December 2026, the earlier Python prototype was moved into `legacy/python-prototype/` with its tests, configuration and dependencies. New application code is in `apps/`. Existing documents, diagrams and mockups retain their paths. Commands and links have been updated; dated evidence describes the paths used at the time of each run.

| Preserved material                      | Location                                                                            | Interpretation                                          |
| --------------------------------------- | ----------------------------------------------------------------------------------- | ------------------------------------------------------- |
| Python/OpenCV/MediaPipe prototype       | `legacy/python-prototype/src/prototype.py`, `legacy/python-prototype/src/posterys/` | Earlier standalone reference implementation             |
| Prototype tests                         | `legacy/python-prototype/tests/`                                                    | Existing synthetic core/configuration checks            |
| Prototype dependencies and settings     | `legacy/python-prototype/requirements.txt`, `legacy/python-prototype/config/`       | Python legacy runtime, independent of new client        |
| Research, requirements and initial plan | Earlier files in `docs/`                                                            | Historical stage and proposed functionality             |
| Architecture diagrams and exports       | `diagrams/`                                                                         | Original PlantUML sources and PNGs; preserved unchanged |
| Static UX mockups                       | `docs/ux/`                                                                          | Design references, not proof of implementation          |

Current implementation: [POST-15 setup](../web-desktop-scaffold.md), [ADR 0001](../adr/0001-web-desktop-scaffold.md), [contracts](../../contracts/README.md).

The former root README's prototype-stage description, research context and launch/test instructions are preserved in the [legacy prototype README](../../legacy/python-prototype/README.md). The root README now introduces the current Web/Desktop application.

Original diagrams are not evidence that every component exists. Update or add diagrams in a later reviewed architecture change; do not delete the originals as part of scaffold work.
