import Constants from "expo-constants";
import { Platform } from "react-native";
import { RoomProvider } from "@/game/room";
import { useFonts } from "expo-font";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import "../global.css";

const host = Platform.OS === "web"
  ? (typeof window !== "undefined" ? window.location.hostname : "localhost")
  : Constants.expoConfig?.hostUri?.split(":")[0] ?? (Platform.OS === "android" ? "10.0.2.2" : "localhost");
const endpoint = process.env.EXPO_PUBLIC_ROOM_SERVER ?? `http://${host}:3001`;

export default function RootLayout() {
  useFonts({ Pixel: require("../assets/fonts/PressStart2P-Regular.ttf") });
  return (
    <RoomProvider endpoint={endpoint}>
      <StatusBar style="light" />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: "#0F0F0F" } }} />
    </RoomProvider>
  );
}
