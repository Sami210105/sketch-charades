import { Ionicons } from "@expo/vector-icons";
import { Href, usePathname, useRouter } from "expo-router";
import { Pressable, Text } from "react-native";

type Props = { icon: keyof typeof Ionicons.glyphMap; label: string; route: Href };

export function Tab({ icon, label, route }: Props) {
  const router = useRouter();
  const active = usePathname() === route;
  const color = active ? "#d59457" : "#aaa";

  return (
    <Pressable accessibilityRole="button" accessibilityState={{ selected: active }}
      className="items-center p-2" onPress={() => { if (!active) router.replace(route); }}>
      <Ionicons name={icon} size={22} color={color} />
      <Text style={{ color }}>{label}</Text>
    </Pressable>
  );
}
