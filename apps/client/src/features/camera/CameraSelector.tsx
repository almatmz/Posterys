import type { CameraService, CameraState } from './camera-service';

export function CameraSelector({ camera }: { camera: CameraState & { service: CameraService } }) {
  const locked = ['requesting', 'streaming', 'paused'].includes(camera.status);
  const missing =
    camera.selectedDeviceId && !camera.devices.some((d) => d.deviceId === camera.selectedDeviceId);
  return (
    <div className="camera-selector">
      <label className="field-label" htmlFor="camera-device">
        Camera
      </label>
      <div className="device-controls">
        <select
          id="camera-device"
          value={camera.selectedDeviceId}
          disabled={locked}
          onChange={(event) => camera.service.selectDevice(event.target.value)}
        >
          <option value="">Default camera</option>
          {missing && <option value={camera.selectedDeviceId}>Selected camera unavailable</option>}
          {camera.devices.map((device) => (
            <option key={device.deviceId} value={device.deviceId}>
              {device.label}
            </option>
          ))}
        </select>
        <button
          className="button small secondary"
          type="button"
          disabled={camera.refreshingDevices}
          onClick={() => void camera.service.refreshDevices(true)}
          aria-label="Refresh cameras"
        >
          {camera.refreshingDevices ? 'Refreshing…' : 'Refresh'}
        </button>
      </div>
      <p className="field-help">
        {locked
          ? 'Stop the camera before switching. A new camera needs a new reference.'
          : 'Camera names may appear after you allow access.'}
      </p>
      {camera.deviceListError && <p className="field-help">{camera.deviceListError}</p>}
    </div>
  );
}
