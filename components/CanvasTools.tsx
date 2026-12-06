import { Pressable, View } from "react-native";

const palette = [
  ["Black", "#000000"], ["Green", "#4ADE80"], ["Yellow", "#FACC15"],
  ["Blue", "#38BDF8"], ["Red", "#EF4444"], ["Orange", "#F97316"],
  ["Pink", "#EC4899"], ["Navy", "#1D4ED8"], ["Brown", "#8B5E3C"],
];

export function CanvasTools({ color, onChange }: { color: string; onChange: (color: string) => void }) {
  return (
    <View className="flex-row flex-wrap gap-2 justify-center">
      {palette.map(([label, value]) => (
        <Pressable key={value} accessibilityRole="button" accessibilityLabel={label}
          accessibilityState={{ selected: color === value }} onPress={() => onChange(value)}
          style={{ backgroundColor: value, borderWidth: color === value ? 3 : 1 }}
          className="rounded-full w-9 h-9 border-white" />
      ))}
    </View>
  );
}
