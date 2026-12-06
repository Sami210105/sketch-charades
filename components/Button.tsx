import { Pressable, Text } from "react-native";

type ButtonProps = {
  onPress?: () => void;
  title: string;
  color: string;
  variant?: "solid" | "outline";
  disabled?: boolean;
};

export const Button = ({ title, color, variant = "solid", onPress, disabled }: ButtonProps) => (
  <Pressable accessibilityRole="button" accessibilityState={{ disabled: !!disabled }} disabled={disabled}
    onPress={onPress} className="w-full max-w-xs my-2 rounded-lg border-4"
    style={({ pressed }) => ({
      backgroundColor: variant === "solid" ? color : "transparent",
      borderColor: color,
      opacity: disabled ? 0.45 : pressed ? 0.75 : 1,
    })}>
    <Text className="px-3 py-3 text-center font-pixel text-xs"
      style={{ color: variant === "solid" ? "#15100c" : color }}>{title}</Text>
  </Pressable>
);
