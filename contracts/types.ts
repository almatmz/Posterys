// Draft integration types. Changes require a matching schema, fixture and team review.
export type View = "front" | "side";
export type CameraStatus =
  "idle" | "requesting" | "streaming" | "paused" | "error";
export type CameraEventType =
  | "start_requested"
  | "started"
  | "paused"
  | "resumed"
  | "stopped"
  | "failed"
  | "ended";

export interface CameraEvent {
  schemaVersion: "0.1.0-draft";
  type: CameraEventType;
  status: CameraStatus;
  timestampMs: number;
  occurredAt: string;
  errorCode: string | null;
}

export interface Landmark {
  x: number;
  y: number;
  z: number;
  visibility: number;
}

export interface PoseFrame {
  schemaVersion: "0.1.0-draft";
  timestampMs: number;
  view: View;
  source: "camera" | "sample" | "fixture";
  imageSize: { width: number; height: number };
  captureStatus: "streaming" | "still";
  status: "detected" | "no_pose";
  landmarks: Landmark[];
  worldLandmarks: Landmark[];
  pipeline: { name: string; version: string; model: string };
}

export interface AssessmentResult {
  schemaVersion: "0.1.0-draft";
  timestampMs: number;
  state: "WITHIN_REFERENCE" | "DEVIATION" | "NO_DATA";
  measurements: {
    key: string;
    value: number | null;
    unit: string;
    available: boolean;
  }[];
  reasons: string[];
  pipelineVersion: string;
}

export interface SessionSummary {
  schemaVersion: "0.1.0-draft";
  sessionId: string;
  startedAt: string;
  endedAt: string | null;
  mode: "seated" | "full_body";
  assessedMs: number;
  unknownMs: number;
  deviationCount: number;
  pipelineVersion: string;
}

// Requests for the local session lifecycle. Camera frames are never included.
export interface SessionCreate {
  mode: SessionSummary["mode"];
  pipelineVersion: string;
  clientRequestId?: string | null;
}

export interface SessionFinish {
  assessedMs: number;
  unknownMs: number;
  deviationCount: number;
}

export type ImageQualityStatus = "USABLE" | "DEGRADED" | "UNUSABLE";
export type PersonVisibilityStatus =
  "DETECTED" | "NOT_DETECTED" | "CHECKING" | "NOT_EVALUATED" | "ERROR";

export type QualityCheckCategory =
  "person_visibility" | "frame_coverage" | "lighting" | "camera_position";

export type QualityCheckStatus = "PASS" | "WARN" | "FAIL" | "NOT_EVALUATED";

export type QualityIssueSeverity = "warning" | "blocking";

export interface QualityIssue {
  code: string;
  category: QualityCheckCategory;
  severity: QualityIssueSeverity;
  message: string;
  recoveryHint: string;
}

export interface QualityCheckSummary {
  category: QualityCheckCategory;
  status: QualityCheckStatus;
  codes: string[];
}

export interface FrameLightingMetrics {
  meanBrightness: number;
  contrastStdDev: number;
}

export interface FrameQualityMetrics {
  width: number;
  height: number;
  meanBrightness: number | null;
  contrastStdDev: number | null;
  shoulderSpanRatio: number | null;
  horizontalCenterOffset: number | null;
  noseY: number | null;
  shoulderMidY: number | null;
}

export interface FrameQualityAssessment {
  schemaVersion: "0.1.0-draft";
  timestampMs: number;
  mode: SessionSummary["mode"];
  view: View;
  status: ImageQualityStatus;
  suitableForAssessment: boolean;
  personVisibility: PersonVisibilityStatus;
  visibleLandmarkRatio: number | null;
  checks: {
    personVisibility: QualityCheckSummary;
    frameCoverage: QualityCheckSummary;
    lighting: QualityCheckSummary;
    cameraPosition: QualityCheckSummary;
  };
  metrics: FrameQualityMetrics;
  reasons: string[];
  warnings: QualityIssue[];
  disclaimer: string;
}

export interface ImageQualityMetrics {
  width: number;
  height: number;
  meanBrightness: number;
  contrastStdDev: number;
  edgeStdDev: number;
}

export interface FrameQuality {
  imageStatus: ImageQualityStatus;
  personVisibility: PersonVisibilityStatus;
  visibleLandmarkRatio: null;
  metrics: ImageQualityMetrics;
  reasons: string[];
}

export interface MediaAssessmentResult {
  schemaVersion: "0.1.0-draft";
  assessmentId: string;
  createdAt: string;
  view: View;
  state: "NO_DATA";
  quality: FrameQuality;
  measurements: [];
  reasons: string[];
  pipelineVersion: string;
}
