import React, { useEffect, useRef } from "react";
import { Platform, StyleSheet, View } from "react-native";
import MapView, { Marker, Polyline, PROVIDER_GOOGLE } from "react-native-maps";
import Constants from "expo-constants";
import { AppIcon } from "@/components";
import { colors, radius } from "@/theme";
import { sz } from "@/theme/scale";
import { MAP_MAX_ZOOM, type TrackingView } from "./tracking";

type Props = {
  view: TrackingView;
  /** Height of the sheet covering the bottom of the map, so the route stays above it. */
  bottomInset?: number;
  /** Shown instead of the map where it can't be drawn (Android build without a key). */
  fallback: React.ReactNode;
  /** Set false to show the area round `view.home` with no pin on it, before an address is known. */
  pin?: boolean;
  /** Set false for a still picture of the place: the map can't be dragged or zoomed. */
  interactive?: boolean;
};

/** How much of the map shows round an address with no van on it: a few streets. */
const STREETS = { latitudeDelta: 0.012, longitudeDelta: 0.012 };
/** And round a place before the address is known: the neighbourhood. */
const AREA = { latitudeDelta: 0.09, longitudeDelta: 0.09 };

/** Whether this build was given a Google Maps key (set in app.config.js). */
function hasGoogleKey(): boolean {
  const flags = (Constants.expoConfig?.extra as { googleMaps?: { android?: boolean; ios?: boolean } } | undefined)
    ?.googleMaps;
  return Platform.OS === "android" ? Boolean(flags?.android) : Boolean(flags?.ios);
}

/**
 * The patient's live map: their address, the van while it's coming to them,
 * and the road route (or a dashed straight line when there's no route).
 * Google Maps when the build has a key; Apple Maps on iPhone otherwise.
 */
export function VanTrackingMap({ view, fallback, bottomInset = 0, pin = true, interactive = true }: Props) {
  const mapRef = useRef<MapView>(null);
  const google = hasGoogleKey();
  const { home, van, path, isRoadRoute } = view;

  // Keep the van, the address and the route in view as the van moves.
  const fitKey = `${van ? `${van.latitude.toFixed(4)},${van.longitude.toFixed(4)}` : "home"}:${path.length}:${Math.round(bottomInset)}`;
  useEffect(() => {
    const points = [home, ...(van ? [van] : []), ...path];
    if (points.length < 2) return;
    mapRef.current?.fitToCoordinates(points, {
      // mapPadding (below) already keeps the area under the sheet out of the fit.
      edgePadding: { top: sz(100), right: sz(60), bottom: sz(60), left: sz(60) },
      animated: true,
    });
    // Re-fit only when fitKey changes: the van moved noticeably, the route
    // changed or the sheet changed height.
  }, [fitKey]);

  // With no van to frame, the map glides to the address when it changes (a new postcode was checked).
  const alone = !van && path.length < 2;
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    if (alone) mapRef.current?.animateToRegion({ ...home, ...(pin ? STREETS : AREA) }, 700);
  }, [home.latitude, home.longitude, pin, alone]);

  if (Platform.OS === "android" && !google) return <>{fallback}</>;

  return (
    <MapView
      ref={mapRef}
      style={StyleSheet.absoluteFill}
      provider={google ? PROVIDER_GOOGLE : undefined}
      initialRegion={{ ...home, ...(pin ? { latitudeDelta: 0.03, longitudeDelta: 0.03 } : AREA) }}
      scrollEnabled={interactive}
      zoomEnabled={interactive}
      rotateEnabled={interactive}
      pitchEnabled={interactive}
      showsUserLocation={false}
      mapPadding={{ top: 0, right: 0, bottom: bottomInset, left: 0 }}
      maxZoomLevel={MAP_MAX_ZOOM}
      toolbarEnabled={false}
      accessibilityLabel={van ? "Map showing the dental van on its way to your address" : pin ? "Map showing your address" : "Map of the area the dental van covers"}
    >
      {path.length >= 2 && isRoadRoute ? (
        // A pale edge under the road route, so it reads over dark roads and motorways.
        <Polyline coordinates={path} strokeColor={colors.systemBackground} strokeWidth={8} lineCap="round" lineJoin="round" zIndex={1} />
      ) : null}
      {path.length >= 2 ? (
        <Polyline
          coordinates={path}
          strokeColor={colors.ink}
          strokeWidth={4}
          lineCap="round"
          lineJoin="round"
          zIndex={2}
          lineDashPattern={isRoadRoute ? undefined : [8, 8]}
        />
      ) : null}
      {pin ? <Marker coordinate={home} title="Your address" anchor={{ x: 0.5, y: 0.5 }}>
        <View style={[styles.bubble, styles.homeBubble]}>
          <AppIcon name="mapPin" size={18} color={colors.ink} />
        </View>
      </Marker> : null}
      {van ? (
        <Marker coordinate={van} title="Dental van" anchor={{ x: 0.5, y: 0.5 }} tracksViewChanges={false}>
          <View style={styles.bubble}>
            <AppIcon name="truck" size={18} color={colors.onInk} />
          </View>
        </Marker>
      ) : null}
    </MapView>
  );
}

const styles = StyleSheet.create({
  bubble: {
    alignItems: "center",
    backgroundColor: colors.ink,
    borderColor: colors.systemBackground,
    borderRadius: radius.full,
    borderWidth: 2,
    height: 40,
    justifyContent: "center",
    width: 40,
  },
  homeBubble: {
    backgroundColor: colors.systemBackground,
    borderColor: colors.ink,
  },
});
