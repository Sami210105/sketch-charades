import { Button } from "@/components/Button";
import { avatars } from "@/constants/avatars";
import { useRoom } from "@/game/room";
import { Redirect, router, useLocalSearchParams } from "expo-router";
import { useRef, useState } from "react";
import { Image, Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

export default function NicknameAvatarScreen() {
  const params = useLocalSearchParams<{ code?: string; domain?: string; capacity?: string; seconds?: string; rounds?: string }>();
  const { enter } = useRoom();
  const [nickname, setNickname] = useState("");
  const [avatar, setAvatar] = useState(0);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const pending = useRef(false);
  const code = params.code;
  const domain = params.domain;
  if (!code && !domain) return <Redirect href="/" />;

  async function submit() {
    if (pending.current || !nickname.trim()) return;
    pending.current = true;
    setBusy(true);
    setError("");
    try {
      await enter({ nickname: nickname.trim(), avatar }, code ? { code } : {
        settings: { domain: domain ?? "", capacity: Number(params.capacity), seconds: Number(params.seconds), rounds: Number(params.rounds) },
      });
      router.dismissAll();
      router.replace("/lobby");
    } catch (failure) {
      setError((failure as Error).message);
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  return (
    <SafeAreaView className="flex-1 bg-[#0F0F0F]">
      <ScrollView contentContainerClassName="grow items-center justify-center px-4 py-6" keyboardShouldPersistTaps="handled">
        <Text className="text-[#d59457] font-pixel text-lg text-center mb-6">{code ? `Join ${code}` : "Your Profile"}</Text>
        <TextInput accessibilityLabel="Nickname" value={nickname} onChangeText={setNickname}
          maxLength={20} placeholder="Nickname" placeholderTextColor="#695443"
          className="bg-[#f9edbe] text-xl rounded-lg w-64 px-4 py-2 mb-6" />
        <Text className="text-[#f9edbe] mb-3">Select your avatar</Text>
        <View className="flex-row items-center gap-3 mb-4">
          <Pressable accessibilityRole="button" accessibilityLabel="Previous avatar" className="p-2"
            onPress={() => setAvatar((current) => (current + avatars.length - 1) % avatars.length)}>
            <Image source={require("../assets/left-arrow.png")} className="w-6 h-6" />
          </Pressable>
          <Image accessibilityLabel={`Avatar ${avatar + 1} of ${avatars.length}`} source={avatars[avatar]}
            className="w-40 h-40 rounded-lg border-2 border-[#955b38]" />
          <Pressable accessibilityRole="button" accessibilityLabel="Next avatar" className="p-2"
            onPress={() => setAvatar((current) => (current + 1) % avatars.length)}>
            <Image source={require("../assets/right-arrow.png")} className="w-6 h-6" />
          </Pressable>
        </View>
        {!!error && <Text accessibilityLiveRegion="polite" className="text-red-300 text-center mb-2">{error}</Text>}
        <Button title={busy ? "Connecting…" : code ? "Join Room" : "Create Room"} color="#d59457"
          onPress={submit} disabled={busy || !nickname.trim()} />
        <Button title="Back" color="#d59457" variant="outline" disabled={busy}
          onPress={() => { if (router.canGoBack()) router.back(); else router.replace("/"); }} />
      </ScrollView>
    </SafeAreaView>
  );
}
