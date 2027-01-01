import React from "react";
import { Linking, Platform, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";

type HospitalMapCardProps = {
  name: string;
  address?: string | null;
  latitude?: number | null;
  longitude?: number | null;
};

export function HospitalMapCard({ name, address, latitude, longitude }: HospitalMapCardProps) {
  const hasCoords = typeof latitude === "number" && typeof longitude === "number";

  const openDirections = async () => {
    const query = hasCoords
      ? `${latitude},${longitude}`
      : encodeURIComponent(address || name);

    const url = hasCoords
      ? Platform.select({
          ios: `maps:0,0?q=${encodeURIComponent(name)}@${latitude},${longitude}`,
          android: `geo:${latitude},${longitude}?q=${latitude},${longitude}(${encodeURIComponent(name)})`,
          default: `https://www.google.com/maps/search/?api=1&query=${latitude},${longitude}`,
        })
      : `https://www.google.com/maps/search/?api=1&query=${query}`;

    if (url) {
      const supported = await Linking.canOpenURL(url);
      await Linking.openURL(supported ? url : `https://www.google.com/maps/search/?api=1&query=${query}`);
    }
  };

  return (
    <View style={styles.card}>
      <View style={styles.headerRow}>
        <Ionicons name="location-outline" size={20} color="#0f766e" />
        <Text style={styles.title}>{name}</Text>
      </View>

      <Text style={styles.address}>{address || "Address not listed"}</Text>
      <Text style={styles.coords}>
        {hasCoords ? `GPS: ${latitude.toFixed(4)}, ${longitude.toFixed(4)}` : "GPS coordinates unavailable"}
      </Text>

      <TouchableOpacity style={styles.button} onPress={openDirections} activeOpacity={0.85}>
        <Ionicons name="navigate-outline" size={16} color="#ffffff" />
        <Text style={styles.buttonText}>Open Directions</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: "#ffffff",
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: "#e2e8f0",
    gap: 6,
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  title: {
    fontSize: 16,
    fontWeight: "700",
    color: "#0f172a",
    flex: 1,
  },
  address: {
    fontSize: 13,
    color: "#475569",
  },
  coords: {
    fontSize: 12,
    color: "#64748b",
  },
  button: {
    marginTop: 6,
    backgroundColor: "#0f766e",
    borderRadius: 8,
    paddingVertical: 10,
    paddingHorizontal: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
  },
  buttonText: {
    color: "#ffffff",
    fontWeight: "600",
    fontSize: 14,
  },
});
