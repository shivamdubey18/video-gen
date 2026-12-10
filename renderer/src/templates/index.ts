import type React from "react";
import type { CalculateMetadataFunction } from "remotion";
import type { VideoProps } from "../schema";
import { Signature, calculateMetadata } from "./signature/Signature";
import { Pulse } from "./pulse/Pulse";
import { Atelier } from "./atelier/Atelier";
import { TopReasons } from "./top-reasons/TopReasons";
import { Offer } from "./offer/Offer";
import { LocationMap } from "./location-map/LocationMap";
import { SpecSheet } from "./spec-sheet/SpecSheet";
import { Mosaic } from "./mosaic/Mosaic";

type TemplateEntry = { component: React.FC<VideoProps>; calculateMetadata: CalculateMetadataFunction<VideoProps> };

/** Template components keyed by Remotion composition id (matches Template.compositionId in the DB). */
export const TEMPLATE_COMPONENTS: Record<string, TemplateEntry> = {
  Signature: { component: Signature, calculateMetadata },
  Pulse: { component: Pulse, calculateMetadata },
  Atelier: { component: Atelier, calculateMetadata },
  TopReasons: { component: TopReasons, calculateMetadata },
  Offer: { component: Offer, calculateMetadata },
  LocationMap: { component: LocationMap, calculateMetadata },
  SpecSheet: { component: SpecSheet, calculateMetadata },
  Mosaic: { component: Mosaic, calculateMetadata },
};
