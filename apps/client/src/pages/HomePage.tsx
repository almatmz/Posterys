export function HomePage() {
  return (
    <div className="home-page">
      <section className="hero">
        <div className="hero-copy">
          <p className="eyebrow">
            <span className="status-dot" /> YOUR MOVEMENT WORKSPACE
          </p>
          <h1>
            Your posture,
            <br />
            in <em>perspective.</em>
          </h1>
          <p className="hero-description">
            Start with a clear view. Set up your camera and explore body landmarks, with processing
            that stays on your device.
          </p>
          <a className="button primary" href="#camera">
            Open camera lab <span aria-hidden="true">↗</span>
          </a>
          <p className="privacy-note">
            <span aria-hidden="true">◈</span> No recording. No live video uploads.
          </p>
        </div>
        <div className="hero-art" aria-hidden="true">
          <div className="art-grid" />
          <div className="orbit orbit-one" />
          <div className="orbit orbit-two" />
          <span className="art-label top">AWARENESS STARTS HERE</span>
          <svg className="body-illustration" viewBox="0 0 340 400" fill="none">
            <path
              d="M109 354L128 253L132 176L102 219L65 242M237 354L213 253L208 176L241 218L280 242"
              stroke="#294b43"
              strokeWidth="39"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path d="M133 166Q170 145 207 166L215 253Q171 273 126 253Z" fill="#355c51" />
            <circle cx="170" cy="105" r="35" fill="#355c51" />
            <path
              d="M132 176L208 176L213 253L128 253Z M132 176L102 219L65 242 M208 176L241 218L280 242 M128 253L109 354 M213 253L237 354 M170 105L170 176"
              stroke="#c8f394"
              strokeWidth="2"
            />
            {[
              [170, 105],
              [132, 176],
              [208, 176],
              [102, 219],
              [241, 218],
              [65, 242],
              [280, 242],
              [128, 253],
              [213, 253],
              [109, 354],
              [237, 354],
            ].map(([x, y], i) => (
              <circle key={i} cx={x} cy={y} r="5" fill="#d8ffac" stroke="#294b43" strokeWidth="2" />
            ))}
          </svg>
          <div className="art-caption">
            <span className="status-dot" /> On-device pose landmarks<span>Illustration</span>
          </div>
        </div>
      </section>
      <section className="workspace-section" aria-labelledby="workspace-title">
        <div className="section-title">
          <div>
            <p className="eyebrow">THE FIRST STEP</p>
            <h2 id="workspace-title">A foundation for better feedback.</h2>
          </div>
          <span className="small-label">01 / CAMERA & RUNTIME</span>
        </div>
        <div className="feature-grid">
          <a className="feature-card interactive" href="#camera">
            <span className="card-index">
              01 <span>↗</span>
            </span>
            <h3>Camera & pose</h3>
            <p>Check access, preview your camera and see MediaPipe landmarks in real time.</p>
            <span className="tag">Ready to explore</span>
          </a>
          <div className="feature-card">
            <span className="card-index">
              02 <span>◈</span>
            </span>
            <h3>Local by design</h3>
            <p>
              Live frames stay in memory on this device. No account is needed for the camera lab.
            </p>
            <span className="tag neutral">Privacy first</span>
          </div>
          <div className="feature-card">
            <span className="card-index">
              03 <span>⌁</span>
            </span>
            <h3>Built to connect</h3>
            <p>
              Shared landmark and camera-event contracts prepare the handoff to live assessment.
            </p>
            <span className="tag neutral">Assessment integration next</span>
          </div>
        </div>
      </section>
      <div className="scope-note">
        <strong>A working scaffold, with a clear scope.</strong>
        <span>
          This preview demonstrates camera access and pose detection. Calibration and posture
          assessment will be connected separately.
        </span>
      </div>
    </div>
  );
}
