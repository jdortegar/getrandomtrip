"use client";

import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { Minus, Plus, RotateCcw } from "lucide-react";
import { countTemplate, interpolateTemplate } from "@/lib/helpers/interpolateTemplate";
import { WORLD_MAP_SIZE, groupPlacesByCountry, projectToWorldMap } from "@/lib/helpers/tripperPublicProfile";
import {
  ATLAS_HOME,
  ATLAS_MAX_ZOOM,
  countryCamera,
  loadWorldMap,
  separateMarkers,
  type AtlasCamera,
  type WorldMapData,
} from "@/lib/tripper-profile/atlas";
import { cn } from "@/lib/utils";
import type { TripperPublicProfileDict } from "@/lib/types/dictionary";
import type { TripperProfilePlace } from "@/types/tripper";

interface TripperProfileAtlasMapProps {
  copy: TripperPublicProfileDict["atlas"];
  countryName: (countryCode: string) => string;
  label: string;
  onSelectCountry: (countryCode: string | null) => void;
  places: TripperProfilePlace[];
  selectedCountry: string | null;
}

const ZOOM_BUTTON_CLASS =
  "flex h-9 w-9 items-center justify-center text-ink transition-colors hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary disabled:opacity-40";
/** Radius of the numbers in pixels: smaller when there are many. */
const MARKER_RADIUS = { few: 20, many: 14 } as const;
const MANY_COUNTRIES = 10;

const clampZoom = (k: number) => Math.min(ATLAS_MAX_ZOOM, Math.max(1, k));
/** Keeps the centre of the view on the map, so it can't be dragged out of sight. */
const clampTo = (value: number, max: number) => Math.min(max, Math.max(0, value));

/**
 * Prototype atlas: Natural Earth outlines in a static SVG (no map tiles or
 * keys), visited countries shaded with their number, zooming into the chosen one.
 * Dragging moves it; the page keeps the plain wheel and, while the whole world
 * shows, vertical swipes, so the map never traps the scroll.
 */
