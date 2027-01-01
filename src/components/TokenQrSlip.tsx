import React from "react";
import { StyleSheet, Text, View } from "react-native";
import QRCode from "react-native-qrcode-svg";

type TokenQrSlipProps = {
  code: string;
  hospitalName: string;
  doctorName: string;
  patientName: string;
  estimatedWaitMins: number;
  status: string;
};

export function TokenQrSlip({
  code,
  hospitalName,
  doctorName,
  patientName,
  estimatedWaitMins,
  status,
}: TokenQrSlipProps) {
  const payload = JSON.stringify({
    code,
    hospitalName,
    doctorName,
    patientName,
    status,
  });

  return (
    <View style={styles.slip}>
      <Text style={styles.badge}>OPD TOKEN SLIP</Text>
      <Text style={styles.code}>{code}</Text>

      <View style={styles.qrBox}>
        <QRCode value={payload} size={148} backgroundColor="#ffffff" color="#0f172a" />
      </View>

      <Text style={styles.line}>Patient: {patientName}</Text>
      <Text style={styles.line}>Hospital: {hospitalName}</Text>
      <Text style={styles.line}>Doctor: {doctorName}</Text>
      <Text style={styles.meta}>
        Status: {status} · Est. Wait: {estimatedWaitMins} min
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  slip: {
    backgroundColor: "#ffffff",
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderStyle: "dashed",
    borderColor: "#0f766e",
    alignItems: "center",
    gap: 6,
  },
  badge: {
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 1,
    color: "#0f766e",
  },
  code: {
    fontSize: 28,
    fontWeight: "800",
    color: "#0f172a",
  },
  qrBox: {
    marginVertical: 8,
    padding: 10,
    backgroundColor: "#ffffff",
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#e2e8f0",
  },
  line: {
    fontSize: 13,
    color: "#334155",
  },
  meta: {
    marginTop: 4,
    fontSize: 12,
    fontWeight: "600",
    color: "#0f766e",
  },
});
