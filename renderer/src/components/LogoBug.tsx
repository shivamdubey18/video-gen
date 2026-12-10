import React from "react";
import { Img } from "remotion";
import { useUnit } from "./Text";

export const LogoBug: React.FC<{ logoUrl?: string; name: string; color: string; top?: number }> = ({ logoUrl, name, color, top = 48 }) => {
  const unit = useUnit();
  return (
    <div style={{ position: "absolute", top: top * unit, right: 48 * unit, display: "flex", alignItems: "center" }}>
      {logoUrl ? (
        <Img src={logoUrl} style={{ height: 72 * unit, objectFit: "contain" }} />
      ) : (
        <div
          style={{
            color,
            fontSize: 26 * unit,
            letterSpacing: 4 * unit,
            textTransform: "uppercase",
            fontWeight: 700,
            padding: `${10 * unit}px ${18 * unit}px`,
            border: `${2 * unit}px solid ${color}`,
          }}
        >
          {name}
        </div>
      )}
    </div>
  );
};
