# Posterys shared problem evidence and related work

This review connects user needs, scientific approaches, existing products and technology choices to the [Posterys course MVP](charter.md).

## Review scope

The review builds on the [October 2026 team report](https://docs.google.com/document/d/1ozC7s9Gv_CD32tUh_pMsK2LaQbnglrGmf8uyfv52y80/edit). It includes 14 scientific publications from 2022-2026 [1]-[14] and official product/technology sources [15]-[33]. Selection focuses on seated monitoring, pose reliability, interpretable measurements and feedback relevant to the course MVP.

Publication identities were checked against publisher and institutional records. The analysis uses available papers, abstracts and the team's literature synthesis. For [11], publisher full text was unavailable; its entry is limited to the documented approach, with no numerical performance claims. Different tasks and evaluation metrics are considered separately.

Foot-assessment studies are excluded because footprint analysis is outside the MVP. The review is a focused analysis of a selected collection, rather than a systematic review or a pooled accuracy benchmark.

## Reported user evidence

The October 2026 team report documents five discussions with adult students and office workers. The findings below summarise that report's edited interview notes, including translated answers. The convenience sample identifies requirements and anticipated barriers; it does not estimate population prevalence or establish health benefits.

| Record | Participant profile | Reported date and format | Reported duration |
| --- | --- | --- | --- |
| R01 / P01 | University student | 12 October 2026, voice call | 15 minutes |
| R02 / P02 | Accountant | 12 October 2026, voice call | 12 minutes |
| R03 / P03 | Project manager | 12 October 2026, video call | 18 minutes |
| R04 / P04 | University student | 13 October 2026, text chat | 20 minutes |
| R05 / P05 | Third-year IT student | 16 October 2026, video call | 15 minutes |

| Reported finding | Evidence in the supplied synthesis | Requirement and course decision |
| --- | --- | --- |
| Focused work makes breaks and position changes easy to forget. | R01, R02 and R04 describe long seated work; R03 describes consecutive meetings. | Explicit monitoring controls and understandable feedback: FR-01 through FR-04, SC-02/SC-03. |
| Camera use creates privacy concerns. | R01/R02 prefer local processing and no raw-media retention; R04 asks for storage control. | Keep live frames local; make image processing an explicit consented request: NFR-04, SC-04/SC-06. |
| Reminder timing preferences differ. | R01 proposes long intervals and mute; R03 wants presentation-time suppression; R05 proposes short delays. | Expose duration/repeat/mute rather than infer one universally correct delay: FR-06, SC-07. Automatic presentation detection is deferred. |
| Explanations influence trust. | R01 requests visual markings; R04/R05 ask for measurements, sources and uncertainty. | Show landmarks, units and missing-data states: FR-04/FR-09, SC-03/SC-05. |
| Full-body capture is difficult in some environments. | R01 reports limited space; R02 rejects an open-office capture; R04/R05 can arrange home capture. | Keep occasional image capture separate from seated monitoring; limit course measurements to declared front-view geometry. |
| Some users value history and reports. | R03 requests statistics/PDF; R04/R05 value progress records. | Retain as longer-term requirements; cloud history and PDF are outside the confirmed course MVP. |
| Workplaces impose installation and camera constraints. | R02 describes installation restrictions; R03 raises camera contention and CPU use. | Test busy/denied cameras and measure resources; do not promise installation without organisational approval. |

The findings support local processing, visible uncertainty and configurable reminders. The hybrid architecture and numeric thresholds are engineering choices evaluated through the criteria in the charter.

## Critical literature synthesis

### Transfer from research tasks to seated monitoring

The most direct seated comparison is Carneros-Prado et al. [8], which evaluates MediaPipe-based features and alternative classifiers with participant-separated validation. This supports held-out-user evaluation; it does not establish accuracy for the project's users and camera layouts. Xu et al. [2] examines a seated wheelchair interaction task, showing that a seated vision-to-assessment pipeline can be studied while leaving task and population transfer unresolved.

Construction work [1], [5] and garment manufacturing [6] show how task-specific environments influence pose estimation and assessment. A pipeline validated around lifting, cutting or reaching must be evaluated again for ordinary desk use. Frame count is not the number of independent participants. Published scores across these different tasks must not be treated as a matched model benchmark.

### Geometry, learned scoring and observability

Paudel et al. [13] explicitly incorporates body-angle reliability; this supports refusing unavailable measurements instead of issuing a score for every frame. ME-WARD [3] compares inertial and video-derived measurements, illustrating why agreement must be assessed for the measurement and capture setup used. Guidolin et al. [10] combines sensing and musculoskeletal constraints under occlusion; additional sensing cannot be assumed available in a webcam-only MVP.

Ding et al. [11] represents an image-based learned-assessment alternative, while Chatzis et al. [14] learns from skeletal representations. These alternatives are relevant comparators, but their outputs do not remove the need for understandable definitions and an independent reference. Posterys starts with visible projected measurements because users should be able to understand which relationship is measured and when it is unavailable.

### Temporal feedback and interpretation limits

Zamorano Nunez et al. [4] studies continuous monitoring and feedback, and Rao et al. [9] studies task-specific corrective feedback for squats. Both inform feedback design without demonstrating long-term benefit for desk users. Wang et al. [12] combines video and pressure information for workload estimation; load and posture are distinct quantities. Webcam geometry alone does not directly measure muscle tension.

Yang et al. [7] separates acquisition, pose estimation and ergonomic-risk assessment. Posterys therefore evaluates software lifecycle, landmark/measurement availability, temporal decisions and user understanding separately. The analyser is a reference-relative geometric baseline, not a complete RULA or REBA implementation. Its 6-degree, 0.12 and 0.15 defaults are experimental project settings, not values validated by these publications.

### Structured publication analysis

The table relates each study's approach and limitations to the Posterys design.

| Ref. and study | Approach and evaluated context | Relevant evidence | Transfer limit and project implication |
| --- | --- | --- | --- |
| [1] Fan et al., 2024 | ConstructionPose3D and a construction-focused 3D pose/ergonomic pipeline. | Domain-specific data is part of model development. | Construction capture differs from desk use; describe users and environments, and test transfer. |
| [2] Xu et al., 2026 | Vision-based 3D ergonomic assessment of wheelchair/cabinet interaction. | A defined seated task can connect visual estimation and assessment. | Reaching and wheelchair geometry differ from laptop work; evaluate the target task separately. |
| [3] Gonzalez-Alonso et al., 2025 | ME-WARD uses joint-angle data from inertial and video tracking for RULA. | Different sensing routes support measurement comparison. | Sensor setup and viewpoint affect agreement; validate each supported measurement. |
| [4] Zamorano Nunez et al., 2026 | Continuous vision-based monitoring and feedback in a lifting task. | Integrates temporal assessment with alerts. | Technical feedback operation is not injury-prevention evidence; measure delay and false alerts. |
| [5] Chen et al., 2024 | Lightweight 3D pose estimation/tracking for construction assessment. | Integrates pose recognition with an application-specific assessment. | Construction observations do not validate desk-camera performance; use an independent target-view reference. |
| [6] Tan et al., 2025 | Attention-enhanced YOLO/HRNet for garment-task assessment. | Addresses difficult industrial observations and compares ergonomic outputs. | Limited task/cohort evaluation restricts generalisation; include visibility failures in the pilot. |
| [7] Yang et al., 2024 | Systematic review of acquisition, pose estimation and risk methods. | Organises stages, inputs and evaluation approaches. | Heterogeneous tasks/metrics prevent a single accuracy ranking; evaluate matched stages and protocols. |
| [8] Carneros-Prado et al., 2024 | MediaPipe features with MLP/KAN seated-posture classification. | Participant-separated testing directly informs seated evaluation. | Controlled samples do not cover all desk layouts; keep held-out users and an explainable baseline. |
| [9] Rao et al., 2025 | Pose-based squat classification and corrective feedback. | Connects pose analysis to task-specific feedback. | Exercise and stereo-video context differ from a frontal laptop; check observability before transferring feedback. |
| [10] Guidolin et al., 2024 | Multimodal inverse kinematics and musculoskeletal constraints under occlusion. | Additional sensing can address unavailable visual information. | Extra hardware exceeds the ordinary-camera baseline; mark unreliable RGB observations unknown. |
| [11] Ding et al., 2024 | Attention-based CNN for whole-body postural assessment. | Provides a learned image-based alternative to explicit geometric rules. | Assessment labels do not independently establish health validity; retain interpretable measurement definitions. |
| [12] Wang et al., 2023 | Video pose, fuzzy REBA and pressure-insole information for material handling. | Distinguishes postural scoring from external-load estimation. | Additional load sensing and handling assumptions do not transfer directly to sitting; do not claim muscle-strain estimation. |
| [13] Paudel et al., 2022 | 3D pose assessment with body-angle reliability decisions. | Reliability gating is part of the assessment process. | Occlusion remains a limitation; test coverage and incorrect assessments of unknown input. |
| [14] Chatzis et al., 2022 | Variational skeletal representation for ergonomic-risk estimation. | Models relationships between body parts for learned assessment. | Agreement with score labels is not a clinical outcome; separate classification, transfer and health claims. |

### Decisions derived from the review

The selected design combines local inference, quality gating, documented pixel-space measurements and explicit unavailable outputs. Evaluation uses held-out participants and compares temporal decisions with the same unsmoothed baseline on identical observations. The main outcomes are measurement availability, false transitions, response delay and user understanding.

## Existing systems compared on common criteria

Four systems are compared against nine common criteria using official product descriptions [15]-[20]. ND means the consulted sources did not establish the capability. The comparison covers documented features rather than independently measured accuracy.

| Criterion | SitApp [15] | Nekoze [16] | PostureScreen [17], [18] | UPRIGHT GO and app [19], [20] |
| --- | --- | --- | --- | --- |
| Primary workflow | Everyday seated webcam monitoring. | Camera-based hunched-position warning. | Professional posture/movement assessment. | Wearable posture training. |
| Documented platform | Windows, macOS, Linux. | macOS. | iPhone/iPad. | Mobile companion app; iPhone/iPad listing consulted. |
| Input | Ordinary webcam. | Camera/face recognition. | Guided photos and movement modules. | Upper-back trainer sensor. |
| Feedback | Visual and voice nudges. | Hunched-position warning. | Measurements and professional assessment outputs. | Device vibration and app feedback. |
| Guided image/body assessment | ND for a comparable guided upload assessment. | ND. | Photo assessments and movement/video modules documented. | ND for image assessment. |
| Personalisation | Demonstrate intended and slouched positions. | Detailed reference procedure ND. | Practitioner validates detected landmarks. | Calibration, delay and sensitivity/range controls. |
| History and reports | Posture metrics/trends; PDF export ND. | ND. | Comparison/trend reports. | Goals and progress statistics; PDF ND. |
| Data-handling disclosure | Vendor states local/offline processing with no camera-image upload. | Developer declares no data collection. | Assessment records and optional remote/cloud services; handling depends on service. | App privacy disclosure applies; no camera is used in the documented trainer workflow. |
| Additional hardware | Existing webcam. | Existing camera. | Compatible phone/tablet. | Dedicated wearable trainer. |

SitApp provides local personalised monitoring; Nekoze focuses on a lightweight Mac workflow. PostureScreen targets professional assessment, while UPRIGHT avoids camera framing through a wearable. Posterys focuses on a reproducible Web/Desktop integration with limited image measurements, explicit quality/consent states and a documented evaluation. Its justification is this bounded engineering workflow rather than a claim that local monitoring is unique.

## Technology alternatives and decisions

The alternatives are evaluated against local seated privacy, shared Web/Desktop UI, explicit image processing, implementation effort and reproducibility. Official documentation [21]-[33] supports the capability descriptions; the selection reflects the project's requirements.

| Decision | Alternatives | Requirement-based trade-off | Selected baseline and status |
| --- | --- | --- | --- |
| Pose estimation | MediaPipe Pose Landmarker [21]; Ultralytics YOLO Pose [22]; MoveNet [23]. | MediaPipe provides the 33-point contract already used by calibration. Standard pretrained YOLO/MoveNet layouts differ, so substitution requires an adapter and measurement review. | MediaPipe Pose Lite in a client worker is implemented. Other detectors remain possible controlled comparators. |
| API framework | FastAPI [24]; Django REST framework [25]; NestJS [26]. | FastAPI fits the Python image-quality/CV boundary and generated contracts. DRF is reasonable for a larger Django data application. NestJS fits a TypeScript server but adds a Python CV service boundary for the current team. | FastAPI is implemented. Authentication and durable services are outside the MVP. CPU-heavy inference still needs profiling/worker design [33]. |
| Storage | PostgreSQL [27]; SQLite [28]; MongoDB [29]. | Relational accounts/sessions suit PostgreSQL in a future shared service; SQLite is suitable for a local store; MongoDB is a document-oriented alternative. None is necessary to demonstrate ephemeral course sessions. | Current process-memory storage is the disclosed MVP baseline. PostgreSQL is a longer-term preference, not an installed or benchmarked database. |
| Desktop delivery | Electron [30]; Tauri [31]; browser/PWA only [32]. | Electron shares the Chromium rendering/runtime path already tested by the team. Tauri adds native toolchain/system-webview considerations. Browser page lifecycle cannot be assumed to provide native background-agent behaviour. | Electron is implemented; Web remains foreground. Course reminders run during active desktop monitoring. No resource superiority is claimed. |
| Processing boundary | All server; all client; hybrid [21], [24]. | Continuous server capture conflicts with reported privacy/offline needs. All-client processing can work but constrains deployment to client devices. A hybrid boundary adds API coordination and explicit consent. | Live landmarks stay local; selected images use an explicit API request. Per-frame upload is absent. Full server-side pose inference is still pending. |

[ADR 0001](../adr/0001-web-desktop-scaffold.md) records the runtime, worker and isolation decisions; lockfiles and asset hashes identify the implementation versions. The [session](../POST-14/README.md) and [image](../POST-16/README.md) contracts define data flow and failure behaviour.

## References

Online references [15]-[33] were accessed on 17 December 2026.

[1] C. Fan, Q. Mei, and X. Li, "3D pose estimation dataset and deep learning-based ergonomic risk assessment in construction," *Automation in Construction*, vol. 164, Art. no. 105452, 2024, doi: [10.1016/j.autcon.2024.105452](https://doi.org/10.1016/j.autcon.2024.105452).

[2] Y. Xu, Z. Yang, T. Sun, and J. Ning, "Automated Ergonomic Risk Assessment of Wheelchair Users During Cabinet Interaction Using Vision-Based 3D Pose Estimation," *Sensors*, vol. 26, no. 9, Art. no. 2893, 2026, doi: [10.3390/s26092893](https://doi.org/10.3390/s26092893).

[3] J. Gonzalez-Alonso, P. Martin-Tapia, D. Gonzalez-Ortega, M. Anton-Rodriguez, F. J. Diaz-Pernas, and M. Martinez-Zarzuela, "ME-WARD: A multimodal ergonomic analysis tool for musculoskeletal risk assessment from inertial and video data in working places," *Expert Systems with Applications*, vol. 278, Art. no. 127212, 2025, doi: [10.1016/j.eswa.2025.127212](https://doi.org/10.1016/j.eswa.2025.127212).

[4] G. A. Zamorano Nunez et al., "Real-Time Automated Ergonomic Monitoring: A Bio-Inspired System Using 3D Computer Vision," *Biomimetics*, vol. 11, no. 2, Art. no. 88, 2026, doi: [10.3390/biomimetics11020088](https://doi.org/10.3390/biomimetics11020088).

[5] W. Chen, D. Gu, and J. Ke, "Real-time ergonomic risk assessment in construction using a co-learning-powered 3D human pose estimation model," *Computer-Aided Civil and Infrastructure Engineering*, vol. 39, no. 9, pp. 1337-1353, 2024, doi: [10.1111/mice.13139](https://doi.org/10.1111/mice.13139).

[6] Y. Tan, Z. Yang, and Z. Wu, "YOLO-HRNet with Attention Mechanism: For Automated Ergonomic Risk Assessment in Garment Manufacturing," *Applied Sciences*, vol. 15, no. 24, Art. no. 12950, 2025, doi: [10.3390/app152412950](https://doi.org/10.3390/app152412950).

[7] Z. Yang, D. Song, J. Ning, and Z. Wu, "A Systematic Review: Advancing Ergonomic Posture Risk Assessment Through the Integration of Computer Vision and Machine Learning Techniques," *IEEE Access*, vol. 12, pp. 180481-180519, 2024, doi: [10.1109/ACCESS.2024.3509447](https://doi.org/10.1109/ACCESS.2024.3509447).

[8] D. Carneros-Prado, L. Cabanero-Gomez, E. Johnson, I. Gonzalez, J. Fontecha, and R. Hervas, "A Comparison Between Multilayer Perceptrons and Kolmogorov-Arnold Networks for Multi-Task Classification in Sitting Posture Recognition," *IEEE Access*, vol. 12, pp. 180198-180209, 2024, doi: [10.1109/ACCESS.2024.3510034](https://doi.org/10.1109/ACCESS.2024.3510034).

[9] P. Rao, C. S. Asha, and P. R. Rao, "Real-Time Posture Correction of Squat Exercise: A Deep Learning Approach for Performance Analysis and Error Correction," *IEEE Access*, vol. 13, pp. 39557-39571, 2025, doi: [10.1109/ACCESS.2025.3545207](https://doi.org/10.1109/ACCESS.2025.3545207).

[10] M. Guidolin, M. Vanuzzo, S. Michieletto, and M. Reggiani, "Enhancing Real-Time Body Pose Estimation in Occluded Environments Through Multimodal Musculoskeletal Modeling," *IEEE Robotics and Automation Letters*, vol. 9, no. 12, pp. 10748-10755, 2024, doi: [10.1109/LRA.2024.3478569](https://doi.org/10.1109/LRA.2024.3478569).

[11] Z. Ding, W. Li, J. Yang, P. Ogunbona, and L. Qin, "An attention-based CNN for automatic whole-body postural assessment," *Expert Systems with Applications*, vol. 238, Art. no. 122391, 2024, doi: [10.1016/j.eswa.2023.122391](https://doi.org/10.1016/j.eswa.2023.122391).

[12] Z. Wang, W. Wang, J. Chen, X. Zhang, and Z. Miao, "Posture Risk Assessment and Workload Estimation for Material Handling by Computer Vision," *International Journal of Intelligent Systems*, vol. 2023, Art. no. 2085251, 2023, doi: [10.1155/2023/2085251](https://doi.org/10.1155/2023/2085251).

[13] P. Paudel, Y.-J. Kwon, D.-H. Kim, and K.-H. Choi, "Industrial Ergonomics Risk Analysis Based on 3D-Human Pose Estimation," *Electronics*, vol. 11, no. 20, Art. no. 3403, 2022, doi: [10.3390/electronics11203403](https://doi.org/10.3390/electronics11203403).

[14] T. Chatzis, D. Konstantinidis, and K. Dimitropoulos, "Automatic Ergonomic Risk Assessment Using a Variational Deep Network Architecture," *Sensors*, vol. 22, no. 16, Art. no. 6051, 2022, doi: [10.3390/s22166051](https://doi.org/10.3390/s22166051).

[15] SitApp, "AI posture app for Windows, Mac and Linux." [Online]. Available: [sitapp.app](https://sitapp.app/).

[16] K. Tanaka, "Nekoze," Apple App Store. [Online]. Available: [developer listing](https://apps.apple.com/us/app/nekoze/id627505674).

[17] PostureCo, "PostureScreen posture and movement assessment." [Online]. Available: [features](https://www.postureanalysis.com/posturescreen-posture-movement-body-composition-analysis-assessment/).

[18] PostureCo, "PostureScreen compatible devices." [Online]. Available: [compatibility](https://www.postureanalysis.com/posturescreen-compatible-devices-ios-and-ipados/).

[19] Upright Technologies, "UPRIGHT," Apple App Store. [Online]. Available: [developer listing](https://apps.apple.com/us/app/upright/id1481438778).

[20] UPRIGHT, "My UPRIGHT GO doesn't vibrate at all. What should I do?" [Online]. Available: [calibration and delay guidance](https://www.uprightpose.com/blog/my-upright-go-doesnt-vibrate-at-all-what-should-i-do/).

[21] Google AI Edge, "Pose Landmarker for Web." [Online]. Available: [official guide](https://developers.google.com/edge/mediapipe/solutions/vision/pose_landmarker?tab=Web).

[22] Ultralytics, "Pose estimation." [Online]. Available: [official guide](https://docs.ultralytics.com/tasks/pose/).

[23] TensorFlow, "MoveNet: Ultra fast and accurate pose detection model." [Online]. Available: [official tutorial](https://www.tensorflow.org/hub/tutorials/movenet).

[24] FastAPI, "Features." [Online]. Available: [official documentation](https://fastapi.tiangolo.com/features/).

[25] Django REST framework, "Documentation." [Online]. Available: [official documentation](https://www.django-rest-framework.org/).

[26] NestJS, "Documentation." [Online]. Available: [official documentation](https://docs.nestjs.com/).

[27] PostgreSQL, "About PostgreSQL." [Online]. Available: [official description](https://www.postgresql.org/about/).

[28] SQLite, "Appropriate uses for SQLite." [Online]. Available: [official guidance](https://sqlite.org/whentouse.html).

[29] MongoDB, "Database manual." [Online]. Available: [official documentation](https://www.mongodb.com/docs/manual/).

[30] Electron, "Introduction." [Online]. Available: [official documentation](https://www.electronjs.org/docs/latest/).

[31] Tauri, "What is Tauri?" [Online]. Available: [official documentation](https://v2.tauri.app/start/).

[32] Chrome for Developers, "Page Lifecycle API." [Online]. Available: [official guide](https://developer.chrome.com/docs/web-platform/page-lifecycle-api).

[33] FastAPI, "Background tasks." [Online]. Available: [CPU-heavy computation caveat](https://fastapi.tiangolo.com/tutorial/background-tasks/).
