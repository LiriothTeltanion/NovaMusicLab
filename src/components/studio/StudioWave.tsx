import { studioWavePath } from './studioWavePath';
import './studio.css';

interface StudioWaveProps {
  /** Real values in time order, for example the plays of each month. */
  values: readonly number[];
  /** What the wave shows, with its highest point in words. */
  label: string;
}

/** Cyan wave drawn from listening data. Time always runs left to right. */
export default function StudioWave({ values, label }: StudioWaveProps) {
  const path = studioWavePath(values);
  if (!path) return null;

  return (
    <svg
      className="studio-wave"
      viewBox="0 0 100 32"
      preserveAspectRatio="none"
      role="img"
      aria-label={label}
    >
      <path className="studio-wave__field" d={path.field} />
      <path className="studio-wave__halo" d={path.line} />
      <path className="studio-wave__line" d={path.line} />
    </svg>
  );
}
