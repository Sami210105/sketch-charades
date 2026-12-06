import { useState } from "react";
import { Image, Pressable, Text, View } from "react-native";

type DropdownProps = {
  label: string;
  options: string[];
  value: string;
  onChange: (option: string) => void;
};

export function Dropdown({ label, options, value, onChange }: DropdownProps) {
  const [open, setOpen] = useState(false);
  return (
    <View className="w-full max-w-md mb-4" style={{ zIndex: open ? 1 : 0 }}>
      <View className="flex-row items-center gap-3">
        <Text className="w-2/5 bg-[#d59457] text-[#15100c] font-semibold text-center py-3 rounded-lg">{label}</Text>
        <View className="flex-1 relative">
          <Pressable accessibilityRole="button" accessibilityLabel={`${label}: ${value}`}
            accessibilityState={{ expanded: open }} onPress={() => setOpen((current) => !current)}
            className="flex-row items-center justify-between p-3 border border-[#955b38] rounded-lg">
            <Text className="text-white font-semibold">{value}</Text>
            <Image source={require("../assets/carrot-down.png")} className="w-4 h-4" />
          </Pressable>
          {open && (
            <View className="absolute top-12 left-0 right-0 bg-[#24201c] border border-[#955b38] rounded-lg overflow-hidden">
              {options.map((option) => (
                <Pressable key={option} accessibilityRole="button" accessibilityState={{ selected: option === value }}
                  onPress={() => { onChange(option); setOpen(false); }} className="p-3">
                  <Text className="text-white">{option}</Text>
                </Pressable>
              ))}
            </View>
          )}
        </View>
      </View>
    </View>
  );
}
