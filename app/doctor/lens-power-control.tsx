"use client";

import { stepLensPower } from "./doctor-utils";
import styles from "./portal.module.css";

type LensPowerControlProps = {
  id?: string;
  value: string;
  error?: string;
  onChange: (value: string) => void;
};

export default function LensPowerControl({
  id = "lens-power",
  value,
  error,
  onChange,
}: LensPowerControlProps) {
  const errorId = `${id}-error`;

  function adjust(delta: number) {
    onChange(stepLensPower(value, delta));
  }

  return (
    <>
      <label className={styles.sectionLabel} htmlFor={id}>Lens power</label>
      <div className={styles.lensControl}>
        <button
          aria-label="Decrease lens power by 0.50 diopters"
          className={styles.stepButton}
          onClick={() => adjust(-0.5)}
          type="button"
        >
          −
        </button>
        <input
          aria-describedby={error ? errorId : undefined}
          aria-invalid={Boolean(error)}
          autoComplete="off"
          className={styles.lensValue}
          id={id}
          inputMode="decimal"
          placeholder="Enter lens power"
          type="text"
          value={value}
          onChange={(event) => onChange(event.target.value)}
        />
        <button
          aria-label="Increase lens power by 0.50 diopters"
          className={styles.stepButton}
          onClick={() => adjust(0.5)}
          type="button"
        >
          +
        </button>
      </div>
      <p className={styles.lensHint}>Type the lens power, then use − or + to adjust by 0.50 D.</p>
      {error && <p className={styles.error} id={errorId}>{error}</p>}
    </>
  );
}
