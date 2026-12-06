import { Button } from "@/components/Button";
import { Counter } from "@/components/Counter";
import { Dropdown } from "@/components/Dropdown";
import { defaults } from "@/game/room";
import { router } from "expo-router";
import { useState } from "react";
import { ScrollView, Text } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

export default function CreateRoom() {
  const [settings, setSettings] = useState(defaults);
  return (
    <SafeAreaView className="flex-1 bg-[#0F0F0F]">
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerClassName="grow items-center justify-center px-4 py-6">
        <Text className="text-[#d59457] font-pixel text-lg mb-4">Create Room</Text>
        <Text className="text-[#f9edbe] mb-6">Classic · Two teams · Movie titles</Text>
        <Dropdown label="Category" options={["Bollywood", "Hollywood"]} value={settings.domain}
          onChange={(domain) => setSettings((current) => ({ ...current, domain }))} />
        <Counter label="Player limit" min={2} max={10} stride={1} value={settings.capacity}
          onChange={(capacity) => setSettings((current) => ({ ...current, capacity }))} />
        <Counter label="Draw time (sec)" min={15} max={600} stride={15} value={settings.seconds}
          onChange={(seconds) => setSettings((current) => ({ ...current, seconds }))} />
        <Counter label="Rounds" min={1} max={10} stride={1} value={settings.rounds}
          onChange={(rounds) => setSettings((current) => ({ ...current, rounds }))} />
        <Button title="Continue" color="#d59457" onPress={() => router.push({
          pathname: "/nickname-avatar", params: {
            domain: settings.domain, capacity: String(settings.capacity),
            seconds: String(settings.seconds), rounds: String(settings.rounds),
          },
        })} />
        <Button title="Back" color="#d59457" variant="outline" onPress={() => router.replace("/")} />
      </ScrollView>
    </SafeAreaView>
  );
}
