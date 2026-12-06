import { Image, Pressable, Text, View } from "react-native";

type CounterProps = {
  label: string;
  min: number;
  max: number;
  value: number;
  stride: number;
  onChange: (value: number) => void;
};

export function Counter({ label, min, max, value, stride, onChange }: CounterProps) {
  return (
    <View className="w-full max-w-md flex-row items-center gap-3 mb-4">
      <Text className="w-2/5 bg-[#d59457] text-[#15100c] font-semibold text-center py-3 rounded-lg">{label}</Text>
      <View className="flex-1 flex-row items-center justify-between border border-[#955b38] rounded-lg">
        <Pressable accessibilityRole="button" accessibilityLabel={`Decrease ${label}`}
          accessibilityState={{ disabled: value <= min }} disabled={value <= min} className="p-3"
          onPress={() => onChange(Math.max(min, value - stride))}>
          <Image source={require("../assets/minus.png")} className="w-4 h-4" />
        </Pressable>
        <Text accessibilityLiveRegion="polite" className="text-white font-semibold">{value}</Text>
        <Pressable accessibilityRole="button" accessibilityLabel={`Increase ${label}`}
          accessibilityState={{ disabled: value >= max }} disabled={value >= max} className="p-3"
          onPress={() => onChange(Math.min(max, value + stride))}>
          <Image source={require("../assets/plus.png")} className="w-4 h-4" />
        </Pressable>
      </View>
    </View>
  );
}