export function TripperProfileAtlasMap({
  copy,
  countryName,
  label,
  onSelectCountry,
  places,
  selectedCountry,
}: TripperProfileAtlasMapProps) {
  const [mapData, setMapData] = useState<WorldMapData | null>(null);
  const [manualCamera, setManualCamera] = useState<AtlasCamera | null>(null);
  const [size, setSize] = useState({ height: 0, width: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const svgRef = useRef<SVGSVGElement>(null);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<{ camera: AtlasCamera; pointerX: number; pointerY: number } | null>(null);

  /** Screen pixels per map unit — the whole world fits (meets) its frame. */
  const unitPx = size.width ? Math.min(size.width / WORLD_MAP_SIZE.width, size.height / WORLD_MAP_SIZE.height) : 1;
  const groups = useMemo(() => groupPlacesByCountry(places), [places]);
  const radius = groups.length > MANY_COUNTRIES ? MARKER_RADIUS.many : MARKER_RADIUS.few;
  const visited = useMemo(() => new Set(groups.map(({ countryCode }) => countryCode)), [groups]);
  const markers = useMemo(() => {
    const placed = groups.flatMap(({ countryCode, places: inCountry }) => {
      const center = mapData?.countries[countryCode]?.center;
      return center ? [{ center, count: inCountry.length, countryCode, x: center[0], y: center[1] }] : [];
    });
    return separateMarkers(placed, (radius * 2 + 4) / unitPx);
  }, [groups, mapData, radius, unitPx]);
  const dots = places.flatMap((place) =>
    place.countryCode === selectedCountry && place.coordinates
      ? [{ place, point: projectToWorldMap(place.coordinates) }]
      : [],
  );
  // Without the position of its cities, a chosen country keeps its number.
  const shownMarkers = selectedCountry
    ? markers
        .filter(({ countryCode }) => countryCode === selectedCountry && dots.length === 0)
        .map((marker) => ({ ...marker, x: marker.center[0], y: marker.center[1] }))
    : markers;
  const autoCamera = selectedCountry ? countryCamera(mapData?.countries[selectedCountry]) : ATLAS_HOME;
  const [cameraKey, setCameraKey] = useState(selectedCountry);
  if (cameraKey !== selectedCountry) {
    setCameraKey(selectedCountry);
    setManualCamera(null);
  }
  const camera = manualCamera ?? autoCamera;
  /** Keeps what is drawn on the map the same size on screen at any zoom and width. */
  const px = 1 / (camera.k * unitPx);

  useEffect(() => {
    const wrapper = wrapperRef.current;
    if (!wrapper) return;
    const observer = new ResizeObserver(([entry]) => {
      if (entry) setSize({ height: entry.contentRect.height, width: entry.contentRect.width });
    });
    observer.observe(wrapper);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    let cancelled = false;
    loadWorldMap()
      .then((data) => {
        if (!cancelled) setMapData(data);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

  // React's wheel listener is passive; only a native one can stop the browser's own zoom.
  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    function handleWheel(event: WheelEvent) {
      if (!event.ctrlKey && !event.metaKey) return;
      event.preventDefault();
      setManualCamera({ ...camera, k: clampZoom(camera.k * (event.deltaY < 0 ? 1.1 : 1 / 1.1)) });
    }
    svg.addEventListener("wheel", handleWheel, { passive: false });
    return () => svg.removeEventListener("wheel", handleWheel);
  }, [camera]);

  function zoomBy(factor: number) {
    setManualCamera({ ...camera, k: clampZoom(camera.k * factor) });
  }

  function showWholeMap() {
    setManualCamera(ATLAS_HOME);
    onSelectCountry(null);
  }

  function toViewBoxDelta(dx: number, dy: number) {
    return { dx: dx / unitPx, dy: dy / unitPx };
  }

  function handlePointerDown(event: PointerEvent<SVGSVGElement>) {
    if (!event.isPrimary || (event.target as Element).closest("[data-marker]")) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    dragRef.current = { camera, pointerX: event.clientX, pointerY: event.clientY };
    setIsDragging(true);
  }

  function handlePointerMove(event: PointerEvent<SVGSVGElement>) {
    const drag = dragRef.current;
    if (!drag) return;
    // A vertical swipe over the whole map scrolls the page, so it must not nudge the map too.
    const isPageSwipe = event.pointerType === "touch" && drag.camera.k <= 1;
    const { dx, dy } = toViewBoxDelta(event.clientX - drag.pointerX, isPageSwipe ? 0 : event.clientY - drag.pointerY);
    setManualCamera({
      ...drag.camera,
      x: clampTo(drag.camera.x - dx / drag.camera.k, WORLD_MAP_SIZE.width),
      y: clampTo(drag.camera.y - dy / drag.camera.k, WORLD_MAP_SIZE.height),
    });
  }

  function handlePointerUp() {
    dragRef.current = null;
    setIsDragging(false);
  }

  function handleMarkerKey(event: KeyboardEvent<SVGGElement>, countryCode: string) {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      onSelectCountry(countryCode);
    }
  }

  return (
    <div className="relative h-full w-full" data-component="TripperProfileAtlasMap" ref={wrapperRef}>
      <svg
        aria-label={label}
        className={cn("h-full w-full cursor-grab active:cursor-grabbing", camera.k > 1 ? "touch-none" : "touch-pan-y")}
        onPointerCancel={handlePointerUp}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        preserveAspectRatio="xMidYMid meet"
        ref={svgRef}
        role="group"
        viewBox={`0 0 ${WORLD_MAP_SIZE.width} ${WORLD_MAP_SIZE.height}`}
      >
        <g
          className={cn(!isDragging && "transition-transform duration-500 ease-out motion-reduce:transition-none")}
          transform={`translate(${WORLD_MAP_SIZE.width / 2} ${WORLD_MAP_SIZE.height / 2}) scale(${camera.k}) translate(${-camera.x} ${-camera.y})`}
        >
          <g aria-hidden className="stroke-secondary-50" strokeWidth={0.65 * px}>
            {mapData?.paths.map((path, index) => (
              <path
                className={cn(
                  "fill-secondary/75",
                  visited.has(path.id) && "fill-secondary-400",
                  path.id === selectedCountry && "fill-secondary-500",
                )}
                d={path.d}
                key={`${path.id}-${index}`}
              />
            ))}
          </g>
          {dots.map(({ place, point }) => (
            <circle
              className="fill-feature stroke-primary"
              cx={point.x}
              cy={point.y}
              key={place.id}
              r={7 * px}
              strokeWidth={2 * px}
            >
              <title>{place.city ?? countryName(place.countryCode)}</title>
            </circle>
          ))}
          {shownMarkers.map(({ center, countryCode, x, y }) => (
            <line
              aria-hidden
              className="stroke-primary"
              key={countryCode}
              strokeWidth={px}
              x1={center[0]}
              x2={x}
              y1={center[1]}
              y2={y}
            />
          ))}
          {shownMarkers.map(({ count, countryCode, x, y }) => (
            <g
              aria-label={interpolateTemplate(copy.countryMarker, {
                country: countryName(countryCode),
                places: countTemplate(count, copy.placeOne, copy.placeMany),
              })}
              className="cursor-pointer outline-none [&:focus-visible>circle]:stroke-feature"
              data-marker
              key={countryCode}
              onClick={() => onSelectCountry(countryCode)}
              onKeyDown={(event) => handleMarkerKey(event, countryCode)}
              role="button"
              tabIndex={0}
              transform={`translate(${x} ${y}) scale(${px})`}
            >
              <circle className="fill-primary stroke-secondary-50" r={radius} strokeWidth={2} />
              <text className="fill-white text-[15px]" dominantBaseline="central" textAnchor="middle">
                {count}
              </text>
            </g>
          ))}
        </g>
      </svg>
      <div className="absolute bottom-3 right-4 flex flex-col overflow-hidden divide-y divide-secondary-200 rounded-lg bg-ground shadow-md">
        <button aria-label={copy.zoomIn} className={ZOOM_BUTTON_CLASS} disabled={camera.k >= ATLAS_MAX_ZOOM} onClick={() => zoomBy(1.5)} type="button">
          <Plus aria-hidden className="h-4 w-4" />
        </button>
        <button aria-label={copy.zoomOut} className={ZOOM_BUTTON_CLASS} disabled={camera.k <= 1} onClick={() => zoomBy(1 / 1.5)} type="button">
          <Minus aria-hidden className="h-4 w-4" />
        </button>
        <button aria-label={copy.zoomReset} className={ZOOM_BUTTON_CLASS} onClick={showWholeMap} type="button">
          <RotateCcw aria-hidden className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
