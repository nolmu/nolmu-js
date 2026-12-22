// Nolmu example for Expo: shows the last link the app received and checks for a deferred link on first launch.
import { createNolmu, NolmuPasteButton, useNolmuLinks, type NolmuLink } from "@nolmu/react-native";
import { StatusBar } from "expo-status-bar";
import { useEffect, useState } from "react";
import { StyleSheet, Text, View } from "react-native";

// "sdk-example" is Nolmu's demo app: sdk-example.nolmu.link
const nolmu = createNolmu({ subdomain: "sdk-example" });

export default function App() {
  const [link, setLink] = useState<NolmuLink | null>(null);
  const [needsPaste, setNeedsPaste] = useState(false);

  useNolmuLinks(nolmu, setLink);

  useEffect(() => {
    nolmu.checkDeferredLink().then((r) => {
      if (r.type === "found") setLink(r.link);
      if (r.type === "needs-paste") setNeedsPaste(true);
    });
  }, []);

  return (
    <View style={styles.container}>
      <Text style={styles.label}>LAST NOLMU LINK</Text>
      <Text style={styles.value}>{link ? link.location : "None yet. Open https://sdk-example.nolmu.link/winter"}</Text>
      {link && <Text style={styles.meta}>from {link.source}: {link.link}</Text>}
      {needsPaste && (
        <NolmuPasteButton
          nolmu={nolmu}
          onLink={(l) => {
            setLink(l);
            setNeedsPaste(false);
          }}
          onNoLink={() => setNeedsPaste(false)}
        />
      )}
      <StatusBar style="auto" />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#f2f1ec", alignItems: "flex-start", justifyContent: "center", padding: 24, gap: 8 },
  label: { fontSize: 11, letterSpacing: 1, color: "#5d6374" },
  value: { fontSize: 18, color: "#0b1020" },
  meta: { fontSize: 13, color: "#5d6374" },
});
