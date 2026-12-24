import { Pressable, Text, TextInput, StyleSheet, type TextInputProps, View } from "react-native";
export function Action({
  label,
  press,
  disabled = false,
  primary = false,
}: {
  label: string;
  press: () => void;
  disabled?: boolean;
  primary?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={press}
      style={({ pressed }) => [
        s.action,
        primary && s.primary,
        (pressed || disabled) && { opacity: 0.55 },
      ]}
    >
      <Text style={[s.bold, primary && { color: "white" }]}>{label}</Text>
    </Pressable>
  );
}
export function Field({ label, ...props }: TextInputProps & { label: string }) {
  return (
    <View style={s.gap}>
      <Text style={s.bold}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        style={s.input}
        placeholderTextColor="#526960"
        {...props}
      />
    </View>
  );
}
export const s = StyleSheet.create({
  fill: { flex: 1, backgroundColor: "#fff" },
  gap: { gap: 8 },
  pad: { padding: 20, gap: 16 },
  center: {
    flexGrow: 1,
    justifyContent: "center",
    width: "100%",
    maxWidth: 520,
    alignSelf: "center",
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderColor: "#dbe6df",
  },
  item: { padding: 16, gap: 6, borderBottomWidth: 1, borderColor: "#dbe6df" },
  action: {
    minHeight: 46,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 10,
    borderRadius: 14,
  },
  primary: { backgroundColor: "#113f39" },
  bold: { fontSize: 16, fontWeight: "600", color: "#113f39" },
  title: { fontSize: 29, fontWeight: "700", letterSpacing: -1, color: "#113f39" },
  brand: {
    fontSize: 18,
    fontWeight: "700",
    color: "#113f39",
    alignSelf: "flex-start",
    padding: 10,
    borderRadius: 12,
    backgroundColor: "#dafa8a",
  },
  input: {
    borderColor: "#adc3b8",
    borderWidth: 1,
    borderRadius: 14,
    minHeight: 48,
    padding: 12,
    fontSize: 16,
    color: "#113f39",
    backgroundColor: "#f7faf7",
  },
  muted: { fontSize: 14, color: "#506962" },
  error: { backgroundColor: "#ffe9df", padding: 12 },
  bubble: {
    alignSelf: "flex-start",
    borderRadius: 16,
    backgroundColor: "white",
    padding: 12,
    maxWidth: "85%",
    marginVertical: 5,
    justifyContent: "center",
    minHeight: 48,
    gap: 6,
  },
  mine: { alignSelf: "flex-end", backgroundColor: "#113f39" },
  text: { fontSize: 16, color: "#153833" },
});
