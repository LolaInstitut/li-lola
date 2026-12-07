import React, { useEffect, useRef, useState } from "react";
import { isValidIsbn } from "../../lib/isbn";
import { Message } from "../Layout/ui";

function Scanner({ onFound, onClose }) {
  const dialog = useRef(null);
  const video = useRef(null);
  const found = useRef(onFound);
  const [error, setError] = useState("");
  found.current = onFound;

  useEffect(() => {
    let stream = null;
    let timer = null;
    let stopped = false;
    const d = dialog.current;
    const v = video.current;
    if (!d.open) d.showModal();

    const stop = () => {
      stopped = true;
      clearTimeout(timer);
      stream?.getTracks().forEach((t) => t.stop());
    };

    (async () => {
      try {
        // Читач се учитава тек када затреба.
        const zxing = await import("@zxing/library");
        const camera = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: "environment", width: { ideal: 1280 }, height: { ideal: 720 } },
        });
        stream = camera;
        if (stopped) return stop();
        v.srcObject = camera;
        await v.play();

        const reader = new zxing.MultiFormatReader();
        reader.setHints(
          new Map([
            [zxing.DecodeHintType.POSSIBLE_FORMATS, [zxing.BarcodeFormat.EAN_13]],
            [zxing.DecodeHintType.TRY_HARDER, true],
          ])
        );
        const canvas = document.createElement("canvas");
        const ctx = canvas.getContext("2d", { willReadFrequently: true });

        const readFrame = () => {
          const w = (canvas.width = v.videoWidth);
          const h = (canvas.height = v.videoHeight);
          if (!w || !h) return "";
          ctx.drawImage(v, 0, 0, w, h);
          const rgba = ctx.getImageData(0, 0, w, h).data;
          const gray = new Uint8ClampedArray(w * h);
          for (let i = 0; i < gray.length; i++) {
            gray[i] = (rgba[i * 4] * 77 + rgba[i * 4 + 1] * 150 + rgba[i * 4 + 2] * 29) >> 8;
          }
          const source = new zxing.RGBLuminanceSource(gray, w, h);
          try {
            return reader.decodeWithState(new zxing.BinaryBitmap(new zxing.HybridBinarizer(source))).getText();
          } catch (e) {
            return ""; // на овом кадру нема читљивог кода
          }
        };

        const tick = () => {
          if (stopped) return;
          const text = readFrame();
          if (isValidIsbn(text)) {
            stop();
            found.current(text);
          } else {
            timer = setTimeout(tick, 150);
          }
        };
        tick();
      } catch (e) {
        if (stopped) return;
        console.error(e);
        setError(
          e.name === "NotAllowedError"
            ? "Камера није дозвољена. Дозволите је у подешавањима прегледача или укуцајте ISBN."
            : "Камера није доступна. Укуцајте ISBN."
        );
      }
    })();

    return () => {
      stop();
      d.close();
    };
  }, []);

  return (
    <dialog
      ref={dialog}
      className="dialog"
      aria-labelledby="scanner-title"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
    >
      <h2 id="scanner-title">Скенирање баркода</h2>
      {error ? (
        <Message>{error}</Message>
      ) : (
        <>
          <p>Усмерите камеру ка баркоду на полеђини књиге.</p>
          <video ref={video} className="scanner" muted playsInline />
        </>
      )}
      <button type="button" className="btn btn--line" onClick={onClose}>
        Затвори
      </button>
    </dialog>
  );
}

export default Scanner;
