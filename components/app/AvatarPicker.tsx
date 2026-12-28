"use client";

import { useRef, useState } from "react";
import { PiInstagramLogo, PiUploadSimple } from "react-icons/pi";
import { Avatar } from "@/components/ui";
import { EVIE_COLOURS } from "@/lib/picture";

export type PictureLabels = { label: string; photo: string; instagram: string; ghosts: string; bad: string; ghost: (colour: string) => string };

// Crops to a square and shrinks on the device, so a 10 MB phone photo is sent as about 20 KB.
async function shrink(file: File): Promise<string> {
  const img = await createImageBitmap(file);
  const side = Math.min(img.width, img.height);
  const c = document.createElement("canvas");
  c.width = c.height = 256;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, 256, 256);
  ctx.drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, 256, 256);
  return c.toDataURL("image/jpeg", 0.85);
}

export function AvatarPicker({ name, value, onChange, instagram, labels: t }: { name: string; value: string | null; onChange: (v: string) => void; instagram?: string; labels: PictureLabels }) {
  const file = useRef<HTMLInputElement>(null);
  const [bad, setBad] = useState(false);
  return (
    <div className="ev-stack">
      <div className="ev-row" style={{ ["--gap" as string]: "18px" }}>
        <Avatar name={name || "?"} src={value} size="lg" />
        <div className="ev-stack" style={{ ["--gap" as string]: "8px", flex: "1 1 180px" }}>
          <button type="button" className="ev-btn ev-btn--secondary ev-btn--small" onClick={() => file.current?.click()}>
            <PiUploadSimple aria-hidden /> {t.photo}
          </button>
          {instagram && instagram !== value && (
            <button type="button" className="ev-btn ev-btn--secondary ev-btn--small" onClick={() => onChange(instagram)}>
              <PiInstagramLogo aria-hidden /> {t.instagram}
            </button>
          )}
        </div>
      </div>
      <input
        ref={file}
        type="file"
        accept="image/*"
        hidden
        aria-label={t.photo}
        onChange={async (e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (!f) return;
          setBad(false);
          await shrink(f).then(onChange, () => setBad(true));
        }}
      />
      {bad && (
        <p className="ev-error" role="alert">
          {t.bad}
        </p>
      )}
      <fieldset className="ev-swatches">
        <legend className="ev-label" style={{ marginBottom: 10 }}>
          {t.ghosts}
        </legend>
        {EVIE_COLOURS.map((c) => (
          <label key={c} className="ev-swatch">
            <input type="radio" name="evie" aria-label={t.ghost(c)} checked={value === `evie:${c}`} onChange={() => onChange(`evie:${c}`)} />
            <Avatar name={c} src={`evie:${c}`} />
          </label>
        ))}
      </fieldset>
    </div>
  );
}
