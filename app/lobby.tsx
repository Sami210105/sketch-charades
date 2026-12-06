import { Button } from "@/components/Button";
import { avatars } from "@/constants/avatars";
import { useRoom } from "@/game/room";
import { Redirect, router } from "expo-router";
import { useState } from "react";
import { Image, Platform, Pressable, ScrollView, Share, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

export default function Lobby() {
  const { room, act, error } = useRoom();
  const [notice, setNotice] = useState("");
  if (!room) return <Redirect href="/" />;
  if (room.phase !== "lobby") return <Redirect href="/game-screen" />;
  const { code, players, settings, playerId, hostId } = room;
  const isHost = playerId === hostId;
  const ready = players.every((player) => player.team) && ["A", "B"].every((team) => players.some((player) => player.team === team));
  const ownTeam = players.find((player) => player.id === playerId)?.team;
  const unassigned = players.filter((player) => !player.team);

  async function invite() {
    try {
      if (Platform.OS === "web") {
        const url = new URL("/enter-code", window.location.origin);
        url.searchParams.set("code", code);
        await navigator.clipboard.writeText(url.href);
        setNotice("Invite link copied.");
      } else {
        await Share.share({ message: `Join my Sketch Charades room. Open the app and enter ${code}.` });
      }
    } catch {
      setNotice(`Share this room code: ${code}`);
    }
  }

  return (
    <SafeAreaView className="flex-1 bg-[#0F0F0F]">
      <ScrollView contentContainerClassName="grow items-center justify-center px-4 py-6">
        <Text className="text-[#d59457] font-pixel text-lg mb-3">Room {code}</Text>
        <Text className="text-[#f9edbe] text-center">{players.length}/{settings.capacity} players · {settings.domain}</Text>
        <Text className="text-[#f9edbe] text-center mb-3">{settings.rounds} rounds · {settings.seconds}s per turn</Text>
        <Button title="Share Invite" color="#f9edbe" variant="outline" onPress={invite} />
        {!!notice && <Text accessibilityLiveRegion="polite" className="text-[#f9edbe] mb-2">{notice}</Text>}
        {unassigned.length > 0 && <Text className="text-white my-2">Picking teams: {unassigned.map((p) => p.nickname).join(", ")}</Text>}
        <View className="w-full max-w-xl flex-row gap-3 my-3">
          {(["A", "B"] as const).map((team) => (
            <Pressable key={team} accessibilityRole="button" accessibilityLabel={`Join Team ${team}`}
              accessibilityState={{ selected: ownTeam === team }}
              className={`flex-1 bg-[#24201c] rounded-xl p-3 border ${ownTeam === team ? "border-[#d59457]" : "border-[#44372b]"}`}
              onPress={() => { void act({ action: "team", team }); }}>
              <Text className="text-[#d59457] font-bold text-lg mb-2">Team {team}</Text>
              {players.filter((player) => player.team === team).map((player) => (
                <View key={player.id} className="flex-row items-center gap-2 my-1">
                  <Image source={avatars[player.avatar]} className="w-6 h-6 rounded-full" />
                  <Text className="text-white flex-1">{player.nickname}{player.id === hostId ? " (Host)" : ""}</Text>
                </View>
              ))}
              <Text className="text-[#f9edbe] mt-2">{ownTeam === team ? "Your team" : "Tap to join"}</Text>
            </Pressable>
          ))}
        </View>
        {!!error && <Text accessibilityLiveRegion="polite" className="text-red-300 text-center">{error}</Text>}
        {isHost ? (
          <>
            <Button title="Shuffle Teams" color="#d59457" variant="outline" disabled={players.length < 2}
              onPress={() => { void act({ action: "shuffle" }); }} />
            <Button title="Start Game" color="#d59457" disabled={!ready}
              onPress={() => { void act({ action: "start" }); }} />
            {!ready && <Text className="text-[#f9edbe] text-center">Everyone must pick a team. Both teams need a player.</Text>}
          </>
        ) : <Text className="text-[#f9edbe] mt-2">Waiting for the host to start.</Text>}
        <Button title="Home" color="#d59457" variant="outline" onPress={() => router.replace("/")} />
      </ScrollView>
    </SafeAreaView>
  );
}
