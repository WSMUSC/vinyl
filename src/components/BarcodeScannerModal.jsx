import { useEffect, useRef, useState } from 'react';
import { BrowserMultiFormatReader } from '@zxing/browser';
import { Camera, X } from 'lucide-react';

export default function BarcodeScannerModal({ isOpen, onDetected, onClose }) {
  const videoRef = useRef(null);
  const [error, setError] = useState('');
  const [manualCode, setManualCode] = useState('');

  useEffect(() => {
    if (!isOpen) return undefined;
    setError('');
    setManualCode('');

    let active = true;
    let controls = null;
    const reader = new BrowserMultiFormatReader();

    const startCamera = async () => {
      try {
        if (!navigator.mediaDevices?.getUserMedia) {
          setError('Camera access is not available in this browser. Enter the barcode below.');
          return;
        }
        controls = await reader.decodeFromConstraints(
          {
            audio: false,
            video: {
              facingMode: { ideal: 'environment' },
            },
          },
          videoRef.current,
          (result) => {
            if (!active || !result) return;
            const text = result.getText()?.trim();
            if (text) {
              active = false;
              controls?.stop();
              onDetected(text);
            }
          },
        );
      } catch (err) {
        if (active) {
          setError(
            err?.name === 'NotAllowedError'
              ? 'Camera permission denied. Allow camera access or type the barcode below.'
              : 'Could not start camera. You can type the barcode number below.',
          );
        }
      }
    };

    startCamera();

    return () => {
      active = false;
      try {
        controls?.stop();
      } catch {
        // ignore
      }
    };
  }, [isOpen, onDetected]);

  if (!isOpen) return null;

  const handleManualSubmit = (e) => {
    e.preventDefault();
    const code = manualCode.trim();
    if (!code) return;
    onDetected(code);
  };

  return (
    <div className="modal-backdrop scanner-backdrop" onClick={onClose} role="presentation">
      <div
        className="scanner-dialog"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="scanner-title"
      >
        <header className="modal-header">
          <h2 id="scanner-title">
            <Camera size={16} className="inline-icon" /> Scan Vinyl Barcode
          </h2>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close scanner">
            <X size={18} />
          </button>
        </header>

        <div className="scanner-body">
          <div className="scanner-viewport">
            <video ref={videoRef} className="scanner-video" playsInline muted autoPlay />
            <div className="scanner-reticle" aria-hidden="true" />
          </div>

          <p className="scanner-caption">
            Point your camera at the UPC / EAN barcode on the back of the vinyl sleeve.
          </p>

          {error && <p className="form-error">{error}</p>}

          <form className="scanner-manual-row" onSubmit={handleManualSubmit}>
            <input
              type="text"
              inputMode="numeric"
              placeholder="Or type barcode number..."
              value={manualCode}
              onChange={(e) => setManualCode(e.target.value)}
            />
            <button type="submit" className="btn btn--secondary btn--sm" disabled={!manualCode.trim()}>
              Look up
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
