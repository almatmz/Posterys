import type { ImageQualityStatus, View } from "./types";

// POST-21 proposal for POST-20/22 review; no server implementation is implied.
export const MEDIA_JOB_SCHEMA_VERSION = "0.1.0-draft" as const;
export type MediaInputType = "image" | "video";
export type MediaJobStatus =
  "queued" | "processing" | "completed" | "failed" | "cancelled";

export interface MediaSize {
  width: number;
  height: number;
}

export interface SampledFrameDescriptor {
  index: number;
  filename: string;
  // Position in the selected media, not performance.now() or UTC.
  timestampMs: number;
  targetTimestampMs: number;
  imageSize: MediaSize;
}

interface ManifestBase {
  schemaVersion: typeof MEDIA_JOB_SCHEMA_VERSION;
  clientRequestId: string;
  consentToProcess: true;
  view: View;
  sourceSize: MediaSize;
}

export type MediaJobManifest = ManifestBase &
  (
    | { inputType: "image"; mimeType: "image/jpeg" | "image/png" }
    | {
        inputType: "video";
        mimeType: "video/mp4";
        durationMs: number;
        samplingVersion: "uniform-midpoints-v1";
        frames: SampledFrameDescriptor[];
      }
  );

export interface MediaJobError {
  code: string;
  message: string;
}

interface MediaJobBase {
  schemaVersion: typeof MEDIA_JOB_SCHEMA_VERSION;
  jobId: string;
  clientRequestId: string;
  inputType: MediaInputType;
  view: View;
  createdAt: string;
  updatedAt: string;
  totalFrames: number;
  processedFrames: number;
}

export type MediaJob = MediaJobBase &
  (
    | {
        status: "queued" | "processing" | "cancelled";
        assessmentId: null;
        error: null;
      }
    | { status: "completed"; assessmentId: string; error: null }
    | { status: "failed"; assessmentId: null; error: MediaJobError }
  );

export type MediaMeasurement = {
  key: string;
  unit: string;
} & ({ available: true; value: number } | { available: false; value: null });

export interface MediaFrameResult {
  index: number;
  timestampMs: number;
  imageSize: MediaSize;
  quality: ImageQualityStatus;
  measurements: MediaMeasurement[];
  reasons: string[];
}

export interface MediaJobResult {
  schemaVersion: typeof MEDIA_JOB_SCHEMA_VERSION;
  jobId: string;
  assessmentId: string;
  inputType: MediaInputType;
  view: View;
  createdAt: string;
  pipelineVersion: string;
  frames: MediaFrameResult[];
}
